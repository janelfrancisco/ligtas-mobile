import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  INITIAL_EMERGENCY_VIEW_STATE,
  emergencyViewActive,
  normalizeEmergencyMode,
  reduceEmergencyViewState,
  shouldApplyEmergencyMode,
} from '../src/services/emergencyModeState';

test('normalizes Regular and Emergency values without inventing a change timestamp', () => {
  assert.deepEqual(normalizeEmergencyMode({ active: false, revision: 2 }), {
    active: false, revision: 2, changedAtMillis: null,
  });
  assert.equal(normalizeEmergencyMode({ active: 1 }).active, false);
  assert.deepEqual(normalizeEmergencyMode({ active: true, revision: -1, changedAt: '' }), {
    active: true, revision: 0, changedAtMillis: null,
  });
});

test('accepts Firestore Timestamp, legacy timestamp, Date, and ISO API timestamps', () => {
  const expected = 1_798_000_000_250;
  assert.equal(normalizeEmergencyMode({ changedAt: { toMillis: () => expected } }).changedAtMillis, expected);
  assert.equal(normalizeEmergencyMode({ changedAt: { _seconds: 1_798_000_000, _nanoseconds: 250_000_000 } }).changedAtMillis, expected);
  assert.equal(normalizeEmergencyMode({ changedAt: new Date(expected) }).changedAtMillis, expected);
  assert.equal(normalizeEmergencyMode({ changedAt: new Date(expected).toISOString() }).changedAtMillis, expected);
  assert.equal(normalizeEmergencyMode({ changedAt: { toMillis: () => { throw new Error('invalid'); } } }).changedAtMillis, null);
});

test('a newer cached mode wins, while stale or conflicting same-revision cache cannot replace it', () => {
  const current = normalizeEmergencyMode({ active: true, revision: 4, changedAt: '2026-11-01T00:00:00Z' });
  assert.equal(shouldApplyEmergencyMode(normalizeEmergencyMode({ active: false, revision: 3 }), current, true), false);
  assert.equal(shouldApplyEmergencyMode(normalizeEmergencyMode({ active: true, revision: 5 }), current, true), true);
  assert.equal(shouldApplyEmergencyMode(normalizeEmergencyMode({ active: false, revision: 4 }), current, true), false);
  assert.equal(shouldApplyEmergencyMode(normalizeEmergencyMode({ active: false, revision: 4, changedAt: '2026-11-02T00:00:00Z' }), current, true), true);
});

test('a server-confirmed mode always reconciles offline cache and supports restart restoration', () => {
  const persisted = JSON.stringify({ active: true, revision: 8, changedAt: '2026-11-02T00:00:00Z' });
  const restored = normalizeEmergencyMode(JSON.parse(persisted));
  assert.equal(restored.active, true);
  assert.deepEqual(normalizeEmergencyMode(JSON.parse(JSON.stringify(restored))), restored);
  assert.equal(shouldApplyEmergencyMode(normalizeEmergencyMode({ active: false, revision: 9 }), restored, true), true);
  assert.equal(shouldApplyEmergencyMode(normalizeEmergencyMode({ active: false, revision: 1 }), restored, false), true);
});

const uid = 'resident-one';
const sync = (active: boolean, revision: number, ready = true, resident = uid) => ({
  type: 'sync' as const, uid: resident, mode: normalizeEmergencyMode({ active, revision }), ready,
});

test('official ON and OFF override a manual preview, even when a cycle happens in the background', () => {
  const regular = reduceEmergencyViewState(INITIAL_EMERGENCY_VIEW_STATE, sync(false, 1));
  const preview = reduceEmergencyViewState(regular, { type: 'select', uid, active: true });
  assert.equal(emergencyViewActive(preview), true);
  assert.equal(emergencyViewActive(reduceEmergencyViewState(preview, sync(false, 1))), true);
  assert.equal(emergencyViewActive(reduceEmergencyViewState(preview, sync(false, 3))), false);

  const official = reduceEmergencyViewState(preview, sync(true, 2));
  assert.equal(official.preview, false);
  assert.equal(emergencyViewActive(reduceEmergencyViewState(official, { type: 'select', uid, active: false })), true);
  assert.equal(emergencyViewActive(reduceEmergencyViewState(official, sync(false, 3))), false);
});

test('startup waits for the official read or a cache fallback, and never restores a manual selection', () => {
  const starting = reduceEmergencyViewState(INITIAL_EMERGENCY_VIEW_STATE, sync(true, 1, false));
  assert.equal(starting.ready, false);
  const offline = reduceEmergencyViewState(starting, sync(true, 1));
  assert.equal(offline.ready && emergencyViewActive(offline), true);
  const online = reduceEmergencyViewState(starting, sync(false, 2));
  assert.equal(online.ready && emergencyViewActive(online), false);
  assert.equal(emergencyViewActive(reduceEmergencyViewState(INITIAL_EMERGENCY_VIEW_STATE, sync(false, 2))), false);
});

test('switching accounts or signing out clears a manual preview', () => {
  const regular = reduceEmergencyViewState(INITIAL_EMERGENCY_VIEW_STATE, sync(false, 1));
  const preview = reduceEmergencyViewState(regular, { type: 'select', uid, active: true });
  assert.equal(emergencyViewActive(reduceEmergencyViewState(preview, { type: 'select', uid, active: false })), false);
  assert.equal(emergencyViewActive(reduceEmergencyViewState(preview, sync(false, 1, true, 'resident-two'))), false);
  assert.deepEqual(reduceEmergencyViewState(preview, { type: 'reset', uid }), INITIAL_EMERGENCY_VIEW_STATE);
});

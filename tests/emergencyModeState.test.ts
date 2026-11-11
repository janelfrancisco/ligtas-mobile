import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  INITIAL_EMERGENCY_VIEW_STATE,
  emergencyViewActive,
  normalizeEmergencyMode,
  reduceEmergencyViewState,
  shouldApplyEmergencyMode,
  shouldRefreshEmergencyModeOnForeground,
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

test('foreground reconciliation is throttled and only runs when the app returns from background', () => {
  const interval = 60_000;
  assert.equal(shouldRefreshEmergencyModeOnForeground('background', 'active', 100_000, 160_000, interval), true);
  assert.equal(shouldRefreshEmergencyModeOnForeground('inactive', 'active', 100_000, 159_999, interval), false);
  assert.equal(shouldRefreshEmergencyModeOnForeground('active', 'active', 0, 500_000, interval), false);
  assert.equal(shouldRefreshEmergencyModeOnForeground('background', 'background', 0, 500_000, interval), false);
});

test('official activation opens Emergency View regardless of the saved preview choice', () => {
  for (const choice of [true, false, null]) assert.equal(emergencyViewActive(true, choice), true);
  for (const official of [false, null]) {
    assert.equal(emergencyViewActive(official, true), true);
    assert.equal(emergencyViewActive(official, false), false);
  }
  assert.equal(emergencyViewActive(false, null), false);
  assert.equal(emergencyViewActive(null, null), false);
});

test('residents can enter inactive or unverified Emergency preview and return to Regular', () => {
  let view = reduceEmergencyViewState(INITIAL_EMERGENCY_VIEW_STATE, { type: 'official-status', active: false });
  view = reduceEmergencyViewState(view, { type: 'select', mode: 'emergency' });
  assert.equal(view.selectedMode, 'emergency');
  assert.equal(emergencyViewActive(false, true), true);

  view = reduceEmergencyViewState(view, { type: 'official-status', active: null });
  assert.equal(view.selectedMode, 'emergency');
  view = reduceEmergencyViewState(view, { type: 'select', mode: 'regular' });
  assert.equal(view.selectedMode, 'regular');
  assert.equal(emergencyViewActive(null, false), false);
});

test('official status changes do not override a saved resident view selection', () => {
  let view = reduceEmergencyViewState(INITIAL_EMERGENCY_VIEW_STATE, { type: 'select', mode: 'regular' });
  view = reduceEmergencyViewState(view, { type: 'official-status', active: true });
  assert.equal(view.selectedMode, 'regular');
  view = reduceEmergencyViewState(view, { type: 'select', mode: 'emergency' });
  view = reduceEmergencyViewState(view, { type: 'official-status', active: false });
  assert.equal(view.selectedMode, 'emergency');
  view = reduceEmergencyViewState(view, { type: 'select', mode: 'regular' });
  assert.equal(view.selectedMode, 'regular');
});

test('resident interface choices reset and remain scoped to the authenticated account', () => {
  let view = reduceEmergencyViewState(INITIAL_EMERGENCY_VIEW_STATE, { type: 'reset', uid: 'resident-one' });
  view = reduceEmergencyViewState(view, { type: 'select', mode: 'emergency', uid: 'resident-one' });
  view = reduceEmergencyViewState(view, { type: 'reset', uid: 'resident-two' });

  assert.equal(view.uid, 'resident-two');
  assert.equal(view.selectedMode, 'regular');
});

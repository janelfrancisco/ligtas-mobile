import { test } from 'node:test';
import assert from 'node:assert/strict';

import { emergencyViewActive, normalizeEmergencyMode, shouldApplyEmergencyMode, shouldRefreshEmergencyModeOnForeground } from '../src/services/emergencyModeState';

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

test('personal viewing works independently of official or unavailable mode status', () => {
  for (const official of [true, false, null]) {
    assert.equal(emergencyViewActive(official, true), true);
    assert.equal(emergencyViewActive(official, false), false);
  }
  assert.equal(emergencyViewActive(true, null), true);
  assert.equal(emergencyViewActive(false, null), false);
  assert.equal(emergencyViewActive(null, null), false);
});

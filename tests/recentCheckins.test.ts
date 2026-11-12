import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkinEventTime, recentCheckins } from '../src/services/recentCheckins';

const now = Date.parse('2026-11-11T10:00:00Z');
const day = 24 * 60 * 60 * 1000;

test('the event time takes priority over a delayed upload and checkout update', () => {
  const observedAt = new Date(now - day - 1000).toISOString();
  const record = { observedAt, recordedAt: { toMillis: () => now }, updatedAt: now };
  assert.equal(checkinEventTime(record), now - day - 1000);
  assert.equal(checkinEventTime({ recordedAt: record.recordedAt }), now);
  assert.equal(checkinEventTime({ recordedAt: 'invalid', createdAt: new Date(now) }), now);
  assert.equal(checkinEventTime({}), null);
});

test('the recent list sorts events, omits invalid times and ages out at exactly 24 hours', () => {
  const records = [
    { id: 'edge', recordedAt: now - day }, { id: 'older', recordedAt: now - day + 1000 },
    { id: 'newer', recordedAt: now }, { id: 'unknown', recordedAt: null },
    { id: 'future', recordedAt: now + 2000 },
  ];
  const initial = recentCheckins(records, now);
  assert.deepEqual(initial.entries.map(({ id }) => id), ['newer', 'older']);
  assert.equal(initial.nextChangeAt, now + 1000);
  const expired = recentCheckins(records, initial.nextChangeAt!);
  assert.deepEqual(expired.entries.map(({ id }) => id), ['newer']);
  assert.equal(expired.nextChangeAt, now + 2000);
  assert.deepEqual(recentCheckins(records, now + day + 2000).entries, []);
  assert.equal(records.length, 5);
});

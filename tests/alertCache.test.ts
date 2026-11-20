import assert from 'node:assert/strict';
import { test } from 'node:test';

import { alertCacheKey, ALERT_CACHE_TTL_MS, filterCachedAlerts } from '../src/services/alertCache';

const alert = { id: 'alert-doc', title: 'Flood advisory', description: 'Move to higher ground.', category: 'Weather', source: 'MDRRMO', timestamp: 'Nov 11, 8:00 AM' } as const;

test('alert cache is scoped by barangay and never exposes a document token as the cache key', () => {
  assert.equal(alertCacheKey('borol_1st'), 'ligtas:published-alerts:v1:borol_1st');
  assert.equal(alertCacheKey(null), 'ligtas:published-alerts:v1:municipality');
});

test('offline alerts retain expired entries and reject expired or malformed caches', () => {
  const now = 100_000;
  const cache = { cachedAt: now - 1_000, entries: [
    { alert, expiresAt: null },
    { alert: { ...alert, id: 'expired' }, expiresAt: now },
  ] };

  assert.deepEqual(filterCachedAlerts(cache, now)?.map((item) => item.id), ['alert-doc', 'expired']);
  assert.equal(filterCachedAlerts(cache, now)?.[1].status, 'Expired');
  assert.equal(filterCachedAlerts({ ...cache, cachedAt: now - ALERT_CACHE_TTL_MS - 1 }, now), null);
  assert.equal(filterCachedAlerts('{not-json', now), null);
});

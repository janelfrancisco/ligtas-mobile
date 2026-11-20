import type { AlertCardData } from '@/components/alerts/AlertCard';

export const ALERT_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const ALERT_CACHE_PREFIX = 'ligtas:published-alerts:v1';

export function alertCacheKey(barangayId?: string | null) {
  return `${ALERT_CACHE_PREFIX}:${encodeURIComponent(barangayId || 'municipality')}`;
}

export type AlertCacheEntry = { alert: AlertCardData; expiresAt: number | null };

export function readAlertCache(value: unknown, now = Date.now()): AlertCacheEntry[] | null {
  try {
    const cache = typeof value === 'string' ? JSON.parse(value) : value as any;
    if (!cache || typeof cache.cachedAt !== 'number' || cache.cachedAt > now || now - cache.cachedAt > ALERT_CACHE_TTL_MS || !Array.isArray(cache.entries)) return null;
    return projectAlertEntries(cache.entries.filter((entry: AlertCacheEntry) => entry?.alert?.id
      && (entry.expiresAt === null || (typeof entry.expiresAt === 'number' && Number.isFinite(entry.expiresAt)))), now);
  } catch {
    return null;
  }
}

export function filterCachedAlerts(value: unknown, now = Date.now()): AlertCardData[] | null {
  return readAlertCache(value, now)?.map(entry => entry.alert) ?? null;
}

export function projectAlertEntries(entries: AlertCacheEntry[], now = Date.now()): AlertCacheEntry[] {
  return entries.map(entry => ({
    ...entry,
    alert: { ...entry.alert, status: entry.alert.status === 'Expired' || (entry.expiresAt !== null && entry.expiresAt <= now) ? 'Expired' as const : 'Active' as const },
  })).sort((left, right) => Number(left.alert.status === 'Expired') - Number(right.alert.status === 'Expired')
    || (right.alert.publishedAt ?? 0) - (left.alert.publishedAt ?? 0));
}

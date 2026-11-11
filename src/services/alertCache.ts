import type { AlertCardData } from '@/components/alerts/AlertCard';

export const ALERT_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const ALERT_CACHE_PREFIX = 'ligtas:published-alerts:v1';

export function alertCacheKey(barangayId?: string | null) {
  return `${ALERT_CACHE_PREFIX}:${encodeURIComponent(barangayId || 'municipality')}`;
}

export function filterCachedAlerts(value: unknown, now = Date.now()): AlertCardData[] | null {
  try {
    const cache = typeof value === 'string' ? JSON.parse(value) : value as any;
    if (!cache || typeof cache.cachedAt !== 'number' || cache.cachedAt > now || now - cache.cachedAt > ALERT_CACHE_TTL_MS || !Array.isArray(cache.entries)) return null;
    return cache.entries
      .filter((entry: any) => entry?.alert?.id && (entry.expiresAt === null || (typeof entry.expiresAt === 'number' && entry.expiresAt > now)))
      .map((entry: any) => entry.alert as AlertCardData);
  } catch {
    return null;
  }
}

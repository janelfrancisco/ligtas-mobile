import { alertTimestampMillis, isPublished } from './validation';

export type MobileAlertStatus = 'Active' | 'Expired';

export function mobileAlertStatus(data: Record<string, any>, now = Date.now()): MobileAlertStatus | null {
  const status = String(data.status ?? '').toLowerCase();
  if (['deactivated', 'cancelled', 'inactive'].includes(status) || data.deactivatedAt || data.isActive === false || data.active === false) return null;
  if (status === 'expired') return alertTimestampMillis(data.publishedAt) === null ? null : 'Expired';
  if (isPublished(data, now)) return 'Active';
  const expiresAt = alertTimestampMillis(data.expiresAt);
  if (['active', 'published', 'monitoring'].includes(status) && data.validityMode !== 'manual' && expiresAt !== null && expiresAt <= now) return 'Expired';
  return null;
}

export const ALERT_DATE_FILTERS = ['All Dates', 'Today', 'Last 7 Days', 'Last 30 Days', 'Custom Date Range'] as const;
export type AlertDateFilter = typeof ALERT_DATE_FILTERS[number];
export type AlertDateRange = { start: number | null; end: number | null; error: string };

function manilaDateStart(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const instant = Date.parse(value + 'T00:00:00+08:00');
  if (!Number.isFinite(instant) || new Date(instant + 8 * 3600000).toISOString().slice(0, 10) !== value) return null;
  return instant;
}

export function alertDateRange(filter: AlertDateFilter, from = '', to = '', now = Date.now()): AlertDateRange {
  if (filter === 'All Dates') return { start: null, end: null, error: '' };
  const day = 86400000;
  if (filter === 'Custom Date Range') {
    const start = manilaDateStart(from), end = manilaDateStart(to);
    if (start === null || end === null) return { start: null, end: null, error: 'Enter valid dates in YYYY-MM-DD format.' };
    if (start > end) return { start: null, end: null, error: 'From date must be on or before To date.' };
    return { start, end: end + day, error: '' };
  }
  const today = manilaDateStart(new Date(now + 8 * 3600000).toISOString().slice(0, 10))!;
  const days = filter === 'Last 30 Days' ? 30 : filter === 'Last 7 Days' ? 7 : 1;
  return { start: today - (days - 1) * day, end: today + day, error: '' };
}

export function matchesAlertDate(publishedAt: number | null | undefined, range: AlertDateRange): boolean {
  if (range.error) return false;
  if (range.start === null && range.end === null) return true;
  if (typeof publishedAt !== 'number' || !Number.isFinite(publishedAt)) return false;
  return (range.start === null || publishedAt >= range.start) && (range.end === null || publishedAt < range.end);
}

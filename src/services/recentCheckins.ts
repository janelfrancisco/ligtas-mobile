const DAY_MS = 24 * 60 * 60 * 1000;

export function checkinTimestamp(value: unknown): number | null {
  if (value && typeof value === 'object' && 'toMillis' in value && typeof value.toMillis === 'function') {
    return checkinTimestamp(value.toMillis());
  }
  const millis = value instanceof Date ? value.getTime()
    : typeof value === 'string' ? Date.parse(value)
    : value;
  return typeof millis === 'number' && Number.isFinite(millis) ? millis : null;
}

export function checkinEventTime(record: { observedAt?: unknown; recordedAt?: unknown; createdAt?: unknown }) {
  return checkinTimestamp(record.observedAt) ?? checkinTimestamp(record.recordedAt) ?? checkinTimestamp(record.createdAt);
}

export function recentCheckins<T extends { recordedAt: number | null }>(records: T[], now: number) {
  let nextChangeAt = Infinity;
  const entries = records.filter(({ recordedAt }) => {
    if (recordedAt === null || recordedAt <= now - DAY_MS) return false;
    if (recordedAt > now) {
      nextChangeAt = Math.min(nextChangeAt, recordedAt);
      return false;
    }
    nextChangeAt = Math.min(nextChangeAt, recordedAt + DAY_MS);
    return true;
  }).sort((a, b) => b.recordedAt! - a.recordedAt!);
  return { entries, nextChangeAt: Number.isFinite(nextChangeAt) ? nextChangeAt : null };
}

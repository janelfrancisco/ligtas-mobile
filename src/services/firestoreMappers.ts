export function timestampText(value: any, fallback = 'Recently') {
  const date = value?.toDate ? value.toDate() : value ? new Date(value) : null;

  if (!date || Number.isNaN(date.getTime())) return fallback;

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function normalizeStatus(value: unknown, fallback = 'Pending') {
  const raw = String(value ?? fallback).trim().toLowerCase();
  if (raw.includes('verified') || raw.includes('approved')) return 'Verified';
  if (raw.includes('reject')) return 'Rejected';
  return 'Pending';
}


export function reportBarangayLabel(value: unknown) {
  const raw = String(value ?? '').trim();
  if (!raw) return 'No barangay assigned.';
  return raw.replace(/^barangay[_\s-]*/i, '').replace(/[_-]+/g, ' ')
    .replace(/\b[a-z]/g, letter => letter.toUpperCase());
}

export function reportReviewStatus(data: { status?: unknown; verification?: unknown; reportStatus?: unknown }): 'Pending' | 'Verified' | 'Rejected' | 'Resolved' {
  const values = [data.status, data.verification, data.reportStatus].map(value => String(value ?? '').trim().toLowerCase());
  if (values.some(value => ['rejected', 'denied', 'invalid'].includes(value))) return 'Rejected';
  if (values.includes('resolved')) return 'Resolved';
  if (values.includes('pending')) return 'Pending';
  return values.some(value => ['verified', 'approved'].includes(value)) ? 'Verified' : 'Pending';
}

export function reportResolutionDate(value: any): string | undefined {
  const time = value?.toMillis?.() ?? value?.toDate?.()?.getTime()
    ?? (value?.seconds !== undefined ? value.seconds * 1000 : value?._seconds !== undefined ? value._seconds * 1000 : new Date(value ?? NaN).getTime());
  if (!Number.isFinite(time)) return undefined;
  return new Intl.DateTimeFormat('en-PH', { timeZone:'Asia/Manila', year:'numeric',month:'short',day:'numeric',hour:'numeric',minute:'2-digit' }).format(time);
}

export function reportedWaterLevel(data: { type?: unknown; reportType?: unknown; waterLevel?: unknown; floodingLevel?: unknown }) {
  const road = /road/i.test(String(data.type ?? data.reportType ?? ''));
  const value = road ? data.floodingLevel : data.waterLevel ?? data.floodingLevel;
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

export function reportDisplayId(value: unknown): string | undefined {
  const raw = typeof value === 'string' ? value.trim() : '';
  const match = /^(?:RP-|RPT)(\d+)$/i.exec(raw);
  if (!match) return undefined;
  const number = Number(match[1]);
  if (!Number.isSafeInteger(number) || number < 1) return undefined;
  return `RP-${String(number).padStart(5, '0')}`;
}

// Display-only label: retain the original saved address and coordinates.
export function reportLocationLabel(value: unknown) {
  const raw = String(value ?? '').trim();
  const coordinatePair = /[\(\[]?\s*[+-]?\d{1,2}\.\d+\s*,\s*[+-]?\d{1,3}\.\d+\s*[\)\]]?/g;
  const label = raw.replace(coordinatePair, '')
    .replace(/[\u{1F4CD}\u{1F4CC}]/gu, '')
    .replace(/\b(?:pinned|pin)\s+location\b\s*[:;,\-\u2013\u2014]?\s*/gi, '')
    .replace(/\(\s*\)|\[\s*\]/g, '')
    .replace(/^[\s,;|\-\u2013\u2014]+|[\s,;|\-\u2013\u2014]+$/g, '').trim();
  return label || 'Location not recorded.';
}

export function reportRoadConditions(data: { roadStatus?: unknown; floodingLevel?: unknown; condition?: unknown }) {
  const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
  const legacy = text(data.condition);
  const road = text(data.roadStatus) || legacy.match(/^Road Status:\s*(.*?)(?:\s*(?:[\u2022|;]|\u00e2\u20ac\u00a2)\s*Flooding:|$)/i)?.[1]?.trim() || '';
  const depth = text(data.floodingLevel) || legacy.match(/(?:Flooding|Flood Depth):\s*(.+)$/i)?.[1]?.trim() || '';
  const status = /^(not passable|impassable|closed)$/i.test(road) ? 'Impassable'
    : /^limited access$/i.test(road) ? 'Limited Access' : /^passable$/i.test(road) ? 'Passable' : road || 'Not specified';
  return { status, depth: depth || 'Not specified' };
}

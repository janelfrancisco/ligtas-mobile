export function reportBarangayLabel(value: unknown) {
  const raw = String(value ?? '').trim();
  if (!raw) return 'No barangay assigned.';
  return raw.replace(/^barangay[_\s-]*/i, '').replace(/[_-]+/g, ' ')
    .replace(/\b[a-z]/g, letter => letter.toUpperCase());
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

export function reportBarangayLabel(value: unknown) {
  const raw = String(value ?? '').trim();
  if (!raw) return 'No barangay assigned.';
  return raw.replace(/^barangay[_\s-]*/i, '').replace(/[_-]+/g, ' ')
    .replace(/\b[a-z]/g, letter => letter.toUpperCase());
}

// Display-only label: retain the original saved address and coordinates.
export function reportLocationLabel(value: unknown) {
  const raw = String(value ?? '').trim();
  const coordinatePair = /[\(\[]?\s*[+-]?\d{1,2}\.\d+\s*,\s*[+-]?\d{1,3}\.\d+\s*[\)\]]?/g;
  const label = raw.replace(coordinatePair, '')
    .replace(/^[\s\u{1F4CD}\u{1F4CC}]+/u, '')
    .replace(/^(?:pinned|pin)\s+location\s*[:;,\-]?\s*/i, '')
    .replace(/^[\s,;|\-]+|[\s,;|\-]+$/g, '').trim();
  return label || 'Location not recorded.';
}

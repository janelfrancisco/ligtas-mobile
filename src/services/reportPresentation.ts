export function reportBarangayLabel(value: unknown) {
  const raw = String(value ?? '').trim();
  if (!raw) return 'No barangay assigned.';
  return raw.replace(/^barangay[_\s-]*/i, '').replace(/[_-]+/g, ' ')
    .replace(/\b[a-z]/g, letter => letter.toUpperCase());
}

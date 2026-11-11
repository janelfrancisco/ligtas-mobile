export function normalizePhone(value: string) {
  let digits = value.replace(/\D/g, '');
  if (digits.startsWith('63') && digits.length === 12) digits = digits.slice(2);
  if (digits.startsWith('0') && digits.length === 11) digits = digits.slice(1);
  if (!/^9\d{9}$/.test(digits)) throw new Error('Enter a valid Philippine mobile number.');
  return digits;
}

export function normalizeUserRole(value: unknown): 'RESIDENT' | 'BARANGAY_OFFICIAL' | 'LGU_ADMIN' {
  if (['BARANGAY_OFFICIAL', 'barangay_official', 'barangayOfficial'].includes(String(value))) return 'BARANGAY_OFFICIAL';
  if (['LGU_ADMIN', 'lgu_mdrrmo', 'lguAdmin', 'mdrrmo'].includes(String(value))) return 'LGU_ADMIN';
  return 'RESIDENT';
}

export function validEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && !value.toLowerCase().endsWith('@ligtas.local');
}

export function validatePassword(value: string) {
  if (value.length < 8) throw new Error('Use at least 8 characters for your password.');
}

export function normalizeBarangay(value?: string | null) {
  return String(value ?? '').toLowerCase().replace(/^barangay[_\s-]*/, '')
    .replace(/[_\s-]+/g, '').replace(/1st/g, 'first').replace(/2nd/g, 'second');
}

export function reportPriority(waterLevel = '', roadStatus = ''): 'Critical' | 'High' | 'Normal' {
  if (/waist|chest/i.test(waterLevel) || /not passable|closed/i.test(roadStatus)) return 'Critical';
  if (/knee/i.test(waterLevel) || /limit/i.test(roadStatus)) return 'High';
  return 'Normal';
}
export function normalizeReportStatus(value: unknown): 'Verified' | 'Pending' | 'Rejected' | 'Resolved' {
  const status = String(value ?? '').trim().toLowerCase();
  if (status === 'verified' || status === 'approved') return 'Verified';
  if (status === 'rejected') return 'Rejected';
  if (status === 'resolved') return 'Resolved';
  return 'Pending';
}

export function householdQr(id: string) {
  return JSON.stringify({ app: 'ligtas', version: 1, householdId: id });
}

export function parseHouseholdQr(value: string) {
  let id = value.trim();
  if (id.startsWith('{')) {
    const payload = JSON.parse(id);
    if (payload.app !== 'ligtas' || payload.version !== 1) throw new Error('This is not a LigTAS household QR.');
    id = String(payload.householdId ?? '');
  }
  if (!/^H-[A-Z0-9-]{5,36}$/i.test(id) && !/^HH-\d{5,}$/i.test(id)) throw new Error('Enter a valid household ID or reference number, or scan its QR code.');
  return id.toUpperCase();
}

export function alertTimestampMillis(value: any): number | null {
  const millis = value?.toMillis?.() ?? value?.toDate?.()?.getTime()
    ?? (value == null ? null : new Date(value).getTime());
  return typeof millis === 'number' && Number.isFinite(millis) ? millis : null;
}

export function isPublished(data: Record<string, any>, now = Date.now()) {
  const expiry = alertTimestampMillis(data.expiresAt);
  return ['active', 'published', 'monitoring'].includes(String(data.status ?? '').toLowerCase())
    && (expiry === null || expiry > now);
}

export function alertInArea(data: Record<string, any>, barangayId?: string | null) {
  if (data.coverageArea === 'municipality' || data.locationScope?.type === 'municipality') return true;
  const areas = [data.locationScope?.barangayIds, data.barangayIds]
    .find(value => Array.isArray(value) && value.length > 0)
    ?? (data.barangayId ? [data.barangayId] : []);
  if (areas.length === 0) return data.locationScope?.type !== 'barangay' && data.coverageArea !== 'barangay';
  const target = normalizeBarangay(barangayId);
  return Boolean(target) && areas.some((id: unknown) => typeof id === 'string' && normalizeBarangay(id) === target);
}

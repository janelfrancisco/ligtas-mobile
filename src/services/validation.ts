export function normalizePhone(value: string) {
  const match = /^(?:\+?63|0)?(9\d{9})$/.exec(value.trim().replace(/[\s()-]/g, ''));
  if (!match || value.length > 32) throw new Error('Enter a valid Philippine mobile number.');
  return match[1];
}

export function normalizeUserRole(value: unknown): 'RESIDENT' | 'BARANGAY_OFFICIAL' | 'LGU_ADMIN' {
  if (['BARANGAY_OFFICIAL', 'barangay_official', 'barangayOfficial'].includes(String(value))) return 'BARANGAY_OFFICIAL';
  if (['LGU_ADMIN', 'lgu_mdrrmo', 'lguAdmin', 'mdrrmo'].includes(String(value))) return 'LGU_ADMIN';
  return 'RESIDENT';
}

export function validEmail(value: string) {
  if (value.length > 254 || /\s/.test(value)) return false;
  const parts = value.split('@');
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  if (!local || local.length > 64 || !/^[a-z0-9!#$%&'*+/=?^_`{|}~.-]+$/i.test(local)
    || local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  const labels = domain.split('.');
  return labels.length >= 2 && /^[a-z]{2,63}$/i.test(labels[labels.length - 1])
    && labels.every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label))
    && domain.toLowerCase() !== 'ligtas.local';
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
    try {
      const payload = JSON.parse(id);
      if (payload?.app !== 'ligtas' || payload.version !== 1 || typeof payload.householdId !== 'string') throw new Error();
      id = payload.householdId.trim();
    } catch {
      throw new Error('This is not a LigTAS household QR.');
    }
  }
  if (!/^H-[A-Z0-9-]{5,36}$/i.test(id) && !/^HH-\d{4,36}$/i.test(id)) throw new Error('Enter a valid household ID or reference number, or scan its QR code.');
  return id.toUpperCase();
}

export function alertTimestampMillis(value: any): number | null {
  const millis = value?.toMillis?.() ?? value?.toDate?.()?.getTime()
    ?? (value == null ? null : value._seconds!==undefined?value._seconds*1000:value.seconds!==undefined?value.seconds*1000:new Date(value).getTime());
  return typeof millis === 'number' && Number.isFinite(millis) ? millis : null;
}

export function isPublished(data: Record<string, any>, now = Date.now()) {
  const expiry = data.validityMode==='manual'?null:alertTimestampMillis(data.expiresAt);
  return ['active', 'published', 'monitoring'].includes(String(data.status ?? '').toLowerCase())
    && !data.deactivatedAt && data.isActive!==false && data.active!==false
    && (data.validityMode!=='scheduled' || expiry!==null)
    && (data.validityMode==='manual' || data.expiresAt==null || expiry!==null)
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

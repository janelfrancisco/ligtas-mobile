'use strict';
const { createHash } = require('node:crypto');
const normalize = (value) => String(value ?? '').toLowerCase().replace(/^barangay[_\s-]*/, '').replace(/[_\s-]+/g, '').replace(/1st/g, 'first').replace(/2nd/g, 'second');
function published(data, now = Date.now()) {
  const expires = data?.expiresAt?.toMillis?.() ?? (data?.expiresAt ? new Date(data.expiresAt).getTime() : null);
  return ['active', 'published', 'monitoring'].includes(String(data?.status ?? '').toLowerCase())
    && (expires === null || (Number.isFinite(expires) && expires > now));
}
function inArea(data, user) {
  if (['LGU_ADMIN', 'lgu_mdrrmo', 'lguAdmin', 'mdrrmo'].includes(user.role) || data.coverageArea === 'municipality' || data.locationScope?.type === 'municipality') return true;
  const values = data.locationScope?.barangayIds ?? data.barangayIds ?? (data.barangayId ? [data.barangayId] : []);
  if (!Array.isArray(values)) return false;
  if (values.length === 0) return data.coverageArea !== 'barangay' && data.locationScope?.type !== 'barangay';
  return values.some((id) => normalize(id) !== '' && normalize(id) === normalize(user.barangayId));
}
function kindForAlert(data) { return /evac/i.test(`${data.category ?? ''} ${data.alertType ?? ''}`) ? 'evacuation' : 'alert'; }
function enabled(user, kind) {
  if (user.disabled === true) return false;
  const key = { alert: 'Flood Alerts', evacuation: 'Evacuation Updates', report: 'Report Updates', household: 'Household Updates' }[kind];
  return user.notificationPreferences?.[key] !== false;
}
function retryDelay(attempt) { return Math.min(3600000, 60000 * 2 ** Math.min(Math.max(attempt - 1, 0), 6)); }
function alertRevision(id, alert) {
  // All delivery-affecting fields belong in the revision, including legacy scope fields.
  const fields = [id, alert.title ?? null, alert.message ?? alert.description ?? null,
    alert.priority ?? null, alert.category ?? null, alert.alertType ?? null,
    alert.coverageArea ?? null, alert.locationScope ?? null, alert.barangayIds ?? null,
    alert.barangayId ?? null, alert.publishedAt ?? null, alert.expiresAt ?? null];
  return createHash('sha256').update(JSON.stringify(fields)).digest('hex');
}
module.exports = { published, inArea, kindForAlert, enabled, retryDelay, alertRevision };

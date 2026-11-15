'use strict';
const { createHash } = require('node:crypto');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, Timestamp, FieldValue } = require('firebase-admin/firestore');
const { onDocumentWritten, onDocumentCreated } = require('firebase-functions/v2/firestore');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { setGlobalOptions } = require('firebase-functions/v2');
const { published, inArea, kindForAlert, enabled, retryDelay, alertRevision } = require('./notificationPolicy');

initializeApp();
setGlobalOptions({ region: 'asia-east1', maxInstances: 1 });
const db = getFirestore();
const hash = (value) => createHash('sha256').update(value).digest('hex');
const now = () => Timestamp.now();
const later = (ms) => Timestamp.fromMillis(Date.now() + ms);
const deliveries = db.collection('notificationDeliveries');

async function queueForUser(uid, payload, revision) {
  const profile = (await db.doc(`users/${uid}`).get()).data();
  if (!profile || !enabled(profile, payload.kind)) return;
  const devices = await db.collection(`users/${uid}/devices`).where('enabled', '==', true).get();
  for (const device of devices.docs) {
    const id = hash(`${revision}:${device.ref.path}`);
    try {
      await deliveries.doc(id).create({ ...payload, userId: uid, devicePath: device.ref.path,
        state: 'pending', attempts: 0, nextAttemptAt: now(), createdAt: now(), expiresAt: later(24 * 3600000) });
    } catch (error) { if (error.code !== 6 && error.code !== 'already-exists') throw error; }
  }
}
exports.queuePublishedAlerts = onDocumentWritten({ document: 'alerts/{id}', retry: true }, async (event) => {
  const alert = event.data?.after.data();
  const cancelled=alert?.status==='deactivated' && Boolean(alert.deactivatedAt);
  if (!alert || (!published(alert) && !cancelled)) return;
  const updated=Boolean(event.data?.before.data()?.publishedAt);
  const kind = kindForAlert(alert);
  const revision = alertRevision(event.params.id, alert);
  // Read users in bounded pages; replaying an event cannot recreate accepted queue items.
  let cursor;
  while (true) {
    let query = db.collection('users').orderBy('__name__').limit(200);
    if (cursor) query = query.startAfter(cursor);
    const page = await query.get();
    for (const user of page.docs) if (inArea(alert, user.data())) {
      await queueForUser(user.id, { kind, targetId: event.params.id, sourcePath: event.data.after.ref.path, revision,
        cancelled, title: ((cancelled?'Alert cancelled: ':updated?'Alert updated: ':'')+String(alert.title ?? 'LigTAS advisory')).slice(0, 100), body: cancelled?'This alert has been deactivated by LGU/MDRRMO. '+String(alert.deactivationReason || '').slice(0,300):String(alert.message ?? alert.description ?? '').slice(0, 500) }, cancelled?`alert-cancelled:${revision}`:`alert:${revision}`);
    }
    if (page.size < 200) break;
    cursor = page.docs[page.docs.length - 1];
  }
});
exports.queueReportReviews = onDocumentWritten({ document: 'reports/{id}', retry: true }, async (event) => {
  const before = event.data?.before.data();
  const report = event.data?.after.data();
  const status = String(report?.verification ?? report?.status ?? '').toLowerCase();
  if (!report?.reporterId || !['verified', 'rejected', 'resolved'].includes(status) || status === String(before?.verification ?? before?.status ?? '').toLowerCase()) return;
  await queueForUser(report.reporterId, { kind: 'report', targetId: event.params.id, sourcePath: event.data.after.ref.path,
    expectedStatus: status, title: 'Report Update', body: `Your report was ${status}. Open LigTAS for details.` }, `report:${event.params.id}:${event.id}`);
});
exports.queueHouseholdDecisions = onDocumentWritten({ document: 'householdRequests/{id}', retry: true }, async (event) => {
  const before = event.data?.before.data();
  const request = event.data?.after.data();
  if (!request?.userId || !['Approved', 'Rejected'].includes(request.status) || request.status === before?.status) return;
  await queueForUser(request.userId, { kind: 'household', targetId: request.householdId, sourcePath: event.data.after.ref.path,
    expectedStatus: request.status, title: 'Household Request', body: `Your household membership request was ${request.status.toLowerCase()}.` }, `household:${event.params.id}:${event.id}`);
});

async function expoRequest(endpoint, payload) {
  const response = await fetch(`https://exp.host/--/api/v2/push/${endpoint}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload), signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Push service HTTP ${response.status}`);
  const json = await response.json();
  if (json.errors || !json.data) throw new Error('Push service rejected the request. Check delivery configuration.');
  return json.data;
}
async function finish(ref, state, error = null) {
  await ref.update({ state, error, nextAttemptAt: FieldValue.delete(), updatedAt: now() });
}
async function disableInvalidDevice(path, token) {
  await db.runTransaction(async (transaction) => {
    const ref = db.doc(path);
    const snapshot = await transaction.get(ref);
    if (snapshot.data()?.token === token) transaction.update(ref, { enabled: false, updatedAt: now() });
  });
}
async function processDelivery(ref) {
  const job = await db.runTransaction(async (transaction) => {
    const current = (await transaction.get(ref)).data();
    if (!current?.nextAttemptAt || current.nextAttemptAt.toMillis() > Date.now()) return null;
    transaction.update(ref, { nextAttemptAt: later(120000), updatedAt: now() });
    return current;
  });
  if (!job) return;
  if (job.expiresAt.toMillis() <= Date.now()) return finish(ref, 'expired');
  try {
    if (job.ticketId) {
      const receipts = await expoRequest('getReceipts', { ids: [job.ticketId] });
      const receipt = receipts[job.ticketId];
      if (!receipt) { await ref.update({ nextAttemptAt: later(15 * 60000) }); return; }
      if (receipt.details?.error === 'DeviceNotRegistered') await disableInvalidDevice(job.devicePath, job.token);
      return finish(ref, receipt.status === 'ok' ? 'delivered_to_provider' : 'failed', receipt.details?.error ?? null);
    }
    const [userSnapshot, deviceSnapshot, sourceSnapshot] = await db.getAll(db.doc(`users/${job.userId}`), db.doc(job.devicePath), db.doc(job.sourcePath));
    const user = userSnapshot.data();
    const device = deviceSnapshot.data();
    const source = sourceSnapshot.data();
    if (!user || !source || !enabled(user, job.kind) || !device?.enabled) return finish(ref, 'skipped');
    if (['alert', 'evacuation'].includes(job.kind) && (!(job.cancelled ? source.status==='deactivated' && source.deactivatedAt : published(source)) || !inArea(source, user))) return finish(ref, 'skipped');
    if (job.revision && job.revision !== alertRevision(job.targetId, source)) return finish(ref, 'superseded');
    if (job.kind === 'report' && (source.reporterId !== job.userId || String(source.verification ?? source.status).toLowerCase() !== job.expectedStatus)) return finish(ref, 'skipped');
    if (job.kind === 'household' && (source.userId !== job.userId || source.status !== job.expectedStatus)) return finish(ref, 'skipped');
    if (!/^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$/.test(device.token)) return finish(ref, 'failed', 'Invalid device token');
    const tickets = await expoRequest('send', [{ to: device.token, sound: 'default', channelId: 'default',
      title: job.title, body: job.body, data: { userId: job.userId, kind: job.kind, targetId: job.targetId },
      ttl: Math.min(3600, Math.max(1, Math.floor((Math.min(job.expiresAt.toMillis(),!job.cancelled && ['alert','evacuation'].includes(job.kind) && source.validityMode!=='manual' ? source.expiresAt?.toMillis?.() ?? (source.expiresAt?new Date(source.expiresAt).getTime():Infinity) : Infinity) - Date.now()) / 1000))) }]);
    const ticket = tickets[0];
    if (ticket?.status === 'ok' && ticket.id) {
      await ref.update({ state: 'awaiting_receipt', ticketId: ticket.id, token: device.token, nextAttemptAt: later(15 * 60000), updatedAt: now() });
    } else if (ticket?.details?.error === 'MessageRateExceeded') {
      throw new Error('Push service rate limit');
    } else {
      if (ticket?.details?.error === 'DeviceNotRegistered') await disableInvalidDevice(job.devicePath, device.token);
      await finish(ref, 'failed', ticket?.details?.error ?? 'Missing push ticket');
    }
  } catch (error) {
    const attempts = (job.attempts ?? 0) + 1;
    if (attempts >= 8) await finish(ref, 'failed', String(error.message));
    else await ref.update({ attempts, error: String(error.message), nextAttemptAt: later(retryDelay(attempts)), updatedAt: now() });
  }
}
// Dispatch newly queued work immediately; the scheduler handles retries and receipts.
exports.dispatchQueuedNotification = onDocumentCreated({
  document: 'notificationDeliveries/{id}', retry: true, timeoutSeconds: 120, concurrency: 1,
}, async (event) => {
  if (event.data) await processDelivery(event.data.ref);
});
exports.deliverNotifications = onSchedule({ schedule: 'every 1 minutes', timeoutSeconds: 540, maxInstances: 1, concurrency: 1 }, async () => {
  const due = await deliveries.where('nextAttemptAt', '<=', now()).orderBy('nextAttemptAt').limit(25).get();
  for (const item of due.docs) await processDelivery(item.ref);
});
exports.cleanupNotificationHistory = onSchedule('every 24 hours', async () => {
  const cutoff = Timestamp.fromMillis(Date.now() - 7 * 24 * 3600000);
  const old = await deliveries.where('expiresAt', '<', cutoff).limit(400).get();
  const batch = db.batch();
  old.docs.forEach((item) => batch.delete(item.ref));
  await batch.commit();
});

// Server-owned audit entries for committed mobile/client operations, including offline outbox sync.
const {onDocumentWrittenWithAuthContext}=require('firebase-functions/v2/firestore');
const {createActivityHandler}=require('./activityAudit');
for(const collection of ['reports','users','alerts','evacuationCenters','evacuationRecords','activeEvacuations']){
 exports['audit_'+collection]=onDocumentWrittenWithAuthContext({document:collection+'/{id}',retry:true},createActivityHandler(db,collection));
}

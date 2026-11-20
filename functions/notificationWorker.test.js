'use strict';
const { readFileSync } = require('node:fs');
const { runInNewContext } = require('node:vm');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const policy = require('./notificationPolicy');

// Exercise the exported worker with in-memory adapters, never the live project or Expo.
function worker(overrides = {}) {
  const timestamp = (ms) => ({ toMillis: () => ms });
  const job = {
    state: 'pending', kind: 'report', userId: 'resident', targetId: 'r1',
    sourcePath: 'reports/r1', devicePath: 'users/resident/devices/d1',
    expectedStatus: 'verified', title: 'Report Update', body: 'Your report was verified.',
    attempts: 0, nextAttemptAt: timestamp(Date.now() - 1000),
    expiresAt: timestamp(Date.now() + 3600000), ...overrides.job,
  };
  const updates = [];
  const calls = [];
  const ref = { id: 'delivery-1', update: async (data) => { updates.push(data); Object.assign(job, data); } };
  const profile = { notificationPreferences: {}, ...overrides.profile };
  const device = { enabled: true, token: 'ExpoPushToken[test]', ...overrides.device };
  const source = { reporterId: 'resident', verification: 'Verified', ...overrides.source };
  const db = {
    collection: () => ({}), doc: (path) => ({ path }),
    runTransaction: async (fn) => fn({
      get: async () => ({ data: () => ({ ...job }) }),
      update: (_ref, data) => { updates.push(data); Object.assign(job, data); },
    }),
    getAll: async () => [profile, device, source].map((value) => ({ data: () => value })),
  };
  const handlers = {};
  const modules = {
    'node:crypto': require('node:crypto'),
    'firebase-admin/app': { initializeApp() {} },
    'firebase-admin/firestore': { getFirestore: () => db,
      Timestamp: { now: () => timestamp(Date.now()), fromMillis: timestamp },
      FieldValue: { delete: () => null } },
    'firebase-functions/v2/firestore': { onDocumentWrittenWithAuthContext: (_options,fn)=>fn, onDocumentWritten: (_options, fn) => fn,
      onDocumentCreated: (options, fn) => { handlers.options = options; return fn; } },
    'firebase-functions/v2/scheduler': { onSchedule: (_options, fn) => fn },
    'firebase-functions/v2': { setGlobalOptions() {} },
    './notificationPolicy': policy, './activityAudit': require('./activityAudit'),
  };
  const exported = {};
  runInNewContext(readFileSync(require.resolve('./index'), 'utf8'), {
    require: (name) => { if (!(name in modules)) throw new Error(`Unexpected module ${name}`); return modules[name]; },
    exports: exported, Date, JSON, Math, String, AbortSignal,
    fetch: async (url, options) => {
      calls.push({ url, payload: JSON.parse(options.body) });
      if (overrides.networkError) throw new Error('Temporary connection failure');
      return { ok: true, json: async () => ({ data: [{ status: 'ok', id: 'ticket-1' }] }) };
    },
  });
  return { job, updates, calls, handlers, run: () => exported.dispatchQueuedNotification({ data: { ref } }) };
}

test('new queue documents dispatch without waiting for the scheduled sweep', async () => {
  const w = worker();
  assert.equal(w.handlers.options.document, 'notificationDeliveries/{id}');
  await w.run();
  assert.equal(w.calls.length, 1);
  assert.equal(w.calls[0].payload[0].data.userId, 'resident');
  assert.equal(w.job.state, 'awaiting_receipt');
  assert.equal(w.job.ticketId, 'ticket-1');
  await w.run();
  assert.equal(w.calls.length, 1, 'the lease prevents a duplicate invocation from sending again');
});

test('both mobile roles receive severity-specific remote notification payloads, including a stable Android deduplication tag',async()=>{
 for(const role of ['RESIDENT','BARANGAY_OFFICIAL'])for(const priority of ['Low','Moderate','High','Critical']){
  const w=worker({job:{kind:'alert',userId:role,targetId:'alert-1'},profile:{role,barangayId:'barangay_santol'},source:{status:'published',priority,coverageArea:'barangay',barangayId:'barangay_santol'},device:{platform:'android',notificationChannelVersion:1}});
  await w.run();assert.equal(w.calls.length,1);
  const payload=w.calls[0].payload[0],urgent=['High','Critical'].includes(priority);
  assert.equal(payload.channelId,urgent?'ligtas-alerts-urgent-v1':'ligtas-alerts-standard-v1');assert.equal(payload.priority,urgent?'high':'normal');assert.equal(payload.sound,'default');
  assert.equal(payload.data.targetId,'alert-1');assert.equal(payload.data.notificationId,'delivery-1');assert.equal(payload.tag,'ligtas:delivery-1');
  await w.run();assert.equal(w.calls.length,1);
 }
});

test('disabled preferences and outdated report decisions are skipped before sending', async () => {
  for (const options of [
    { profile: { notificationPreferences: { 'Report Updates': false } } },
    { source: { verification: 'Rejected' } },
    { source: { reporterId: 'someone-else' } },
    { device: { enabled: false } },
  ]) {
    const w = worker(options);
    await w.run();
    assert.equal(w.calls.length, 0);
    assert.equal(w.job.state, 'skipped');
  }
});

test('expired delivery never contacts the push provider', async () => {
  const w = worker({ job: { expiresAt: { toMillis: () => Date.now() - 1 } } });
  await w.run();
  assert.equal(w.job.state, 'expired');
  assert.equal(w.calls.length, 0);
});

test('transient send failure schedules a retry and stops after the attempt budget', async () => {
  const w = worker({ networkError: true });
  await w.run();
  assert.equal(w.job.attempts, 1);
  assert.ok(w.job.nextAttemptAt.toMillis() > Date.now());
  const exhausted = worker({ networkError: true, job: { attempts: 7 } });
  await exhausted.run();
  assert.equal(exhausted.job.state, 'failed');
  assert.equal(exhausted.job.nextAttemptAt, null);
});

test('cancellation pushes are delivered for deactivated alerts while stale active warnings are skipped',async()=>{
 const source={status:'deactivated',deactivatedAt:new Date().toISOString(),coverageArea:'municipality'};
 const cancellation=worker({job:{kind:'alert',cancelled:true},source});await cancellation.run();assert.equal(cancellation.calls.length,1);assert.equal(cancellation.job.state,'awaiting_receipt');
 const stale=worker({job:{kind:'alert'},source});await stale.run();assert.equal(stale.calls.length,0);assert.equal(stale.job.state,'skipped');
});

test('scheduled-alert push TTL cannot outlive the alert expiration',async()=>{const w=worker({job:{kind:'alert'},source:{status:'published',validityMode:'scheduled',expiresAt:new Date(Date.now()+30000).toISOString(),coverageArea:'municipality'}});await w.run();assert.equal(w.calls.length,1);assert.ok(w.calls[0].payload[0].ttl>0 && w.calls[0].payload[0].ttl<=30);});

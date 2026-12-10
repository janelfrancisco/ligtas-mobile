import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import { parseHouseholdQr, normalizeUserRole } from '../src/services/validation';

function load(file: string, imports: Record<string, any>, extra = '') {
  const output: any = {};
  const code = ts.transpileModule(readFileSync(new URL('../' + file, import.meta.url), 'utf8') + extra, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInThisContext('(function(exports, require) {' + code + '\n})')(output, (name: string) => {
    assert.ok(name in imports, 'Unexpected import ' + name); return imports[name];
  });
  return output;
}
const tick = async () => { for (let i = 0; i < 16; i++) await Promise.resolve(); };
function harness() {
  const storage = new Map<string, string>();
  const auth: any = { currentUser: { uid: 'official' } };
  let online = true, sequence = 0;
  const calls: any[] = [];
  let respond: (path: string, body?: any) => any = () => ({ status: 'checked_in', addedCount: 1, duplicateCount: 0, centerId: 'center' });
  const asyncStorage = { getItem: async (key: string) => storage.get(key) ?? null, setItem: async (key: string, value: string) => { storage.set(key, value); },
    removeItem: async (key: string) => { storage.delete(key); }, getAllKeys: async () => [...storage.keys()],
    multiGet: async (keys: string[]) => keys.map(key => [key, storage.get(key) ?? null]) };
  const outbox = load('src/services/outbox.ts', {
    '@react-native-async-storage/async-storage': { __esModule: true, default: asyncStorage },
    'expo-network': { getNetworkStateAsync: async () => ({ isConnected: online, isInternetReachable: online }) },
    'expo-crypto': { randomUUID: () => 'job-' + ++sequence }, 'expo-file-system/legacy': {}, 'react-native': { Platform: { OS: 'android' } },
    '@/services/firebase': { auth },
  });
  const service = load('src/services/attendance.ts', {
    'firebase/firestore': {}, '@/services/firebase': { auth, db: {} }, '@/services/outbox': outbox,
    '@/services/readTimeout': {}, '@/services/validation': { parseHouseholdQr, normalizeUserRole },
    '@react-native-async-storage/async-storage': { __esModule: true, default: asyncStorage },
    '@/services/backendOperation': { backendOperation: async (path: string, body?: any, method?: string) => {
      calls.push({ path, body, ...(method ? { method } : {}) });
      return respond(path, body);
    } },
  });
  const payload = { householdId: 'H-ABCDE', evacuationCenterId: 'center', evacuationCenter: 'Center', memberIds: ['member'] };
  return { ...outbox, ...service, storage, auth, calls, payload, online: (value: boolean) => { online = value; }, respond: (fn: typeof respond) => { respond = fn; } };
}

test('confirmed duplicates resolve locally without a retry or another server submission', async () => {
  const h = harness(); h.respond(() => ({ status: 'already_checked_in', addedCount: 0, duplicateCount: 1, centerId: 'center' }));
  const result = await h.queueAttendance(h.payload);
  assert.equal(result.queued, false); assert.equal(result.outcome.status, 'already_checked_in');
  const jobs = await h.listOutbox(); assert.equal(jobs.length, 1); assert.equal(jobs[0].resolved, 'already_checked_in'); assert.equal(jobs[0].failed, false);
  await h.flushOutbox(); assert.equal(h.calls.length, 1);
  await h.discardOutbox(jobs[0]); assert.equal((await h.listOutbox()).length, 0);
});
test('partial duplicates return only the server-confirmed additions and preserve the stable job ID', async () => {
  const h = harness(); h.respond(() => ({ status: 'checked_in', addedCount: 1, duplicateCount: 1, centerId: 'center' }));
  const result = await h.queueAttendance({ ...h.payload, memberIds: ['member', 'another'] });
  assert.equal(result.outcome.addedCount, 1); assert.equal(result.outcome.duplicateCount, 1);
  assert.equal(h.calls[0].path, 'evacuation-centers/center/attendance'); assert.equal(h.calls[0].body.id, result.id);
  assert.equal((await h.listOutbox()).length, 0);
});
test('offline attendance stays pending and synchronizes on connection restoration', async () => {
  const h = harness(); h.online(false);
  const result = await h.queueAttendance(h.payload);
  assert.equal(result.queued, true); assert.equal(result.outcome, undefined); assert.equal(h.calls.length, 0);
  assert.equal((await h.listOutbox()).length, 1);
  h.online(true); await h.flushOutbox(); assert.equal(h.calls.length, 1); assert.equal((await h.listOutbox()).length, 0);
});
test('real server failures stay retryable and never return a newly confirmed check-in', async () => {
  const h = harness(); h.respond(() => { throw Object.assign(new Error('Server unavailable'), { code: 'unavailable' }); });
  const result = await h.queueAttendance(h.payload);
  assert.equal(result.queued, true); assert.equal(result.outcome, undefined);
  let job = (await h.listOutbox())[0]; assert.equal(job.failed, false); assert.match(job.error, /saved on this device/);
  h.respond(() => { throw new Error('Center authorization rejected'); });
  await h.flushOutbox(); job = (await h.listOutbox())[0]; assert.equal(job.failed, true); assert.equal(job.resolved, undefined);
  h.respond(() => ({ status: 'checked_in', addedCount: 1, duplicateCount: 0, centerId: 'center' }));
  await h.retryOutbox(job); assert.equal((await h.listOutbox()).length, 0);
});
test('a permanent rejection during submission throws instead of displaying success', async () => {
  const h = harness(); h.respond(() => { throw new Error('Not authorized at this center'); });
  await assert.rejects(h.queueAttendance(h.payload), /Not authorized/);
  assert.equal((await h.listOutbox())[0].failed, true);
});
test('older duplicate failures are rechecked authoritatively while unrelated failures remain untouched', async () => {
  const h = harness();
  await h.saveOutboxJob({ id: 'old', kind: 'checkin', ownerId: 'official', payload: h.payload, createdAt: '2026-01-01', failed: true, error: 'Selected members are already checked in.' });
  await h.saveOutboxJob({ id: 'bad', kind: 'checkin', ownerId: 'official', payload: h.payload, createdAt: '2026-01-02', failed: true, error: 'Unauthorized' });
  h.respond(() => ({ status: 'already_checked_in', addedCount: 0, duplicateCount: 1, centerId: 'center' }));
  await h.flushOutbox(); assert.equal(h.calls.length, 1);
  assert.equal((await h.listOutbox()).find((job: any) => job.id === 'old').resolved, 'already_checked_in');
  assert.equal(h.calls[0].body.duplicateReviewOnly, true);
  assert.equal((await h.listOutbox()).find((job: any) => job.id === 'bad').failed, true);
});
test('legacy duplicate review remains read-only after transient failures and later retries', async () => {
  const h = harness();
  await h.saveOutboxJob({ id: 'old', kind: 'checkin', ownerId: 'official', payload: h.payload, createdAt: '2026-01-01', failed: true, error: 'Selected members are already checked in.' });
  h.respond(() => { throw Object.assign(new Error('offline'), { code: 'unavailable' }); });
  await h.flushOutbox(); assert.equal((await h.listOutbox())[0].duplicateReviewOnly, true);
  h.respond(() => ({ status: 'already_processed', addedCount: 0, duplicateCount: 0, centerId: 'center' }));
  await h.flushOutbox(); assert.equal(h.calls[1].body.duplicateReviewOnly, true);
  assert.equal((await h.listOutbox())[0].resolved, 'already_processed');
});
test('lost acknowledgments retain the original ID and return already processed on retry', async () => {
  const h = harness(); let first = true;
  h.respond(() => { if (first) { first = false; throw Object.assign(new Error('Lost response'), { code: 'unavailable' }); }
    return { status: 'already_processed', addedCount: 0, duplicateCount: 1, centerId: 'center' }; });
  await h.queueAttendance(h.payload); await h.flushOutbox();
  assert.equal(h.calls[0].body.id, h.calls[1].body.id); assert.equal((await h.listOutbox())[0].resolved, 'already_processed');
});
test('account switching cannot submit, acknowledge or expose another account saved job', async () => {
  const h = harness(); let release: (value: any) => void = () => {};
  h.respond(() => new Promise(resolve => { release = resolve; }));
  const submission = h.queueAttendance(h.payload); await tick(); h.auth.currentUser = { uid: 'different' };
  release({ status: 'checked_in', addedCount: 1, duplicateCount: 0, centerId: 'center' });
  await assert.rejects(submission, /account that saved/); assert.equal((await h.listOutbox()).length, 0);
  assert.equal((await h.listOutbox('official')).length, 1);
});
test('QR lookup uses center authorization and only falls back to this account cache on connection errors', async () => {
  const h = harness(); h.respond(() => ({ id: 'H-ABCDE', name: 'Household', barangayId: 'wawa', members: [{ id: 'original', name: 'Maria' }] }));
  const found = await h.getAttendanceHousehold('HH-00001', 'center'); assert.equal(found.members[0].id, 'original');
  assert.deepEqual(h.calls[0], { path: 'evacuation-centers/center/household', body: { reference: 'HH-00001' } });
  h.respond(() => { throw Object.assign(new Error('Offline'), { code: 'unavailable' }); });
  assert.equal((await h.getAttendanceHousehold('HH-00001', 'center')).id, 'H-ABCDE');
  h.auth.currentUser = { uid: 'different' }; await assert.rejects(h.getAttendanceHousehold('HH-00001', 'center'), /not available offline/);
  h.auth.currentUser = { uid: 'official' }; h.respond(() => { throw Object.assign(new Error('Not authorized'), { status: 403 }); });
  await assert.rejects(h.getAttendanceHousehold('HH-00001', 'center'), /Not authorized/);
});
test('duplicate notices render Already checked in and Dismiss, while real failures retain Retry', () => {
  let expanded = false;
  const jsx = (type: any, props: any) => ({ type, props });
  const component = load('src/components/common/SyncStatus.tsx', {
    '@expo/vector-icons': { Ionicons: 'Icon' }, react: { useEffect() {}, useState: () => [expanded, (value: boolean) => { expanded = value; }] },
    'react/jsx-runtime': { jsx, jsxs: jsx }, 'react-native': { Alert: {}, AppState: {}, Pressable: 'Pressable', View: 'View', StyleSheet: { create: (value: any) => value } },
    'expo-network': {}, '@/components/common/LocalizedText': { LocalizedText: 'Text' }, '@/contexts/AuthContext': {},
    '@/contexts/LanguageContext': { useLanguage: () => ({ t: (value: string) => value }) }, '@/services/outbox': {},
    '@/theme': { colors: { primary: 'blue', danger: 'red', background: {}, text: {} }, fontFamily: {}, radius: {} },
  }, '\nexport { QueuedItem };');
  const texts = (node: any): string[] => typeof node === 'string' ? [node] : Array.isArray(node) ? node.flatMap(texts) : node?.props ? texts(node.props.children) : [];
  const job = { kind: 'checkin', payload: {}, resolved: 'already_checked_in' };
  let tree = component.QueuedItem({ job }); assert.ok(texts(tree).includes('Already checked in'));
  expanded = true; tree = component.QueuedItem({ job }); assert.ok(texts(tree).includes('Dismiss')); assert.ok(!texts(tree).includes('Retry'));
  tree = component.QueuedItem({ job: { ...job, resolved: undefined, failed: true } }); assert.ok(texts(tree).includes('Retry'));
});

test('household checkout previews both centers and sends only the server confirmation to the transaction endpoint', async () => {
  const h = harness();
  const preview = { householdId: 'home', confirmation: 'b'.repeat(64), members: [
    { memberId: 'a', name: 'Ana', centerId: 'center', centerName: 'Center A' },
    { memberId: 'b', name: 'Luis', centerId: 'other', centerName: 'Center B' },
  ] };
  const path = 'evacuation-centers/center/attendance/households/home/checkout';
  h.respond(() => preview);
  assert.deepEqual(await h.previewHouseholdCheckout('center', 'home'), preview);
  assert.deepEqual(h.calls, [{ path, body: undefined, method: 'GET' }]);
  h.respond(() => ({ status: 'already_processed', checkedOutCount: 2 }));
  assert.equal((await h.checkoutHousehold('center', 'home', preview.confirmation)).status, 'already_processed');
  assert.deepEqual(h.calls[1], { path, body: { confirmation: preview.confirmation } });
  h.respond(() => ({ ...preview, householdId: 'different-home' }));
  await assert.rejects(h.previewHouseholdCheckout('center', 'home'), /could not confirm/);
  h.respond(() => ({}));
  await assert.rejects(h.checkoutHousehold('center', 'home', preview.confirmation), /did not confirm/);
});

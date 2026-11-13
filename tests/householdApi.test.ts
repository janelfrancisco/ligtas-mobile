import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { householdQr, parseHouseholdQr, normalizePhone } from '../src/services/validation';

function fixture(imports: Record<string, unknown> = {}) {
  const requests: { url: string; method: string; body: any; authorization: string }[] = [];
  const auth: any = { currentUser: { uid: 'resident', getIdToken: async () => 'test-token' } };
  const exports: any = {};
  const code = ts.transpileModule(readFileSync(new URL('../src/services/households.ts', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, { exports, __DEV__: false, AbortController, setTimeout, clearTimeout,
    process: { env: { EXPO_PUBLIC_API_URL: ' https://backend.example.test/// ' } },
    require: (name: string) => name in imports ? imports[name] : name === '@/services/firebase' ? { auth, db: {} }
      : name === '@/services/validation' ? { parseHouseholdQr, normalizePhone } : {},
    fetch: async (url: string, options: any) => {
      requests.push({ url, method: options.method, body: JSON.parse(options.body), authorization: options.headers.Authorization });
      return { ok: true, json: async () => ({ data: { id: 'H-ABCDE', saved: true, status: 'Pending' } }) };
    },
  });
  return { service: exports, auth, requests };
}

test('household QR and public ID lookups use the authenticated preview contract', async () => {
  const { service, requests } = fixture();
  await service.previewHouseholdMembership(householdQr('H-ABCDE'));
  await service.previewHouseholdMembership('hh-00003');
  assert.deepEqual(requests, ['H-ABCDE', 'HH-00003'].map(reference => ({
    url: 'https://backend.example.test/households/preview', method: 'POST', body: { reference }, authorization: 'Bearer test-token',
  })));
});

test('a delayed household lookup cannot return or cache another account’s household after switching users', async () => {
  const cached = new Map<string, string>();
  const { service, auth } = fixture({
    '@react-native-async-storage/async-storage': {
      setItem: async (key: string, value: string) => cached.set(key, value), getItem: async (key: string) => cached.get(key) ?? null,
    },
    '@/services/readTimeout': { readWithTimeout: (promise: unknown) => promise },
    'firebase/firestore': { doc: () => ({}), getDoc: async () => {
      auth.currentUser = { uid: 'other-resident' };
      return { exists: () => true, data: () => ({ name: 'Original account private household', members: [] }) };
    } },
    '@/services/reportPresentation': { reportBarangayLabel: (value: string) => value },
  });
  await assert.rejects(service.getHousehold('HH-00003'), /Please sign in again/);
  assert.equal([...cached.keys()].some(key => key.includes(':other-resident:')), false);
});

test('head request listeners read only Pending requests while resident decision history remains available', () => {
  const records = [
    { id: 'approved', householdId: 'H-ABCDE', userId: 'resident', status: 'Approved' },
    { id: 'pending', householdId: 'H-ABCDE', userId: 'resident', status: 'Pending' },
    { id: 'rejected', householdId: 'H-ABCDE', userId: 'other', status: 'Rejected' },
  ];
  const { service } = fixture({ 'firebase/firestore': {
    collection: () => records,
    where: (field: string, _op: string, value: string) => (record: any) => record[field] === value,
    query: (rows: any[], ...filters: ((record: any) => boolean)[]) => rows.filter(row => filters.every(filter => filter(row))),
    onSnapshot: (rows: any[], callback: (snapshot: any) => void) => {
      callback({ docs: rows.map(row => ({ id: row.id, data: () => row })) }); return () => {};
    },
  } });
  let headRows = '', residentRows = '';
  service.watchHouseholdRequests('H-ABCDE', (rows: any[]) => { headRows = rows.map(row => row.id).join(','); }, () => {});
  service.watchHouseholdRequests(null, (rows: any[]) => { residentRows = rows.map(row => row.id).join(','); }, () => {});
  assert.equal(headRows, 'pending');
  assert.equal(residentRows, 'approved,pending');
});

test('existing member join sends its original ID and head approval sends explicit identity confirmation', async () => {
  const { service, requests } = fixture();
  await service.requestHouseholdMembership('H-ABCDE', { memberId: 'original-maria' });
  await service.decideHouseholdRequest({ id: 'H-ABCDE_resident', revision: 7 }, true, true);
  assert.deepEqual(requests[0], { url: 'https://backend.example.test/households/join', method: 'POST',
    body: { reference: 'H-ABCDE', memberId: 'original-maria' }, authorization: 'Bearer test-token' });
  assert.deepEqual(requests[1], { url: 'https://backend.example.test/households/requests/H-ABCDE_resident/decision',
    method: 'POST', body: { approve: true, identityConfirmed: true, expectedRevision: 7 }, authorization: 'Bearer test-token' });
});

test('manual removal sends PATCH details with the original member and household snapshots', async () => {
  const { service, requests } = fixture();
  const household = { id: 'H-ABCDE', name: 'Home', street: 'Street', contact: '9123456789', members: [
    { id: 'head', name: 'Head', relationship: 'Head', userId: 'resident' },
    { id: 'original-maria', name: 'Maria', relationship: 'Wife' },
  ] };
  await service.saveHouseholdWithMembers(household, { ...household, members: [household.members[0]] });
  assert.equal(requests[0].url, 'https://backend.example.test/households/H-ABCDE/details');
  assert.equal(requests[0].method, 'PATCH');
  assert.deepEqual(requests[0].body.expectedMembers, household.members);
  assert.deepEqual(requests[0].body.expectedDetails, { name: 'Home', street: 'Street', contact: '9123456789' });
  assert.equal(requests[0].body.members[0].id, 'head');
});

test('an account switch during token acquisition prevents a household member write', async () => {
  const { service, requests, auth } = fixture();
  auth.currentUser.getIdToken = async () => { auth.currentUser = { uid: 'other-resident' }; return 'old-token'; };
  await assert.rejects(service.saveHouseholdWithMembers({ id: 'H-ABCDE', members: [] }, {
    name: 'Home', street: 'Street', contact: '9123456789', members: [{ id: 'manual', name: 'Maria', relationship: 'Wife' }],
  }), /Please sign in again/);
  assert.equal(requests.length, 0);
});

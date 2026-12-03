import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

import { normalizeUserRole } from '../src/services/validation';

const source = ts.transpileModule(readFileSync(new URL('../src/services/officialAlerts.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function fixture(role = 'LGU_ADMIN', baseUrl = ' https://backend.example.test/// ') {
  const requests: { url: string; options: any }[] = [];
  const auth: any = { currentUser: { uid: 'admin', getIdToken: async () => 'fixture-id-token' } };
  const response: any = { ok: true, json: async () => ({ data: { id: 'original-alert-id' } }) };
  let beforeFetch: (() => void) | undefined;
  let afterFetch: (() => void) | undefined;
  let failure: Error | undefined;
  const exports: any = {};
  vm.runInNewContext(source, {
    exports, __DEV__: false, Error, TypeError, AbortController, setTimeout, clearTimeout,
    process: { env: { EXPO_PUBLIC_API_URL: baseUrl } },
    require: (name: string) => name === '@/services/firebase' ? { auth, db: {} }
      : name === '@/services/validation' ? { normalizeUserRole }
        : name === 'firebase/firestore' ? {
          doc: (_db: unknown, collection: string, uid: string) => ({ collection, uid }),
          getDoc: async () => { beforeFetch?.(); return { exists: () => true, data: () => ({ role, name: 'LGU fixture' }) }; },
          addDoc: () => { throw new Error('Direct alert creation is forbidden'); },
          updateDoc: () => { throw new Error('Direct alert publication is forbidden'); },
        } : {},
    fetch: async (url: string, options: any) => {
      requests.push({ url, options });
      if (failure) throw failure;
      afterFetch?.();
      return response;
    },
  });
  return { service: exports, auth, response, requests,
    onProfileRead: (callback: () => void) => { beforeFetch = callback; },
    onResponse: (callback: () => void) => { afterFetch = callback; },
    fail: (error: Error) => { failure = error; },
  };
}

const input = { category: 'Flood Warning', priority: 'High', title: ' Advisory ', message: ' Prepare supplies. ',
  barangayIds: ['barangay_dalig', 'barangay_dalig', 'unknown'] };

test('LGU draft and immediate publication use the authenticated backend contract and server-owned fields', async () => {
  for (const publish of [false, true]) {
    const { service, requests } = fixture();
    assert.equal(await service.createOfficialAlert(input, publish), 'original-alert-id');
    assert.equal(requests.length, 1);
    const request = requests[0];
    assert.equal(request.url, 'https://backend.example.test/alerts');
    assert.equal(request.options.method, 'POST');
    assert.equal(request.options.headers.Authorization, 'Bearer fixture-id-token');
    assert.deepEqual(JSON.parse(request.options.body), { category: 'Flood Warning', priority: 'High',
      title: 'Advisory', message: 'Prepare supplies.', barangayIds: ['barangay_dalig'], publish });
  }
});

test('publication PATCH targets the existing ID without replacing stored validity or history', async () => {
  const { service, requests } = fixture();
  await service.publishOfficialAlert('legacy-alert-id');
  assert.equal(requests[0].url, 'https://backend.example.test/alerts/legacy-alert-id/publish');
  assert.equal(requests[0].options.method, 'PATCH');
  assert.equal(requests[0].options.body, undefined);
  assert.equal(requests[0].options.headers.Authorization, 'Bearer fixture-id-token');
});

test('residents, Barangay Officials and signed-out callers cannot issue alert writes', async () => {
  for (const role of ['RESIDENT', 'BARANGAY_OFFICIAL']) {
    const { service, requests } = fixture(role);
    await assert.rejects(service.createOfficialAlert(input, true), /Only LGU/);
    await assert.rejects(service.publishOfficialAlert('existing'), /Only LGU/);
    assert.equal(requests.length, 0);
  }
  const { service, auth, requests } = fixture();
  auth.currentUser = null;
  await assert.rejects(service.createOfficialAlert(input, true), /log in/);
  assert.equal(requests.length, 0);
});

test('server authorization and expired-draft errors are preserved without retries or direct-write fallbacks', async () => {
  for (const message of ['Only municipality administrators can publish alerts.', 'Choose a validity option with a future expiration before publishing.']) {
    const { service, response, requests } = fixture();
    response.ok = false;
    response.json = async () => ({ error: message });
    await assert.rejects(service.publishOfficialAlert('existing'), (error: Error) => error.message === message);
    assert.equal(requests.length, 1);
  }
});

test('account changes before sending or after a response cannot publish another account result into the UI', async () => {
  const before = fixture();
  before.onProfileRead(() => { before.auth.currentUser = { uid: 'other' }; });
  await assert.rejects(before.service.createOfficialAlert(input, true), /sign in again/);
  assert.equal(before.requests.length, 0);
  const after = fixture();
  after.onResponse(() => { after.auth.currentUser = { uid: 'other' }; });
  await assert.rejects(after.service.createOfficialAlert(input, true), /sign in again/);
});

test('invalid responses and network failures produce errors rather than false creation success', async () => {
  const malformed = fixture();
  malformed.response.json = async () => ({ data: {} });
  await assert.rejects(malformed.service.createOfficialAlert(input, true), /Unable to save/);
  const offline = fixture();
  offline.fail(new TypeError('Network unavailable'));
  await assert.rejects(offline.service.createOfficialAlert(input, true), /Check your connection/);
});

test('release builds reject an insecure backend URL before sending a token', async () => {
  const { service, requests } = fixture('LGU_ADMIN', 'http://backend.example.test');
  await assert.rejects(service.createOfficialAlert(input, true), /temporarily unavailable/);
  assert.equal(requests.length, 0);
});

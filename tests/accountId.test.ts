import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAccountIdAssigner, isReadableAccountId } from '../src/services/accountId';

test('account IDs are validated as readable ACC values', () => {
  assert.equal(isReadableAccountId('ACC-00001'), true);
  assert.equal(isReadableAccountId('ACC-100000'), true);
  assert.equal(isReadableAccountId('USR0001'), false);
  assert.equal(isReadableAccountId('ACC-0001'), false);
});

test('account ID assignment uses the Firebase token and shares concurrent requests', async () => {
  const requests: { url: string; init?: RequestInit }[] = [];
  let resolveResponse: ((value: Response) => void) | undefined;
  const fetcher = (input: RequestInfo | URL, init?: RequestInit) => {
    requests.push({ url: String(input), init });
    return new Promise<Response>(resolve => { resolveResponse = resolve; });
  };
  const ensure = createAccountIdAssigner('https://api.example.test/', fetcher);
  const user = { uid: 'resident-uid', getIdToken: async () => 'verified-token' };
  const first = ensure(user);
  const second = ensure(user);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, 'https://api.example.test/users/account-id');
  assert.equal((requests[0].init?.headers as Record<string, string>).Authorization, 'Bearer verified-token');
  resolveResponse?.({ ok: true, json: async () => ({ data: { accountId: 'ACC-00023' } }) } as Response);
  assert.deepEqual(await Promise.all([first, second]), ['ACC-00023', 'ACC-00023']);
});

test('missing API configuration and failed responses do not interrupt account use', async () => {
  const user = { uid: 'resident-uid', getIdToken: async () => 'verified-token' };
  const unavailable = createAccountIdAssigner(undefined, async () => { throw new Error('should not be called'); });
  assert.equal(await unavailable(user), null);
  const serverError = createAccountIdAssigner('https://api.example.test', async () => ({ ok: false } as Response));
  assert.equal(await serverError(user), null);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createAccountActivityReporter, isForegroundTransition } from '../src/services/accountActivity';

test('activity reporter uses the Firebase token and sends no caller-controlled identity or timestamp', async () => {
  const requests: { url: string; init?: RequestInit }[] = [];
  const fetcher = async (input: RequestInfo | URL, init?: RequestInit) => {
    requests.push({ url: String(input), init });
    return { ok: true } as Response;
  };
  const reporter = createAccountActivityReporter('https://api.example.test/', fetcher, () => 100_000, 15_000);
  const user = { uid: 'resident-uid', getIdToken: async () => 'verified-firebase-token' };

  assert.equal(await reporter.recordActivity(user), true);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, 'https://api.example.test/users/activity');
  assert.equal(requests[0].init?.method, 'POST');
  assert.equal((requests[0].init?.headers as Record<string, string>).Authorization, 'Bearer verified-firebase-token');
  assert.equal(requests[0].init?.body, undefined);
  assert.equal(await reporter.recordActivity(user), false);
  assert.equal(requests.length, 1);
});

test('interactive login uses its distinct endpoint and suppresses the immediate restore activity request', async () => {
  const requests: { url: string; init?: RequestInit }[] = [];
  const fetcher = async (input: RequestInfo | URL, init?: RequestInit) => {
    requests.push({ url: String(input), init });
    await Promise.resolve();
    return { ok: true } as Response;
  };
  const reporter = createAccountActivityReporter('https://api.example.test', fetcher, () => 100_000, 15_000);
  const user = { uid: 'resident-uid', getIdToken: async () => 'verified-token' };

  const login = reporter.recordLogin(user);
  const restoreActivity = reporter.recordActivity(user);
  assert.equal(await login, true);
  assert.equal(await restoreActivity, false);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, 'https://api.example.test/users/login');
  assert.equal(requests[0].init?.body, undefined);
});

test('activity updates are throttled for fifteen minutes and retry after a network failure', async () => {
  let now = 100_000;
  let shouldFail = false;
  let requests = 0;
  const fetcher = async () => {
    requests++;
    if (shouldFail) throw new Error('offline');
    return { ok: true } as Response;
  };
  const reporter = createAccountActivityReporter('https://api.example.test', fetcher, () => now, 15_000);
  const user = { uid: 'official-uid', getIdToken: async () => 'verified-token' };

  assert.equal(await reporter.recordActivity(user), true);
  now += 14_999;
  assert.equal(await reporter.recordActivity(user), false);
  now += 1;
  assert.equal(await reporter.recordActivity(user), true);
  assert.equal(requests, 2);

  shouldFail = true;
  now += 15_000;
  assert.equal(await reporter.recordActivity(user), false);
  shouldFail = false;
  assert.equal(await reporter.recordActivity(user), true);
});

test('activity can retry after a failed interactive login report', async () => {
  const requests: string[] = [];
  let loginFails = true;
  const fetcher = async (input: RequestInfo | URL) => {
    const url = String(input);
    requests.push(url);
    return { ok: !url.endsWith('/login') || !loginFails } as Response;
  };
  const reporter = createAccountActivityReporter('https://api.example.test', fetcher);
  const user = { uid: 'resident-uid', getIdToken: async () => 'token' };

  assert.equal(await reporter.recordLogin(user), false);
  loginFails = false;
  assert.equal(await reporter.recordActivity(user), true);
  assert.deepEqual(requests, [
    'https://api.example.test/users/login',
    'https://api.example.test/users/activity',
  ]);
});

test('activity tracking safely does nothing when the backend URL or Firebase user is unavailable', async () => {
  let requests = 0;
  const fetcher = async () => { requests++; return { ok: true } as Response; };
  const noUrl = createAccountActivityReporter('', fetcher);
  const invalidUrl = createAccountActivityReporter('javascript:alert(1)', fetcher);
  const withUrl = createAccountActivityReporter('https://api.example.test', fetcher);

  assert.equal(await noUrl.recordActivity({ uid: 'uid', getIdToken: async () => 'token' }), false);
  assert.equal(await invalidUrl.recordActivity({ uid: 'uid', getIdToken: async () => 'token' }), false);
  assert.equal(await withUrl.recordActivity(null), false);
  assert.equal(requests, 0);
});

test('only returning from background or inactive to active is a foreground activity event', () => {
  assert.equal(isForegroundTransition('background', 'active'), true);
  assert.equal(isForegroundTransition('inactive', 'active'), true);
  assert.equal(isForegroundTransition('active', 'active'), false);
  assert.equal(isForegroundTransition('active', 'background'), false);
});

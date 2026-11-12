import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import * as validation from '../src/services/validation';

const service = ts.transpileModule(readFileSync(new URL('../src/services/api.ts', import.meta.url), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

function fixture() {
  type FirebaseAccount = { uid: string; email: string; emailVerified: boolean; getIdToken(): Promise<string> };
  const auth = { currentUser: null as FirebaseAccount | null };
  const profile = { role: 'RESIDENT', phoneNumber: '+63 912-345-6789', accountId: 'ACC-00001' };
  const firebaseUser = { uid: 'legacy-uid', email: 'legacy@example.test', emailVerified: false, getIdToken: async () => 'emulator-id-token' };
  let authChange: ((user: FirebaseAccount | null) => void) | undefined;
  let profileChange: ((snapshot: unknown) => void) | undefined;
  let requestStatus = 200;
  let storageFailure = false;
  let rememberedUid: string | undefined = 'legacy-uid';
  let profileFailure = false;
  let signInError: string | null = null;
  let resetError: string | null = null;
  let signOuts = 0;
  const emailAttempts: string[] = [];
  const resetRequests: unknown[][] = [];
  const cacheWrites: unknown[] = [];
  class RequestError extends Error { constructor(readonly status: number) { super('Phone sign-in failed'); } }
  const snapshot = () => ({ exists: () => true, data: () => profile, metadata: { fromCache: false } });
  const exports: Record<string, (...args: any[]) => any> = {};
  const setUser = (user: FirebaseAccount | null) => {
    auth.currentUser = user;
    authChange?.(user);
  };
  vm.runInNewContext(service, {
    exports, Error, setTimeout, clearTimeout,
    require: (id: string) => {
      if (id === 'firebase/auth') return {
        onAuthStateChanged: (_auth: unknown, next: typeof authChange) => { authChange = next; return () => {}; },
        signInWithEmailAndPassword: async (_auth: unknown, email: string) => { emailAttempts.push(email); if (signInError) throw Object.assign(new Error(`Firebase: Error (${signInError}).`), { code: signInError }); setUser(firebaseUser); return { user: firebaseUser }; },
        signInWithCustomToken: async () => { if (signInError) throw Object.assign(new Error(`Firebase: Error (${signInError}).`), { code: signInError }); setUser(firebaseUser); return { user: firebaseUser }; },
        signOut: async () => { signOuts++; setUser(null); },
      };
      if (id === 'firebase/firestore') return {
        doc: (_db: unknown, _collection: string, uid: string) => uid,
        getDoc: async () => { if (profileFailure) throw new Error('Profile temporarily unavailable'); return snapshot(); },
        onSnapshot: (_doc: unknown, _options: unknown, next: typeof profileChange) => { profileChange = next; return () => {}; },
      };
      if (id.endsWith('/firebase')) return { auth, db: {}, rememberSession: async () => {} };
      if (id.endsWith('/validation')) return validation;
      if (id.endsWith('/loginSession')) return {
        loginSession: {
          readProfile: async () => null,
          readPreference: async () => ({
            enabled: Boolean(rememberedUid),
            login: rememberedUid ? { uid: rememberedUid, role: 'resident', identifier: '09123456789' } : null,
          }),
          updateProfile: async (...args: unknown[]) => { cacheWrites.push(args); },
          remember: async () => { if (storageFailure) throw new Error('Storage unavailable'); },
        },
      };
      if (id.endsWith('/residentAuthRequest')) return {
        ResidentAuthRequestError: RequestError,
        residentAuthRequest: async () => { if (requestStatus !== 200) throw new RequestError(requestStatus); return { token: 'emulator-custom-token' }; },
      };
      if (id.endsWith('/backendOperation')) return {
        backendOperation: async (...args: unknown[]) => {
          if (args[0] === 'auth/forgot-password') {
            resetRequests.push([args[0], { ...(args[1] as Record<string, unknown>) }, args[2], args[3]]);
            if (resetError) throw Object.assign(new Error('Password reset failed.'), { code: resetError });
          }
          return { accepted: true, token: 'emulator-custom-token' };
        },
      };
      if (id.endsWith('/readTimeout')) return { readWithTimeout: (value: unknown) => value };
      if (id.endsWith('/accountId')) return { isReadableAccountId: (value: unknown) => value === profile.accountId, ensureAccountId: async () => {} };
      return {};
    },
  });
  return {
    service: exports, auth, firebaseUser, cacheWrites, setUser, publishProfile: () => profileChange?.(snapshot()),
    storageUnavailable: () => { storageFailure = true; },
    profileUnavailable: () => { profileFailure = true; },
    respond: (status: number) => { requestStatus = status; },
    rememberUid: (uid?: string) => { rememberedUid = uid; },
    emailAttempts,
    resetRequests,
    failSignIn: (code: string) => { signInError = code; },
    failReset: (code: string) => { resetError = code; },
    get signOuts() { return signOuts; },
  };
}

test('an existing unverified email account can sign in and keep its UID if local storage fails', async () => {
  const harness = fixture();
  harness.storageUnavailable();
  const result = await harness.service.loginResident('legacy@example.test', 'test-password', true);
  assert.equal(result.user.id, 'legacy-uid');
  assert.equal(result.user.phone, '+63 912-345-6789');
  assert.equal(harness.service.requiresEmailVerification(result.user), false);
  assert.equal(harness.service.requiresEmailVerification({ ...result.user, emailVerificationRequired: true }), true);
  assert.equal(harness.signOuts, 0);
});

test('empty resident and official passwords never call Firebase or restore a saved password', async () => {
  const harness = fixture();
  for (const identifier of ['legacy@example.test', '09123456789']) {
    await assert.rejects(harness.service.loginResident(identifier, '', true), /Please enter your password\./);
  }
  await assert.rejects(harness.service.loginOfficial('official@example.test', '', true), /Please enter your password\./);
  assert.equal(harness.auth.currentUser, null);
  assert.deepEqual(harness.emailAttempts, []);
  assert.deepEqual(harness.cacheWrites, []);
});

test('Firebase missing-password and unknown authentication errors use readable messages', async () => {
  const harness = fixture();
  harness.failSignIn('auth/missing-password');
  await assert.rejects(harness.service.loginResident('legacy@example.test', 'typed-password'), /^Error: Please enter your password\.$/);
  harness.failSignIn('auth/internal-error');
  await assert.rejects(harness.service.loginOfficial('official@example.test', 'typed-password'), /^Error: Unable to complete this request\. Please try again\.$/);
});

test('reset email format is validated before the backend request, with safe confirmation for missing accounts', async () => {
  const harness = fixture();
  for (const email of ['', 'user@', 'user@example', 'user@example.c', 'user@example..com', 'user @example.com', 'user@example.com ']) {
    await assert.rejects(harness.service.sendResetLink(email), /Enter a valid email address\./);
  }
  assert.deepEqual(harness.resetRequests, []);
  await harness.service.sendResetLink('user+alerts@outlook.com');
  assert.deepEqual(harness.resetRequests, [['auth/forgot-password', { email: 'user+alerts@outlook.com' }, 'POST', false]]);
  harness.failReset('auth/user-not-found');
  await assert.doesNotReject(harness.service.sendResetLink('unknown@example.org'));
  assert.deepEqual(harness.resetRequests, [
    ['auth/forgot-password', { email: 'user+alerts@outlook.com' }, 'POST', false],
    ['auth/forgot-password', { email: 'unknown@example.org' }, 'POST', false],
  ]);
});

test('a profile fetch error keeps the verified Firebase session for retry', async () => {
  const harness = fixture();
  harness.profileUnavailable();
  await assert.rejects(harness.service.loginResident('legacy@example.test', 'test-password', true), /temporarily unavailable/);
  assert.equal(harness.auth.currentUser?.uid, 'legacy-uid');
  assert.equal(harness.signOuts, 0);
});

test('the shared login service resolves email and mobile passwords to the same Firebase UID', async () => {
  const email = fixture();
  const phone = fixture();
  const emailResult = await email.service.loginResident('legacy@example.test', 'test-password', true);
  const phoneResult = await phone.service.loginResident('+63 912 345 6789', 'test-password', true);
  assert.equal(emailResult.user.id, phoneResult.user.id);
  assert.deepEqual(phone.emailAttempts, []);
});

test('legacy phone aliases are used during an API outage and never on a 401', async () => {
  const outage = fixture();
  outage.respond(503);
  assert.equal((await outage.service.loginResident('09123456789', 'test-password', true)).user.id, 'legacy-uid');
  assert.deepEqual(outage.emailAttempts, ['9123456789@ligtas.local']);
  const denial = fixture();
  denial.respond(401);
  await assert.rejects(denial.service.loginResident('09123456789', 'test-password', true), /Invalid mobile number or password. Try your registered email or contact LigTAS support/);
  assert.equal(denial.emailAttempts.length, 0);
  const wrongAccount = fixture();
  wrongAccount.respond(503);
  wrongAccount.rememberUid('another-uid');
  await assert.rejects(wrongAccount.service.loginResident('09123456789', 'test-password', true), /Phone sign-in failed/);
  assert.equal(wrongAccount.auth.currentUser, null);
});

test('a remembered Build 13 Firebase account repopulates the Build 15 profile cache', async () => {
  const harness = fixture();
  const restored: any[] = [];
  const stop = harness.service.watchCurrentAuthUser((response: any) => restored.push(response));
  try {
    harness.setUser(harness.firebaseUser);
    harness.publishProfile();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(restored.at(-1).user.id, 'legacy-uid');
    assert.equal(restored.at(-1).token, 'emulator-id-token');
    assert.equal((harness.cacheWrites[0] as any[])[1].identifier, 'legacy@example.test');
    harness.setUser(null);
    assert.equal(restored.at(-1), null);
  } finally { stop(); }
});

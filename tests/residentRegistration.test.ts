import { test } from 'node:test';
import assert from 'node:assert/strict';
import { completeResidentRegistration, validateResidentRegistration } from '../src/services/residentRegistration';
const input = { name: ' Test Resident ', email: ' Person@Example.org ', phone: '09123456789', password: 'LongPassword!', barangayId: 'wawa' };
function fixture() {
  const calls: string[] = [];
  const operations = {
    create: async (normalized: ReturnType<typeof validateResidentRegistration>) => { calls.push('create'); assert.equal(normalized.email, 'person@example.org'); return { uid: 'new-user' }; },
    saveProfile: async () => { calls.push('save'); },
    removeNewAccount: async () => { calls.push('remove'); },
    sendVerification: async () => { calls.push('send'); },
    response: async () => ({ user: { id: 'new-user' }, token: 'test-token' }),
    errorMessage: () => 'Cannot connect. Check your internet connection.',
  };
  return { operations, calls };
}
test('registration validates and normalizes required fields before account creation', async () => {
  const { operations, calls } = fixture();
  for (const invalid of [{ email: '' }, { email: '9123456789@ligtas.local' }, { barangayId: '' }, { phone: '123' }, { password: 'short' }]) {
    await assert.rejects(() => completeResidentRegistration({ ...input, ...invalid }, operations));
  }
  assert.deepEqual(calls, []);
  assert.equal(validateResidentRegistration(input).phone, '9123456789');
});
test('successful registration sends verification only after the profile is saved', async () => {
  const { operations, calls } = fixture();
  const result = await completeResidentRegistration(input, operations);
  assert.deepEqual(calls, ['create', 'save', 'send']);
  assert.equal(result.verificationSent, true); assert.equal(result.user.id, 'new-user');
});
test('failed email delivery keeps the completed account and reports a retryable error', async () => {
  const { operations, calls } = fixture();
  operations.sendVerification = async () => { calls.push('send'); throw new Error('offline'); };
  const result = await completeResidentRegistration(input, operations);
  assert.equal(result.verificationSent, false); assert.match(result.verificationError!, /Cannot connect/);
  assert.equal(result.user.id, 'new-user'); assert.ok(!calls.includes('remove'));
});
test('failed profile setup removes only the newly created auth account without sending mail', async () => {
  const { operations, calls } = fixture();
  operations.saveProfile = async () => { calls.push('save'); throw new Error('permission-denied'); };
  await assert.rejects(() => completeResidentRegistration(input, operations), /permission-denied/);
  assert.deepEqual(calls, ['create', 'save', 'remove']);
});
test('account creation failure never attempts to remove an existing account or send mail', async () => {
  const { operations, calls } = fixture();
  operations.create = async () => { calls.push('create'); throw new Error('email-already-in-use'); };
  await assert.rejects(() => completeResidentRegistration(input, operations), /email-already-in-use/);
  assert.deepEqual(calls, ['create']);
});

test('failed cleanup surfaces incomplete setup instead of inviting duplicate registration', async () => {
  const { operations, calls } = fixture();
  operations.saveProfile = async () => { throw new Error('offline'); };
  operations.removeNewAccount = async () => { calls.push('remove'); throw new Error('offline'); };
  await assert.rejects(() => completeResidentRegistration(input, operations), /Contact support/);
  assert.deepEqual(calls, ['create', 'remove']);
});

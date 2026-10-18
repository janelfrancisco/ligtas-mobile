import { test } from 'node:test';
import assert from 'node:assert/strict';
import { phoneE164, validateSmsCode, validatePhoneResident, finishPhoneResident, phoneAuthError } from '../src/services/phoneRegistration';
const phone = '+639123456789';
const input = { name: ' Resident ', phone: '09123456789', barangayId: 'wawa' };
function fixture(role: string | null) {
  const calls: string[] = [];
  return { calls, operations: { load: async () => role ? { role } : null, create: async () => { calls.push('create'); }, response: async () => ({ uid: 'resident' }) } };
}
test('phone signup normalizes Philippine numbers and does not require email or a password', () => {
  for (const number of ['09123456789', '9123456789', '+63 912 345 6789']) assert.equal(phoneE164(number), phone);
  assert.equal(validatePhoneResident(input).name, 'Resident');
  assert.throws(() => phoneE164('123')); assert.throws(() => validatePhoneResident({ ...input, barangayId: '' }));
  assert.throws(() => validateSmsCode('123')); assert.throws(() => validateSmsCode('abcdef'));
  assert.equal(validateSmsCode(' 123456 '), '123456');
});
test('a verified phone creates a resident profile, while repeat sign-in preserves the existing profile', async () => {
  const newUser = fixture(null);
  await finishPhoneResident({ phoneNumber: phone }, input.phone, input, newUser.operations);
  assert.deepEqual(newUser.calls, ['create']);
  const existing = fixture('RESIDENT');
  await finishPhoneResident({ phoneNumber: phone }, input.phone, input, existing.operations);
  assert.deepEqual(existing.calls, []);
});
test('unverified and mismatched phone claims cannot create a profile', async () => {
  const { operations, calls } = fixture(null);
  await assert.rejects(() => finishPhoneResident({ phoneNumber: null }, phone, input, operations), /does not match/);
  await assert.rejects(() => finishPhoneResident({ phoneNumber: '+639987654321' }, phone, input, operations), /does not match/);
  await assert.rejects(() => finishPhoneResident({ phoneNumber: phone }, phone, { ...input, phone: '+639987654321' }, operations), /does not match/);
  assert.deepEqual(calls, []);
});
test('SMS login does not provision a missing profile or overwrite an official account', async () => {
  const missing = fixture(null);
  await assert.rejects(() => finishPhoneResident({ phoneNumber: phone }, phone, undefined, missing.operations), /Create Account/);
  const official = fixture('LGU_ADMIN');
  await assert.rejects(() => finishPhoneResident({ phoneNumber: phone }, phone, input, official.operations), /Choose Official/);
  assert.deepEqual(missing.calls, []); assert.deepEqual(official.calls, []);
});
test('wrong and expired SMS codes are reported as failures, including throttling', () => {
  assert.match(phoneAuthError({ code: 'auth/invalid-verification-code' }), /Incorrect/);
  assert.match(phoneAuthError({ code: 'auth/code-expired' }), /expired/);
  assert.match(phoneAuthError({ code: 'auth/too-many-requests' }), /wait/);
  assert.match(phoneAuthError({ code: 'auth/billing-not-enabled' }), /unavailable/);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { validateResidentRegistration } from '../src/services/residentRegistration';

const resident = { name: ' Juan Dela Cruz ', phone: '09123456789', barangayId: 'barangay_santol', password: 'Example-password1' };

test('residents can register without email using equivalent Philippine number formats', () => {
  for (const phone of ['09123456789', '639123456789', '+639123456789', '912 345 6789']) {
    assert.deepEqual(validateResidentRegistration({ ...resident, phone }), {
      ...resident, name: 'Juan Dela Cruz', phone: '9123456789', email: '',
    });
  }
});

test('an optional email is normalized and validated when supplied', () => {
  assert.equal(validateResidentRegistration({ ...resident, email: ' Juan@Example.org ' }).email, 'juan@example.org');
  for (const email of ['not-an-email', '9123456789@ligtas.local']) {
    assert.throws(() => validateResidentRegistration({ ...resident, email }), /valid email/);
  }
});

test('registration rejects invalid numbers and incomplete required fields', () => {
  for (const phone of ['08123456789', '+169123456789', 'abc09123456789', '091234567890']) {
    assert.throws(() => validateResidentRegistration({ ...resident, phone }), /valid Philippine mobile/);
  }
  assert.throws(() => validateResidentRegistration({ ...resident, name: '' }), /select your barangay/);
  assert.throws(() => validateResidentRegistration({ ...resident, barangayId: '' }), /select your barangay/);
  assert.throws(() => validateResidentRegistration({ ...resident, password: 'short' }), /8 characters/);
});

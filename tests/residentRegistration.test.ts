import assert from 'node:assert/strict';
import test from 'node:test';
import { validateResidentRegistration, registrationErrors, registrationPhoneInput, registrationNameInput, registrationServerErrors } from '../src/services/residentRegistration';

const resident = { name: ' Juan Dela Cruz ', phone: '09123456789', email: 'juan@example.org', barangayId: 'barangay_santol', password: 'Example-password1' };

test('registration reports each invalid field without attaching phone errors to confirmation', () => {
  const errors = registrationErrors({ ...resident, phone: '123' }, resident.password);
  assert.deepEqual(Object.keys(errors), ['phone']);
  const all = registrationErrors({ name: '1', phone: '', email: 'bad', password: 'short', barangayId: '' }, 'different');
  assert.deepEqual(Object.keys(all).sort(), ['name', 'phone', 'email', 'password', 'barangayId', 'confirmPassword'].sort());
  assert(registrationErrors({ ...resident, password: 'x'.repeat(129) }).password);
  assert.equal(registrationErrors({ ...resident, name: "José Dela Cruz-O'Neil" }, resident.password).name, undefined);
});

test('input restrictions reject nonnumeric mobile characters and preserve valid name punctuation', () => {
  assert.equal(registrationPhoneInput('+63 (912) 345-6789abc'), '639123456789');
  assert.equal(registrationPhoneInput('123456789012345'), '123456789012');
  assert.equal(registrationNameInput("José O'Neil-2!"), "José O'Neil-");
  assert.equal(registrationNameInput('a'.repeat(200)).length, 120);
});

test('duplicate and invalid account errors are routed to the matching field, while connection failures stay general', () => {
  assert.deepEqual(registrationServerErrors(new Error('This mobile number is already registered.')), { phone: 'This mobile number is already registered.' });
  assert.deepEqual(registrationServerErrors(new Error('That email address is already registered.')), { email: 'That email address is already registered.' });
  assert.deepEqual(registrationServerErrors(new Error('Cannot connect. Check your connection.')), {});
});

test('residents register with email using equivalent Philippine number formats', () => {
  for (const phone of ['09123456789', '639123456789', '+639123456789', '912 345 6789']) {
    assert.deepEqual(validateResidentRegistration({ ...resident, phone }), {
      ...resident, name: 'Juan Dela Cruz', phone: '9123456789',
    });
  }
});

test('email is required, normalized and validated', () => {
  assert.equal(validateResidentRegistration({ ...resident, email: ' Juan@Example.org ' }).email, 'juan@example.org');
  for (const email of ['', '  ', undefined, 'not-an-email', '9123456789@ligtas.local']) {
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

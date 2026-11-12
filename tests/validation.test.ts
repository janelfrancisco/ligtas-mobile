import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { normalizePhone, householdQr, parseHouseholdQr, reportPriority, isPublished, alertInArea, validEmail, validatePassword, normalizeUserRole } from '../src/services/validation';

test('mobile formats normalize to the same legacy login identifier', () => {
  for (const value of ['09123456789', '+63 912 345 6789', '9123456789']) assert.equal(normalizePhone(value), '9123456789');
  assert.throws(() => normalizePhone('123'));
});
test('existing website role names retain their assigned permissions', () => {
  assert.equal(normalizeUserRole('barangay_official'), 'BARANGAY_OFFICIAL');
  assert.equal(normalizeUserRole('lgu_mdrrmo'), 'LGU_ADMIN');
  assert.equal(normalizeUserRole('resident'), 'RESIDENT');
  assert.equal(normalizeUserRole('unknown'), 'RESIDENT');
});
test('recovery requires a reachable email and passwords have a minimum length', () => {
  assert.equal(validEmail('9123456789@ligtas.local'), false);
  assert.equal(validEmail('person@example.org'), true);
  assert.throws(() => validatePassword('123'));
  assert.doesNotThrow(() => validatePassword('LongPassword!'));
});

test('email syntax accepts standard providers and rejects malformed local and domain parts', () => {
  for (const email of ['resident@gmail.com', 'official@outlook.com', 'name+alerts@sub.example.org.ph', 'a.b@example.co', "o'hara@example.museum"]) {
    assert.equal(validEmail(email), true, email);
  }
  for (const email of ['a@@example.com', 'a@.com', 'a@domain.c', 'a@domain.c0m', 'a@domain.com.', 'a@-domain.com', 'a@domain-.com', 'a@domain..com', '.a@example.com', 'a.@example.com', 'a..b@example.com', 'a b@example.com', ' a@example.com', 'a@example.com ', 'a@domain_com']) {
    assert.equal(validEmail(email), false, email);
  }
});
test('household QR contains only a versioned identifier', () => {
  const id = 'H-ABCDE12345';
  assert.equal(parseHouseholdQr(householdQr(id)), id);
  assert.equal(parseHouseholdQr('h-12345'), 'H-12345');
  assert.equal(parseHouseholdQr('hh-00001'), 'HH-00001');
  assert.equal(parseHouseholdQr(' hh-0001 '), 'HH-0001');
  assert.equal(parseHouseholdQr(householdQr('hh-00001')), 'HH-00001');
  assert.throws(() => parseHouseholdQr('{"app":"other","version":1}'));
  assert.throws(() => parseHouseholdQr('{invalid'), /not a LigTAS household QR/);
  assert.throws(() => parseHouseholdQr('HH-001'));
  assert.throws(() => parseHouseholdQr('https://example.org'));
});
test('priority sorts dangerous observations first without verifying them', () => {
  assert.equal(reportPriority('Chest Deep'), 'Critical');
  assert.equal(reportPriority('', 'Not Passable'), 'Critical');
  assert.equal(reportPriority('Knee Deep'), 'High');
  assert.equal(reportPriority('', 'Limited'), 'High');
  assert.equal(reportPriority('Ankle Deep', 'Passable'), 'Normal');
});
test('draft, closed, expired and other-area alerts are not presented as active', () => {
  assert.equal(isPublished({ status: 'Draft' }), false);
  assert.equal(isPublished({ status: 'Closed' }), false);
  assert.equal(isPublished({ status: 'Published', expiresAt: '2020-01-01' }), false);
  assert.equal(isPublished({ status: 'Published' }), true);
  assert.equal(alertInArea({ barangayIds: ['borol_1st'] }, 'Borol 1st'), true);
  assert.equal(alertInArea({ barangayIds: ['borol_1st'] }, 'Wawa'), false);
  assert.equal(alertInArea({ coverageArea: 'municipality', barangayIds: ['all'] }, 'Wawa'), true);
});

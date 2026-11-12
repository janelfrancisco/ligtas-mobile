import assert from 'node:assert/strict';
import test from 'node:test';

import { translateText } from '../src/i18n/translations';

test('English leaves fixed and user-authored text unchanged', () => {
  assert.equal(translateText('Submit Report', 'English'), 'Submit Report');
  assert.equal(translateText('Water is rising beside our house', 'English'), 'Water is rising beside our house');
});

test('Filipino translates resident and official labels', () => {
  assert.equal(translateText('Submit Report', 'Filipino'), 'Isumite ang Ulat');
  assert.equal(translateText('Verification Queue', 'Filipino'), 'Pila ng Beripikasyon');
  assert.equal(translateText('Preparedness', 'Filipino'), 'Paghahanda');
});

test('Filipino translates dynamic application messages without changing identifiers', () => {
  assert.equal(translateText('Household ID: H-10293', 'Filipino'), 'ID ng Sambahayan: H-10293');
  assert.equal(translateText('2 household members', 'Filipino'), '2 miyembro ng sambahayan');
  assert.equal(translateText('Verified • Aug 19, 9:40 PM', 'Filipino'), 'Beripikado • Aug 19, 9:40 PM');
  assert.equal(
    translateText('Household H-10293 is connected to your profile.', 'Filipino'),
    'Nakaugnay sa iyong profile ang sambahayan H-10293.',
  );
});

test('unknown report content is preserved in Filipino mode', () => {
  assert.equal(
    translateText('Water is rising beside our house', 'Filipino'),
    'Water is rising beside our house',
  );
});

test('household, report and offline indicators are localized without changing English labels', () => {
  for (const label of ['Scan Household QR', 'Choose QR Image', 'Pending upload', 'A — Start', 'B — End',
    'Official ID', 'No check-ins in the past 24 hours.', 'Email (optional)', 'Saved alerts', 'No household with that reference was found.',
    'You already have a request awaiting approval.', 'Enter a valid household ID or reference number, or scan its QR code.',
    'Connection timed out. Check your connection and try again.']) {
    assert.notEqual(translateText(label, 'Filipino'), label);
    assert.equal(translateText(label, 'English'), label);
  }
});

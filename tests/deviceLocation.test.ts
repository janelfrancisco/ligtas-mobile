import { test } from 'node:test';
import assert from 'node:assert/strict';
import { locationStatusMessage } from '../src/services/deviceLocation';

test('location status messages distinguish unavailable, denied, and approximate GPS', () => {
  assert.match(locationStatusMessage('denied', null), /permission is off/i);
  assert.match(locationStatusMessage('disabled', null), /services are turned off/i);
  assert.match(locationStatusMessage('unavailable', null), /unavailable/i);
  assert.match(locationStatusMessage('approximate', 1250), /approximate.*1250 m/i);
  assert.equal(locationStatusMessage('ready', 15), 'Using your current phone location.');
});

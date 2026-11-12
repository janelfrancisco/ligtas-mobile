import assert from 'node:assert/strict';
import test from 'node:test';
import { roadCauseValue } from '../src/services/roadCause';

test('Other and Others require meaningful input, which is included in the saved cause', () => {
  for (const cause of ['Other', 'Others']) {
    assert.throws(() => roadCauseValue(cause), /Specify/);
    assert.throws(() => roadCauseValue(cause, '   '), /Specify/);
    assert.equal(roadCauseValue(cause, ' Construction equipment '), 'Other: Construction equipment');
  }
  assert.throws(() => roadCauseValue('Other:   '), /Specify/);
  assert.throws(() => roadCauseValue('Others', 'x'.repeat(201)), /200 characters/);
  assert.equal(roadCauseValue('Fallen Tree', 'old draft'), 'Fallen Tree');
});

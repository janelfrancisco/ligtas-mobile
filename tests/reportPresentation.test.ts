import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { reportBarangayLabel } from '../src/services/reportPresentation';
test('stored barangay identifiers become readable without changing their scope', () => {
  assert.equal(reportBarangayLabel('barangay_borol_1st'), 'Borol 1st');
  assert.equal(reportBarangayLabel('barangay_pulong_gubat'), 'Pulong Gubat');
  assert.equal(reportBarangayLabel('San Juan'), 'San Juan');
  assert.equal(reportBarangayLabel(null), 'No barangay assigned.');
});

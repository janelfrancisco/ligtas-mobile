import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { reportBarangayLabel, reportLocationLabel } from '../src/services/reportPresentation';
test('stored barangay identifiers become readable without changing their scope', () => {
  assert.equal(reportBarangayLabel('barangay_borol_1st'), 'Borol 1st');
  assert.equal(reportBarangayLabel('barangay_pulong_gubat'), 'Pulong Gubat');
  assert.equal(reportBarangayLabel('San Juan'), 'San Juan');
  assert.equal(reportBarangayLabel(null), 'No barangay assigned.');
});

test('report cards show place names without coordinate pairs or pin labels', () => {
  const saved = 'Near MacArthur Highway, Balagtas, Bulacan (14.815531, 120.910252)';
  assert.equal(reportLocationLabel(saved), 'Near MacArthur Highway, Balagtas, Bulacan');
  assert.equal(saved, 'Near MacArthur Highway, Balagtas, Bulacan (14.815531, 120.910252)');
  assert.equal(reportLocationLabel('Pinned location, Balagtas, Bulacan (14.815531, 120.910252)'), 'Balagtas, Bulacan');
  assert.equal(reportLocationLabel('Pin location: Barangay Santol'), 'Barangay Santol');
  assert.equal(reportLocationLabel('Block 14, Lot 120, Santol'), 'Block 14, Lot 120, Santol');
  assert.equal(reportLocationLabel('14.815531, 120.910252'), 'Location not recorded.');
  assert.equal(reportLocationLabel(null), 'Location not recorded.');
});

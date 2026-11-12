import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { reportBarangayLabel, reportDisplayId, reportLocationLabel, reportedWaterLevel } from '../src/services/reportPresentation';

test('report cards receive the selected flood or road water level without inventing missing readings', () => {
  assert.equal(reportedWaterLevel({ type: 'flood', waterLevel: 'Knee Deep' }), 'Knee Deep');
  assert.equal(reportedWaterLevel({ type: 'road', floodingLevel: 'Gutter Level' }), 'Gutter Level');
  assert.equal(reportedWaterLevel({ reportType: 'road', floodingLevel: 'None', waterLevel: 'Knee Deep' }), 'None');
  assert.equal(reportedWaterLevel({ waterLevel: '  Waist Deep  ' }), 'Waist Deep');
  assert.equal(reportedWaterLevel({ waterLevel: '  ' }), undefined);
  assert.equal(reportedWaterLevel({}), undefined);
});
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
  assert.equal(reportLocationLabel('Barangay Santol (Pinned Location)'), 'Barangay Santol');
  assert.equal(reportLocationLabel('Barangay Santol - Pin Location'), 'Barangay Santol');
  assert.equal(reportLocationLabel('Pin Location — Barangay Santol'), 'Barangay Santol');
  assert.equal(reportLocationLabel('Barangay Santol 📍'), 'Barangay Santol');
  assert.equal(reportLocationLabel('Block 14, Lot 120, Santol'), 'Block 14, Lot 120, Santol');
  assert.equal(reportLocationLabel('14.815531, 120.910252'), 'Location not recorded.');
  assert.equal(reportLocationLabel(null), 'Location not recorded.');
});

test('report references normalize legacy IDs and never substitute document IDs', () => {
  assert.equal(reportDisplayId('RPT0007'), 'RP-00007');
  assert.equal(reportDisplayId('rp-00008'), 'RP-00008');
  assert.equal(reportDisplayId('report-document-uuid'), undefined);
  assert.equal(reportDisplayId(null), undefined);
});

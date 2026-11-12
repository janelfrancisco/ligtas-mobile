import assert from 'node:assert/strict';
import test from 'node:test';
import { canNavigateEvacuationAlert } from '../src/services/alertNavigation';

test('navigation is limited to center opening and available-space announcements', () => {
  for (const message of ['Wawa evacuation center is now open.', 'Evacuation center has available space.',
    'Evacuation center: 20 slots available.', 'Bukas na ang evacuation center.', 'Evacuation center is accepting families.']) {
    assert.equal(canNavigateEvacuationAlert({ message }), true, message);
  }
  for (const message of ['Flood warning in Wawa.', 'Prepare your evacuation plan.', 'Evacuation center is full.',
    'Evacuation center is not open.', 'Evacuation center has no available space.', 'Evacuation center is closed.',
    'Evacuation center inspection today.', 'Road opening in Wawa.', 'Evacuation center is not yet accepting evacuees.']) {
    assert.equal(canNavigateEvacuationAlert({ message }), false, message);
  }
});

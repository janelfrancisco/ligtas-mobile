import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { availableCenterSpace, centerOccupancyPercentage, evacuationCenterStatus, centerAvailabilityRank, centerStatusLabel } from '../src/services/evacuationCenterMetrics';

test('configured capacity remains fixed while available space follows occupancy', () => {
  const center = { capacity: 20000, occupied: 0, status: 'OPEN' };
  assert.equal(evacuationCenterStatus(center), 'OPEN');
  assert.equal(availableCenterSpace(center.capacity, center.occupied), 20000);
  assert.equal(centerOccupancyPercentage(center.capacity, center.occupied), 0);
  center.occupied = 1;
  assert.equal(center.capacity, 20000);
  assert.equal(availableCenterSpace(center.capacity, center.occupied), 19999);
  assert.equal(evacuationCenterStatus(center), 'OPEN');
});

test('operational closure stays separate from capacity-derived nearly full and full status', () => {
  assert.equal(evacuationCenterStatus({ status: 'OPEN', capacity: 100, occupied: 80 }), 'NEARLY FULL');
  assert.equal(evacuationCenterStatus({ status: 'FULL', capacity: 100, occupied: 10 }), 'OPEN');
  assert.equal(evacuationCenterStatus({ status: 'OPEN', capacity: 100, occupied: 100 }), 'FULL');
  assert.equal(evacuationCenterStatus({ status: 'CLOSED', capacity: 100, occupied: 0 }), 'UNAVAILABLE');
  assert.equal(availableCenterSpace(100, 0, true), 0);
});

test('invalid and over-capacity readings do not produce negative availability or percentages', () => {
  assert.equal(availableCenterSpace(100, 120), 0);
  assert.equal(centerOccupancyPercentage(100, 120), 100);
  assert.equal(centerOccupancyPercentage(0, 0), 0);
  assert.equal(evacuationCenterStatus({ capacity: 100, occupied: -1, status: 'OPEN' }), 'UNAVAILABLE');
  assert.equal(evacuationCenterStatus({ capacity: 100, occupied: 20, status: 'MAINTENANCE' }), 'UNAVAILABLE');
  assert.equal(availableCenterSpace(100, 20, true), 0);
});

test('unavailable centers stay in the ranking after full centers and retain a distinct label', () => {
  assert.equal(evacuationCenterStatus({ status:'DEACTIVATED', capacity:100, occupied:0 }), 'UNAVAILABLE');
  assert.equal(centerStatusLabel('CLOSED'), 'Unavailable');
  assert.equal(centerStatusLabel('FULL'), 'Full');
  const centers = [{status:'UNAVAILABLE' as const}, {status:'FULL' as const}, {status:'OPEN' as const}];
  assert.deepEqual(centers.sort((a,b)=>centerAvailabilityRank(a)-centerAvailabilityRank(b)).map(c=>c.status), ['OPEN','FULL','UNAVAILABLE']);
});

import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { planAttendance } from '../src/services/attendanceValidation';

const input = { selected: ['a', 'b'], existing: [] as string[], centerId: 'center', occupied: 0, capacity: 3, closed: false, validMembers: ['a', 'b', 'c'] };
test('repeat scanning cannot double count members', () => {
  const first = planAttendance(input);
  assert.equal(first.occupied, 2);
  assert.throws(() => planAttendance({ ...input, existing: first.active, activeCenterId: 'center', occupied: 2 }));
  const partial = planAttendance({ ...input, existing: ['a'], activeCenterId: 'center', occupied: 1 });
  assert.deepEqual(partial.added, ['b']);
  assert.equal(partial.occupied, 2);
});
test('closed, full, other-center and unknown-member attendance is rejected', () => {
  assert.throws(() => planAttendance({ ...input, closed: true }));
  assert.throws(() => planAttendance({ ...input, occupied: 2 }));
  assert.throws(() => planAttendance({ ...input, existing: ['a'], activeCenterId: 'different' }));
  assert.throws(() => planAttendance({ ...input, selected: ['unknown'] }));
  assert.throws(() => planAttendance({ ...input, occupied: NaN }));
});

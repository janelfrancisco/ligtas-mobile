import test from 'node:test';
import assert from 'node:assert/strict';
import { getBalagtasRoadSegmentsPolygon, isPointInBalagtas } from '../src/services/balagtasBoundary';
import { approvedRoadIssue } from '../src/services/approvedRoadIssues';

const start = { latitude: 14.8187, longitude: 120.9054 };
const shared = { latitude: 14.8232, longitude: 120.9054 };
const end = { latitude: 14.8252, longitude: 120.906 };
const report = (a: typeof start, b: typeof start) => ({
  ...a, type: 'flood', status: 'Verified', verification: 'Verified', affectedStart: a, affectedEnd: b, path: [a, b],
});

test('saved continuous report edges retain every coordinate and their shared endpoint, including sparse edges over 400 metres', () => {
  assert.ok([start, shared, end].every(isPointInBalagtas));
  const first = approvedRoadIssue('first', report(start, shared), 'Now')!;
  const second = approvedRoadIssue('second', report(shared, end), 'Now')!;
  const paths = [first, second].map(issue => getBalagtasRoadSegmentsPolygon(issue.path!, Boolean(issue.affectedEnd)));
  assert.deepEqual(paths, [[[start, shared]], [[shared, end]]]);
  assert.deepEqual(paths[0][0].at(-1), paths[1][0][0]);
  assert.deepEqual([first.latitude, first.longitude], [start.latitude, start.longitude]);
  assert.deepEqual([second.latitude, second.longitude], [shared.latitude, shared.longitude]);
});

test('boundary gaps stay separate without moving points or connecting unrelated path sections', () => {
  const outside = { latitude: 14.6, longitude: 120.9 };
  const first = [shared, { latitude: 14.8233, longitude: 120.9054 }];
  const second = [{ latitude: 14.8234, longitude: 120.9054 }, end];
  const path = [...first, outside, ...second];
  const before = structuredClone(path);
  assert.deepEqual(getBalagtasRoadSegmentsPolygon(path, true), [first, second]);
  assert.deepEqual(path, before);
});

test('legacy geometry without a declared A/B extent retains its unrelated-jump guard', () => {
  const first = [start, { latitude: 14.8188, longitude: 120.9054 }];
  const second = [shared, end];
  assert.deepEqual(getBalagtasRoadSegmentsPolygon([...first, ...second]), [first, second]);
});

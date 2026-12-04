import assert from 'node:assert/strict';
import test from 'node:test';
import { consolidateFloodCoverage, savedFloodPaths, type Coordinate } from '../src/services/floodCoverage';

const a: Coordinate = [14.8187, 120.9054];
const b: Coordinate = [14.8188, 120.9054];
const c: Coordinate = [14.8189, 120.9054];
const d: Coordinate = [14.819, 120.9054];
const e: Coordinate = [14.8191, 120.9054];
const record = (id: string, path: Coordinate[], createdAt = 0, waterLevel = 'Ankle Deep', roadId?: string) =>
  ({ id, position: path[0] ?? a, paths: path.length ? [path] : [], createdAt, waterLevel, roadId });

test('reversed, identical and transitively overlapping extents produce one continuous line with independent reports', () => {
  const records = [record('a', [a, c], 100), record('b', [d, b], 200, 'Chest Deep'), record('c', [c, e], 300), record('copy', [e, c], 10)];
  const original = structuredClone(records);
  const [group, ...other] = consolidateFloodCoverage(records);
  assert.deepEqual(other, []);
  assert.deepEqual(group.members.map(item => item.id), ['c', 'b', 'a', 'copy']);
  assert.equal(group.highestWaterLevel, 'Chest Deep');
  assert.equal(group.paths.length, 1);
  const latitudes = group.paths[0].map(point => point[0]).sort((x, y) => x - y);
  assert.equal(latitudes[0], a[0]); assert.equal(latitudes.at(-1), e[0]);
  assert.deepEqual(records, original);
  assert.deepEqual(consolidateFloodCoverage([...records].reverse()), [group]);
});

test('shared endpoints and curved branches keep existing vertices and do not duplicate the trunk', () => {
  const branch: Coordinate = [c[0], c[1] + .00012];
  const bend: Coordinate = [d[0], d[1] + .00008];
  const [group, ...other] = consolidateFloodCoverage([record('bend', [a, b, c, bend]), record('branch', [b, c, branch]), record('end', [bend, e])]);
  assert.equal(other.length, 0);
  assert.equal(group.members.length, 3);
  assert.equal(group.paths.length, 3);
  const links = group.paths.flatMap(path => path.slice(1).map((point, i) => JSON.stringify([path[i], point].sort())));
  assert.equal(links.length, 5);
  assert.equal(new Set(links).size, 5);
  for (const vertex of [a, b, c, branch, bend, e]) assert(group.paths.flat().some(point => point[0] === vertex[0] && point[1] === vertex[1]));
});

test('minor precision differences deduplicate geometry only on a matching road segment', () => {
  const shifted = [a, c].map(([lat, lng]): Coordinate => [lat, lng + .000004]);
  const onSameRoad = consolidateFloodCoverage([record('a', [a, c], 5, 'Ankle Deep', 'osm-a'), record('b', shifted, 1, 'Knee Deep', 'osm-a')]);
  assert.equal(onSameRoad.length, 1); assert.deepEqual(onSameRoad[0].paths, [[a, c]]);
  assert.equal(consolidateFloodCoverage([record('a', [a, c]), record('b', shifted)]).length, 2);
  assert.equal(consolidateFloodCoverage([record('a', [a, c], 0, '', 'osm-a'), record('b', shifted, 0, '', 'osm-b')]).length, 2);
});

test('an unreported gap, same street label elsewhere, or an interior crossing does not join coverage', () => {
  const street = (id: string, points: Coordinate[]) => ({ ...record(id, points, 0, '', 'osm-a'), name: 'Tennessee Street' });
  assert.equal(consolidateFloodCoverage([street('a', [a, b]), street('b', [c, d])]).length, 2);
  assert.equal(consolidateFloodCoverage([street('a', [a, c]), street('b', [[b[0], b[1] - .0001], [b[0], b[1] + .0001]])]).length, 2);
});

test('point-only reports use the existing point radius and never produce or join a line', () => {
  const groups = consolidateFloodCoverage([record('a', []), record('b', []), record('line', [a, b])]);
  assert.deepEqual(groups.map(group => group.members.map(item => item.id)), [['a', 'b'], ['line']]);
  assert.deepEqual(groups[0].paths, []);
  assert.deepEqual(savedFloodPaths({ latitude: a[0], longitude: a[1], roadName: 'Tennessee Street' }, () => true), []);
  assert.deepEqual(savedFloodPaths({ path: [a, b, null, c, d] }, () => true), [[a, b], [c, d]]);
});

import assert from 'node:assert/strict';
import test from 'node:test';
import { ROAD_NETWORK } from '../src/services/roadNetworkData';
import { approvedRoadIssue } from '../src/services/approvedRoadIssues';
import { withFloodGroups } from '../src/services/floodOverlap';
import { consolidateFloodCoverage, floodRoadName, savedFloodPaths, type Coordinate } from '../src/services/floodCoverage';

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

test('near-coincident pins on the same recorded street support an extent without adding coverage', () => {
  const roadName = floodRoadName({ location: 'Near Tennessee Street, Balagtas, Bulacan (14.818700, 120.905400)' });
  assert.equal(roadName, 'Tennessee Street');
  const line = { ...record('RP-00042', [a, b]), roadName };
  const pin = { ...record('RP-00059', [], 1, 'Chest Deep'), position: [a[0] + .00002, a[1] + .000004] as Coordinate, roadName };
  const recent = { ...pin, id: 'RP-00060', createdAt: 2 };
  const groups = consolidateFloodCoverage([line, pin, recent]);
  assert.deepEqual(groups.map(group => group.members.map(item => item.id)), [['RP-00060', 'RP-00059', 'RP-00042']]);
  assert.deepEqual(groups[0].paths, [[a, b]]);
  assert.equal(groups[0].position?.[1], a[1]);
  assert.equal(groups[0].highestWaterLevel, 'Chest Deep');
  assert.deepEqual(consolidateFloodCoverage([pin, recent])[0].paths, []);
  assert.deepEqual(savedFloodPaths({ latitude: a[0], longitude: a[1], roadName: 'Tennessee Street' }, () => true), []);
  assert.deepEqual(savedFloodPaths({ path: [a, b, null, c, d] }, () => true), [[a, b], [c, d]]);
});

test('a pin at an ambiguous crossing cannot join separate lines or a known different road', () => {
  const crossing = [[b[0], b[1] - .0001], [b[0], b[1] + .0001]] as Coordinate[];
  const first = { ...record('first', [a, c]), roadName: 'Tennessee Street' };
  const second = { ...record('second', crossing), roadName: 'Texas Street' };
  const pin = { ...record('pin', []), position: b };
  assert.equal(consolidateFloodCoverage([first, second, pin]).length, 3);
  assert.equal(consolidateFloodCoverage([first, { ...pin, roadName: second.roadName }]).length, 2);
  assert.equal(consolidateFloodCoverage([{ ...pin, roadName: first.roadName }, { ...pin, id: 'other', roadName: second.roadName }]).length, 2);
});

test('a same-road offset overlap joins its remaining length to the retained extent', () => {
  const shifted = [b, d].map(([lat, lng]): Coordinate => [lat, lng + .000004]);
  const [group] = consolidateFloodCoverage([record('main', [a, c], 1, '', 'osm-a'), record('extension', shifted, 0, '', 'osm-a')]);
  assert.equal(group.paths.length, 1);
  assert.deepEqual(group.paths[0], [a, c, shifted[1]]);
});

test('known different roads meeting at a vertex remain independent', () => {
  const first = record('a', [a, b], 0, '', 'osm-a');
  const second = record('b', [b, [b[0], b[1] + .00013]], 0, '', 'osm-b');
  assert.equal(consolidateFloodCoverage([first, second]).length, 2);
});

test('a rounded terminal snaps onto the same mapped extent while a real short gap remains open', () => {
  const join: Coordinate = [b[0], b[1] + .000003];
  const branch: Coordinate = [b[0], b[1] + .0001];
  const way = (id: string, path: Coordinate[]) => record(id, path, 0, '', 'mapped-way');
  const [group, ...rest] = consolidateFloodCoverage([way('trunk', [a, c]), way('branch', [branch, join])]);
  assert.equal(rest.length, 0);
  assert.equal(group.paths.length, 3);
  assert.equal(group.paths.flat().filter(point => point[0] === b[0] && point[1] === b[1]).length, 3);
  const shortGap: Coordinate = [c[0] + .000003, c[1]];
  assert.equal(consolidateFloodCoverage([way('trunk', [a, c]), way('gap', [shortGap, d])]).length, 2);
  const crossing = [[b[0], b[1] - .0001], b, branch] as Coordinate[];
  assert.equal(consolidateFloodCoverage([
    { ...record('trunk', [a, b, c], 0, '', 'ground'), roadName: 'Same name' },
    { ...record('crossing', crossing, 0, '', 'elevated'), roadName: 'Same name' },
  ]).length, 2);
});

test('renderer restores the same bent road for saved paths and endpoint-only flood extents of different ages', () => {
  const road = ROAD_NETWORK.find(item => item.id === 'way/47677450')!;
  const points = road.coordinates;
  const base = { type: 'flood', verification: 'Verified', affectedStart: points[0], ...points[0], selectedRoadId: road.id };
  const fixtures = [
    { id: 'old', createdAt: 1000, path: points.slice(0, 4), affectedEnd: points[3] },
    { id: 'middle', createdAt: 2000, affectedStart: points[2], ...points[2], affectedEnd: points[6] },
    { id: 'new', createdAt: 3000, affectedStart: points[5], ...points[5], affectedEnd: points[8], waterLevel: 'Chest Deep' },
  ];
  const roads = fixtures.map(fixture => ({
    ...approvedRoadIssue(fixture.id, { ...base, ...fixture }, 'Now')!,
    segments: [],
  }));
  const { floodGroups } = withFloodGroups({ roads, centers: [], tab: 'roads', currentLocation: null });
  assert.equal(floodGroups.length, 1);
  assert.deepEqual(floodGroups[0].paths, [points.slice(0, 9).reverse().map(p => [p.latitude, p.longitude])]);
  assert.deepEqual(floodGroups[0].reports.map(report => report.id), ['new', 'middle', 'old']);
  assert.equal(floodGroups[0].highestWaterLevel, 'Chest Deep');

  const point = approvedRoadIssue('point', { ...base, affectedStart: undefined }, 'Now');
  assert.deepEqual(point?.floodPaths, []);
  const split = approvedRoadIssue('split', { ...base, path: [points[0], points[1], null, points[6], points[7]] }, 'Now');
  assert.deepEqual(split?.floodPaths, [[points[0], points[1]], [points[6], points[7]]].map(path => path.map(p => [p.latitude, p.longitude])));
});

import { newestReportFirst } from './reportOrder';
import { consolidateFloodCoverage, floodCoordinate, inactiveFloodReport } from './floodCoverage';
import { isPointInBalagtas } from './balagtasBoundary';
import type { StreetMapData } from './mobileMapDocument';

export function withFloodGroups(data: StreetMapData) {
  const roads = data.roads.filter(road => !inactiveFloodReport({ status: road.reviewStatus })).sort(newestReportFirst);
  const flood = roads.filter(road => road.status === 'FLOODED').map(road => {
    const pin = floodCoordinate(road);
    const paths = road.floodPaths ?? [];
    const position = pin && isPointInBalagtas({ latitude: pin[0], longitude: pin[1] }) ? pin : !pin ? paths[0]?.[0] ?? null : null;
    return { ...road, paths, position, waterLevel: road.severity };
  }).filter(road => road.position);
  const floodGroups = consolidateFloodCoverage(flood).map(({ members, paths, highestWaterLevel }) => ({
    reports: members, paths, highestWaterLevel, position: members[0].position!,
  }));
  const displayed = new Map(flood.map(report => [report.id, report]));
  return { ...data, roads: roads.flatMap(road => {
    if (road.status !== 'FLOODED') return [road];
    const report = displayed.get(road.id);
    if (!report?.position) return [];
    const [latitude, longitude] = report.position;
    return [{ ...road, latitude, longitude, segments: report.paths.map(path => path.map(([latitude, longitude]) => ({ latitude, longitude }))) }];
  }), floodGroups: floodGroups.filter(group => group.reports.length > 1) };
}

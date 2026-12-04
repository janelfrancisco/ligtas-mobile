import { newestReportFirst } from './reportOrder';
import { consolidateFloodCoverage, floodCoordinate, floodRoadName, inactiveFloodReport } from './floodCoverage';
import { isPointInBalagtas } from './balagtasBoundary';
import type { StreetMapData } from './mobileMapDocument';

export function withFloodGroups(data: StreetMapData) {
  const roads = data.roads.filter(road => !inactiveFloodReport({ status: road.reviewStatus })).sort(newestReportFirst);
  const flood = roads.filter(road => road.status === 'FLOODED').map(road => {
    const pin = floodCoordinate(road);
    const paths = road.floodPaths ?? [];
    const position = pin && isPointInBalagtas({ latitude: pin[0], longitude: pin[1] }) ? pin : !pin ? paths[0]?.[0] ?? null : null;
    const roadName = floodRoadName({ roadName: road.roadName, location: road.location ?? road.name });
    return { ...road, paths, position, roadName };
  }).filter(road => road.position);
  const floodGroups = consolidateFloodCoverage(flood).map(({ members, paths, highestWaterLevel, position }) => ({
    reports: members, paths, highestWaterLevel, position: position && isPointInBalagtas({ latitude: position[0], longitude: position[1] })
      ? position : members[0].position!,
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

import { newestReportFirst } from './reportOrder';
import type { StreetMapData } from './mobileMapDocument';
export function withFloodGroups(data: StreetMapData) {
  const roads=[...data.roads].sort(newestReportFirst).filter(road=>!['resolved','rejected','denied','invalid','cancelled','deactivated','expired'].includes(String(road.reviewStatus??'').trim().toLowerCase()));
  const groups: StreetMapData['roads'][] = [];
  const distance=(a:StreetMapData['roads'][number],b:StreetMapData['roads'][number])=>Math.hypot((a.latitude!-b.latitude!)*111320,(a.longitude!-b.longitude!)*111320*Math.cos((a.latitude!+b.latitude!)*Math.PI/360));
  for (const road of roads.filter(road=>road.status==='FLOODED'&&Number.isFinite(road.latitude)&&Number.isFinite(road.longitude))) {
    const group=groups.find(group=>group.every(other=>distance(road,other)<=5));
    if(group)group.push(road);else groups.push([road]);
  }
  return {...data,roads,floodGroups:groups.filter(group=>group.length>1)};
}

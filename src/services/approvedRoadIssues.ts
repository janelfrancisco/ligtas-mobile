import { reportSubmissionMillis, reportSubmissionLabel } from './reportOrder';
import { reportedWaterLevel, reportReviewStatus } from './reportPresentation';
import { connectedRoadExtent } from './reportRoadRouting';
import { ROAD_NETWORK } from './roadNetworkData';
import { isPointInBalagtas } from './balagtasBoundary';
import type { Road } from '../components/map/RoadCard';
import { floodCoordinate, inactiveFloodReport } from './floodCoverage';
import { floodReportGeometry } from './floodReportPaths';
type Point = { latitude: number; longitude: number };
const valid = (p: any): p is Point => Number.isFinite(p?.latitude) && Number.isFinite(p?.longitude);
function project(point: Point, path: Point[]) {
 const sx=111320*Math.cos(point.latitude*Math.PI/180),sy=111320;let travelled=0;let nearest={distance:Infinity,along:0};
 const lengths:number[]=[];
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i];const ax=(a.longitude-point.longitude)*sx,ay=(a.latitude-point.latitude)*sy;
  const dx=(b.longitude-a.longitude)*sx,dy=(b.latitude-a.latitude)*sy,len=Math.hypot(dx,dy);
  const t=len?Math.max(0,Math.min(1,-(ax*dx+ay*dy)/(len*len))):0;
  const distance=Math.hypot(ax+t*dx,ay+t*dy);
  if(distance<nearest.distance)nearest={distance,along:travelled+t*len};lengths.push(len);travelled+=len;
 }return {...nearest,lengths,total:travelled};
}
export function snapReportPoint(point: Point, roadId?: string) {
 if(!valid(point)||!isPointInBalagtas(point))return null;
 let best=40;let match: {point:Point;roadId:string;name:string} | null=null;
 const preferred=roadId?ROAD_NETWORK.find(item=>item.id===roadId):null;
 for(const road of ROAD_NETWORK){
  if(roadId&&road.id!==roadId&&(!preferred||/walang pangalan/i.test(preferred.name)||road.name!==preferred.name))continue;
  const info=project(point,road.coordinates);if(info.distance>best)continue;
  let travelled=0;
  for(let i=1;i<road.coordinates.length;i++){
   const len=info.lengths[i-1];
   if(len>0&&travelled+len>=info.along){
    const t=Math.max(0,Math.min(1,(info.along-travelled)/len));const a=road.coordinates[i-1],b=road.coordinates[i];
    const snapped={latitude:a.latitude+(b.latitude-a.latitude)*t,longitude:a.longitude+(b.longitude-a.longitude)*t};
    if(isPointInBalagtas(snapped)){best=info.distance;match={point:snapped,roadId:road.id,name:road.name};}break;
   }travelled+=len;
  }
 }return match;
}
// Follow a mapped road only when both endpoints are close to that same road.
export function affectedReportPath(start: Point, end: Point): Point[] {
 if(!valid(start)||!valid(end)||!isPointInBalagtas(start)||!isPointInBalagtas(end)) throw new Error('Both pins must be inside Balagtas.');
 let best: {path: Point[]; a: ReturnType<typeof project>; b: ReturnType<typeof project>} | undefined;
 let score=Infinity;
 for(const road of ROAD_NETWORK){
  const a=project(start,road.coordinates),b=project(end,road.coordinates);
  if(a.distance<=40&&b.distance<=40&&a.distance+b.distance<score){best={path:road.coordinates,a,b};score=a.distance+b.distance;}
 }
 if(!best)return connectedRoadExtent(start,end) ?? [start,end];
 const {path,a,b}=best;const low=Math.min(a.along,b.along),high=Math.max(a.along,b.along);let travelled=0;const result:Point[]=[];
 for(let i=1;i<path.length;i++){
  const len=a.lengths[i-1],next=travelled+len;
  if(len>0&&next>=low&&travelled<=high){for(const distance of [Math.max(low,travelled),Math.min(high,next)]){
   const t=(distance-travelled)/len;const point={latitude:path[i-1].latitude+(path[i].latitude-path[i-1].latitude)*t,longitude:path[i-1].longitude+(path[i].longitude-path[i-1].longitude)*t};
   if(!result.length||Math.hypot(result.at(-1)!.latitude-point.latitude,result.at(-1)!.longitude-point.longitude)>1e-10)result.push(point);
  }}travelled=next;
 }
 if(a.along>b.along)result.reverse();
 return result.length>1&&result.every(isPointInBalagtas)?[start,...result,end]:[start,end];
}
export function incidentRoadPath(data: any): Point[] | undefined {
 const pin={latitude:data.latitude??data.locationPoint?.latitude,longitude:data.longitude??data.locationPoint?.longitude};
 const saved=(Array.isArray(data.path)?data.path:[]).map((p:any)=>({latitude:p?.latitude??p?.lat,longitude:p?.longitude??p?.lng})).filter(valid);
 if(valid(data.affectedStart)&&valid(data.affectedEnd)&&isPointInBalagtas(data.affectedStart)&&isPointInBalagtas(data.affectedEnd))return saved.length>1&&saved.every(isPointInBalagtas)?saved:[data.affectedStart,data.affectedEnd];
 if(!valid(pin))return saved.length>1?saved:undefined;
 if(!isPointInBalagtas(pin))return undefined;
 const preferred=ROAD_NETWORK.find(road=>road.id===(data.matchedRoadId??data.selectedRoadId));
 let path:Point[]|undefined;let best=80;
 // A saved path is trusted only if it is actually near this pin.
 for(const candidate of [saved,preferred?.coordinates??[],...ROAD_NETWORK.map(road=>road.coordinates)]){
  if(candidate.length<2)continue;const p=project(pin,candidate);
  if(p.distance<best){best=p.distance;path=candidate;if(best<0.1)break;}
 }
 if(!path)return undefined;
 const info=project(pin,path);const start=Math.max(0,info.along-100),end=Math.min(info.total,info.along+100);const result:Point[]=[];let travelled=0;
 for(let i=1;i<path.length;i++){
  const len=info.lengths[i-1],next=travelled+len;
  if(len>0&&next>=start&&travelled<=end){
   const a=path[i-1],b=path[i];
   for(const distance of [Math.max(start,travelled),Math.min(end,next)]){
    const t=(distance-travelled)/len;const point={latitude:a.latitude+(b.latitude-a.latitude)*t,longitude:a.longitude+(b.longitude-a.longitude)*t};
    if(!result.length||Math.hypot(result.at(-1)!.latitude-point.latitude,result.at(-1)!.longitude-point.longitude)>1e-10)result.push(point);
   }
  }travelled=next;
 }return result.length>1?result:undefined;
}
export function approvedRoadIssue(id: string, data: any, lastUpdated: string): Road | null {
 if(reportReviewStatus(data)!=='Verified')return null;
 const kind=String(data.type??data.reportType??'').toLowerCase();
 if(kind&&!kind.includes('flood')&&!kind.includes('road'))return null;
 const flood=kind.includes('flood');
 if (flood && inactiveFloodReport(data)) return null;
 const floodGeometry = flood ? floodReportGeometry(data) : undefined;
 const floodPaths = floodGeometry?.paths;
 const floodPath = floodPaths?.[0]?.map(([latitude, longitude]) => ({ latitude, longitude }));
 const position = flood ? floodCoordinate(data) : null;
 const raw=String(data.roadStatus??data.condition??data.status??'').toUpperCase();
 const status:Road['status']=flood?'FLOODED':/NOT|CLOSED/.test(raw)?'NOT PASSABLE':/LIMIT/.test(raw)?'LIMITED':/PASSABLE|OPEN/.test(raw)?'PASSABLE':'LIMITED';
 const waterLevel = flood ? reportedWaterLevel(data) : undefined;
 const condition=flood?'Flooding · Water level: '+(waterLevel??'Not specified'):'Road status: '+(data.roadStatus??data.status??'Not specified')+' · Flooding: '+(data.floodingLevel??'Not specified');
 const detail=String(data.description??data.details??'');
 return {id,createdAt:reportSubmissionMillis(data),reportId:data.displayId??data.reportDisplayId??id,reporter:data.reporterName??data.submittedByName??'Not recorded',barangay:data.barangayName??data.barangayId??'Not recorded',severity:waterLevel??data.waterLevel??data.priority??'Not recorded',reviewStatus:reportReviewStatus(data),reportedAt:reportSubmissionLabel(data),photos:[data.photoUrl,data.photoURL,data.imageUrl,...(Array.isArray(data.photos)?data.photos:[])].filter((value:any)=>typeof value==='string'&&/^https:\/\//i.test(value)),name:String((flood ? data.name??data.roadName : data.roadName??data.name)??data.location??data.address??(flood?'Flood report':'Road report')),description:[condition,detail].filter(Boolean).join(' · '),status,
 reason:String(data.cause??data.reason??(flood?'Verified flood report':'Verified road update')),lastUpdated,location:String(data.location??data.address??data.roadName??'Location not recorded'),
 affectedEnd:valid(data.affectedEnd)&&isPointInBalagtas(data.affectedEnd)?data.affectedEnd:undefined,
 latitude: position?.[0] ?? (valid(data) ? data.latitude : undefined), longitude: position?.[1] ?? (valid(data) ? data.longitude : undefined),
 ...(floodGeometry ? { floodPaths, roadId: floodGeometry.roadId, roadName: floodGeometry.roadName, waterLevel } : {}),
 path: flood ? floodPath : incidentRoadPath(data)};
}

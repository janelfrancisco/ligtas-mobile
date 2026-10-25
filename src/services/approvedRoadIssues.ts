import { ROAD_NETWORK } from './roadNetworkData';
import { isPointInBalagtas } from './balagtasBoundary';
import type { Road } from '../components/map/RoadCard';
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
export function incidentRoadPath(data: any): Point[] | undefined {
 const pin={latitude:data.latitude??data.locationPoint?.latitude,longitude:data.longitude??data.locationPoint?.longitude};
 const saved=(Array.isArray(data.path)?data.path:[]).map((p:any)=>({latitude:p?.latitude??p?.lat,longitude:p?.longitude??p?.lng})).filter(valid);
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
 if(String(data.verification??data.reportStatus??data.status??'').toLowerCase()!=='verified')return null;
 if(['rejected','resolved','pending'].includes(String(data.status??'').toLowerCase()))return null;
 const kind=String(data.type??data.reportType??'').toLowerCase();
 if(kind&&!kind.includes('flood')&&!kind.includes('road'))return null;
 const flood=kind.includes('flood');
 const raw=String(data.roadStatus??data.condition??data.status??'').toUpperCase();
 const status:Road['status']=flood?'FLOODED':/NOT|CLOSED/.test(raw)?'NOT PASSABLE':/LIMIT/.test(raw)?'LIMITED':/PASSABLE|OPEN/.test(raw)?'PASSABLE':'LIMITED';
 const condition=flood?'Flooding · Water level: '+(data.waterLevel??'Not specified'):'Road status: '+(data.roadStatus??data.status??'Not specified')+' · Flooding: '+(data.floodingLevel??'Not specified');
 const detail=String(data.description??data.details??'');
 return {id,name:String(data.roadName??data.name??data.location??(flood?'Flood report':'Road report')),description:[condition,detail].filter(Boolean).join(' · '),status,
 reason:String(data.cause??data.reason??(flood?'Verified flood report':'Verified road update')),lastUpdated,location:String(data.location??data.address??data.roadName??'Location not recorded'),
 latitude:valid(data)?data.latitude:undefined,longitude:valid(data)?data.longitude:undefined,path:incidentRoadPath(data)};
}

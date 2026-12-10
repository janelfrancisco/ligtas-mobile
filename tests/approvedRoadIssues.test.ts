import * as reportOrder from '../src/services/reportOrder';
import ts from 'typescript';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { approvedRoadIssue, incidentRoadPath, affectedReportPath, snapReportPoint } from '../src/services/approvedRoadIssues';
import { ROAD_NETWORK } from '../src/services/roadNetworkData';
import { isPointInBalagtas } from '../src/services/balagtasBoundary';
import { buildMobileMapDocument } from '../src/services/mobileMapDocument';
import * as evacuationCenterMetrics from '../src/services/evacuationCenterMetrics';
import * as reportPresentation from '../src/services/reportPresentation';
const road=ROAD_NETWORK.find(road=>road.name==='Bantayan Street'&&road.coordinates.every(isPointInBalagtas))!;
const pin=road.coordinates[Math.floor(road.coordinates.length/2)];
const saved={type:'road',location:road.name,...pin,matchedRoadId:road.id,roadStatus:'Not Passable',floodingLevel:'Knee Level',cause:'Flooding',description:'Floodwater across the road',verification:'Verified',status:'Verified'};
test('approved road reports get a real nearby road line and the reported issue',()=>{
 const item=approvedRoadIssue('r',saved,'Now');assert.ok(item?.path&&item.path.length>=2);assert.equal(item.status,'NOT PASSABLE');assert.ok(item.description.includes('Knee Level'));assert.equal(item.latitude,pin.latitude);
});
test('pending, rejected and resolved reports never draw active road issues',()=>{
 for(const status of ['Pending','Rejected','Resolved'])assert.equal(approvedRoadIssue('r',{...saved,status,verification:status},'Now'),null);
 assert.equal(approvedRoadIssue('r',{...saved,status:'Resolved'},'Now'),null);
 assert.equal(approvedRoadIssue('r',{...saved,type:'evacuation'},'Now'),null);
});
test('verified point-only flood reports keep their exact pin without inventing a road extent',()=>{
 const item=approvedRoadIssue('f',{...saved,type:'flood',waterLevel:'Waist Deep',roadStatus:undefined},'Now');
 assert.equal(item?.status,'FLOODED');assert.equal(item?.path,undefined);assert.deepEqual(item?.floodPaths,[]);assert.ok(item?.description.includes('Waist Deep'));
});
test('missing or incorrect stored paths are rebuilt from the saved incident pin',()=>{
 const far=[{latitude:14.8,longitude:120.89},{latitude:14.8001,longitude:120.89}];
 const line=incidentRoadPath({...saved,path:far});assert.ok(line);assert.notDeepEqual(line,far);
 assert.equal(incidentRoadPath({...saved,latitude:14.6,longitude:120.98}),undefined);
});
test('long-road highlights are clipped near the incident instead of coloring the whole highway',()=>{
 const point={latitude:pin.latitude,longitude:pin.longitude};
 const long=[{latitude:point.latitude,longitude:point.longitude-0.01},{latitude:point.latitude,longitude:point.longitude+0.01}];
 const path=incidentRoadPath({...point,path:long});assert.ok(path);const length=(path.at(-1)!.longitude-path[0].longitude)*111320*Math.cos(point.latitude*Math.PI/180);
 assert.ok(length<=201);assert.ok(length>1);
});
test('existing verified road mirrors keep their original road status',()=>{
 const item=approvedRoadIssue('legacy',{...saved,type:undefined,status:'Limited Access',roadStatus:undefined},'Now');assert.equal(item?.status,'LIMITED');
});
test('road issue overlays remain available while evacuation centers are shown',()=>{
 const html=buildMobileMapDocument([]);assert.ok(!html.includes("if(data.tab==='roads')data.roads.forEach"));assert.ok(html.includes("road.status==='FLOODED'?'#0284c7'"));assert.ok(html.includes('road.description'));
});


test('the actual mobile listeners add approved lines, deduplicate mirrors and remove withdrawn approvals',()=>{
 const callbacks=new Map<string,Function>();let stopped=0;let visible:any[]=[];
 const source=readFileSync(new URL('../src/services/mapData.ts',import.meta.url),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const exported:any={};
 const firestore={collection:(_:unknown,name:string)=>name,where:()=>({}),query:(name:string)=>name,onSnapshot:(name:string,callback:Function)=>{callbacks.set(name,callback);return()=>{stopped++;};}};
 vm.runInNewContext(code,{exports:exported,require:(name:string)=>{
  if(name.includes('reportOrder'))return reportOrder;
      if(name==='firebase/firestore')return firestore;
  if(name.includes('approvedRoadIssues'))return {approvedRoadIssue};
  if(name.includes('firebase'))return {db:{}};
  if(name.includes('firestoreMappers'))return {timestampText:()=> 'Now'};
  if(name.includes('balagtasLocations'))return {resolveBalagtasCoordinate:()=>null};
  if(name.includes('evacuationCenterMetrics'))return evacuationCenterMetrics;
  if(name.includes('reportPresentation'))return reportPresentation;
  if(name==='./backendOperation')return {};
  throw new Error('Unexpected module '+name);
 }});
 const stop=exported.watchRoads((roads:any[])=>{visible=roads;});
 const document=(data:any)=>({id:'incident',data:()=>data});
 const emit=(name:string,docs:any[],changes:any[]=docs.map(doc=>({type:'added',doc})))=>callbacks.get(name)!({docs,docChanges:()=>changes});
 emit('reports',[]);emit('roadConditions',[]);assert.equal(visible.length,0);
 emit('reports',[document(saved)]);assert.equal(visible.length,1);assert.ok(visible[0].path.length>1);
 emit('roadConditions',[document({...saved,status:'Not Passable'})]);assert.equal(visible.length,1);
 emit('reports',[],[{type:'removed',doc:document(saved)}]);assert.equal(visible.length,0);
 emit('roadConditions',[]);emit('reports',[document({...saved,type:'flood',waterLevel:'Knee Deep'})]);assert.equal(visible[0].status,'FLOODED');
 stop();assert.equal(stopped,2);
});
test('the real map renderer draws issue lines and retains the exact incident pin',()=>{
 const html=buildMobileMapDocument([]);const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];const script=scripts[scripts.length-1]?.[1];assert.ok(script);
 const update=script.slice(script.indexOf('window.updateMap='),script.indexOf('window.clearSelection='));
 const lines:any[]=[];const pins:any[]=[];const labels:string[]=[];
 const layer:any={addTo:()=>layer,bindTooltip:(text:string)=>{labels.push(text);return layer;},on:()=>layer};
 const window:any={};
 vm.runInNewContext(update,{window,records:{clearLayers:()=>undefined},markers:new Map(),roadLines:new Map(),location:null,locateButton:null,highlight:()=>undefined,
 valid:(p:any)=>Number.isFinite(p?.latitude)&&Number.isFinite(p?.longitude),pair:(p:any)=>[p.latitude,p.longitude],title:(text:string)=>text,
 L:{polyline:(path:any,options:any)=>{lines.push({path,options});return layer;},circleMarker:(point:any)=>{pins.push(point);return layer;},latLngBounds:()=>({})}});
 const issue=approvedRoadIssue('r',saved,'Now')!;
 window.updateMap({centers:[],roads:[{...issue,segments:[issue.path]}],currentLocation:null,tab:'evacuation-centers'});
 assert.equal(lines[0].options.color,'#dc2626');assert.equal(pins[0][0],pin.latitude);assert.ok(labels.some(label=>label.includes('Knee Level')));
 const end={latitude:pin.latitude+0.0001,longitude:pin.longitude};
 window.updateMap({centers:[],roads:[{...issue,affectedEnd:end,segments:[[pin,end]]}],currentLocation:null,tab:'roads'});assert.deepEqual(pins.at(-1),[end.latitude,end.longitude]);
});

test('approved A/B extent survives approval without clipping and disappears on resolution',()=>{
 const start=road.coordinates[0],end=road.coordinates.at(-1)!;const path=affectedReportPath(start,end);
 assert.deepEqual(path[0],start);assert.deepEqual(path.at(-1),end);assert.ok(path.length>=road.coordinates.length);
 const report={...saved,...start,type:'flood',affectedStart:start,affectedEnd:end,path};
 assert.deepEqual(approvedRoadIssue('extent',report,'Now')?.path,path);
 assert.equal(approvedRoadIssue('extent',{...report,status:'Resolved'},'Now'),null);
 assert.throws(()=>affectedReportPath(start,{latitude:14.6,longitude:120.98}),/inside/);
});

test('manual pins snap onto the chosen road within 40 metres and leave distant pins alone',()=>{
 const a=road.coordinates[0],b=road.coordinates[1];
 const middle={latitude:(a.latitude+b.latitude)/2,longitude:(a.longitude+b.longitude)/2};
 const requested={latitude:middle.latitude+0.00005,longitude:middle.longitude+0.00005};
 const snapped=snapReportPoint(requested,road.id);assert.ok(snapped);assert.equal(snapped.roadId,road.id);
 assert.notDeepEqual(snapped.point,requested);
 assert.ok(snapReportPoint(snapped.point,road.id));
 assert.equal(snapReportPoint({latitude:14.6,longitude:120.98}),null);
 assert.equal(snapReportPoint(requested,'missing-road'),null);
 const end=snapReportPoint(road.coordinates.at(-1)!,road.id)!;
 const path=affectedReportPath(snapped.point,end.point);assert.deepEqual(path[0],snapped.point);assert.deepEqual(path.at(-1),end.point);
});

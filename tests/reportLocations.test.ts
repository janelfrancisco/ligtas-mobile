import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hasReportPoint, localPinAddress, reportLocationInput, localLocationSuggestions, photonSuggestions, mergeLocationSuggestions, pinnedLocation, reverseReportLocation, searchBounds, searchReportLocations } from '../src/services/reportLocations';
import { reportPickerScript } from '../src/services/reportPickerScript';
import { buildMobileMapDocument } from '../src/services/mobileMapDocument';
import { BALAGTAS_BOUNDARY } from '../src/services/balagtasBoundary';
import vm from 'node:vm';
const point = { latitude: 14.8187, longitude: 120.9054 };
const feature = (coordinates = [point.longitude, point.latitude], props = {}) => ({ geometry: { type: 'Point', coordinates }, properties: { name: 'Test landmark', countrycode: 'PH', osm_type: 'N', osm_id: 1, ...props } });
test('only finite coordinates inside the municipality can be submitted', () => {
 assert.equal(hasReportPoint({ address: 'Balagtas', ...point }), true);
 for (const p of [{ latitude: 14.6, longitude: 120.98 }, { latitude: NaN, longitude: 120.9 }, { latitude: 100, longitude: 120 }]) assert.equal(hasReportPoint({ address: 'Balagtas', ...p }), false);
 assert.equal(hasReportPoint({ address: 'Manually edited address' }), false);
});
test('named local streets have actual road coordinates and preserve road identifiers', () => {
 const result = localLocationSuggestions('Bantayan'); assert.ok(result.length);
 assert.ok(result.every(item => hasReportPoint(item) && item.id === item.selectedRoadId));
 assert.ok(localLocationSuggestions('McArthur').length);
 assert.ok(localLocationSuggestions('Borol').length <= 18);
 assert.equal(localLocationSuggestions('x').length, 0);
});
test('online suggestions exclude nearby municipalities, malformed points and wrong countries', () => {
 const results = photonSuggestions({ features: [feature(), feature([120.98,14.6]), feature([point.longitude,point.latitude], { countrycode: 'US' }), { geometry: {} }] });
 assert.equal(results.length, 1); assert.equal(results[0].latitude, point.latitude);
 assert.ok(results[0].address.endsWith('Balagtas, Bulacan'));
 assert.equal(photonSuggestions(null).length, 0);
});
test('precise places rank before broad areas, and results stay bounded and deduplicated', () => {
 const places = photonSuggestions({ features: [feature(), feature([point.longitude,point.latitude], { osm_id: 2, name: 'Borol reference area', osm_value: 'village' })] });
 const local = localLocationSuggestions('Bantayan');
 const results = mergeLocationSuggestions(local, places.concat(places));
 assert.equal(results[0].kind, 'Place'); assert.equal(results.at(-1)?.kind, 'Area');
 assert.equal(new Set(results.map(item=>item.id)).size, results.length);
 assert.ok(searchBounds[0] < point.longitude && searchBounds[2] > point.longitude);
});
test('manual pin address fallback preserves full coordinates and clears old road selection', () => {
 const pin = pinnedLocation(point); assert.equal(pin.latitude, point.latitude); assert.equal(pin.selectedRoadId, undefined);
 assert.ok(pin.address.includes('14.818700'));
});
test('reverse lookup keeps the chosen pin instead of snapping to the nearest feature', async () => {
 const original = global.fetch;
 global.fetch = async () => new Response(JSON.stringify({ features: [feature([point.longitude+0.0001,point.latitude])] }));
 try { const result = await reverseReportLocation(point); assert.equal(result.longitude,point.longitude); assert.ok(result.address.startsWith('Near ')); }
 finally { global.fetch = original; }
});
test('forward search restricts the provider to Balagtas and caches repeated queries', async () => {
 const original = global.fetch; let count=0; let url='';
 global.fetch = async input => { count++; url=String(input); return new Response(JSON.stringify({features:[feature()]})); };
 try { await searchReportLocations('unique-test-landmark'); await searchReportLocations('unique-test-landmark'); assert.equal(count,1); assert.ok(new URL(url).searchParams.has('bbox')); }
 finally { global.fetch=original; }
});
test('picker follows selected coordinates, accepts drag/tap and rejects outside points', () => {
 const handlers: Record<string,Function> = {}; const messages: any[]=[]; let saved: number[]=[]; let framed: number[]=[];
 const marker: any = { bindTooltip:()=>marker, addTo:()=>marker,on:(name:string,fn:Function)=>{handlers[name]=fn;return marker;},setLatLng:(p:number[])=>{saved=p;return marker;},getLatLng:()=>({lat:14.6,lng:120.98}) };
 const window: any = { parent:{},addEventListener:()=>undefined };
 vm.runInNewContext(reportPickerScript,{window,boundary:BALAGTAS_BOUNDARY.map(p=>[p.latitude,p.longitude]),valid:(p:any)=>Number.isFinite(p?.latitude)&&Number.isFinite(p?.longitude),pair:(p:any)=>[p.latitude,p.longitude],map:{on:(name:string,fn:Function)=>{handlers[name]=fn;},setView:(p:number[])=>{framed=p;},removeLayer:()=>undefined},L:{marker:()=>marker,divIcon:()=>({})},send:(message:any)=>messages.push(message)});
 window.setReportPoint(point); assert.equal(framed[0],point.latitude);
 handlers.click({latlng:{lat:point.latitude+0.0001,lng:point.longitude}}); assert.equal(messages.at(-1).type,'report-point');
 handlers.dragend(); assert.equal(messages.at(-1).type,'location-outside'); assert.equal(saved[0],point.latitude+0.0001);
 window.setReportPoint(null);
 const html=buildMobileMapDocument(BALAGTAS_BOUNDARY,{reportPicker:true});
 const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
 const script = scripts[scripts.length - 1]?.[1]; assert.ok(script); assert.doesNotThrow(() => new Function(script));
});

test('both report types receive the selected address and coordinates as one payload', () => {
 const location={ address:'Bantayan Street, Balagtas, Bulacan', ...point, selectedRoadId:'way/24578139' };
 assert.deepEqual(reportLocationInput(location), { location:location.address, ...point, selectedRoadId:location.selectedRoadId });
 assert.throws(()=>reportLocationInput({address:'Changed text after selection'}), /Select a location/);
 const adjusted=reportLocationInput(pinnedLocation(point)); assert.equal(adjusted.selectedRoadId,undefined); assert.equal(adjusted.longitude,point.longitude);
});

test('multiple segments of one named street produce one manageable suggestion', () => {
 const local=localLocationSuggestions('Bantayan');
 const results=mergeLocationSuggestions(local,[]);
 assert.equal(results.length,1);
});

test('offline pin lookup describes a nearby saved street without moving the incident', async () => {
 const suggestion=localLocationSuggestions('Bantayan')[0];
 const address=localPinAddress(suggestion); assert.ok(address.address.includes('Bantayan')); assert.equal(address.latitude,suggestion.latitude);
 const original=global.fetch; global.fetch=async()=>{throw new Error('offline');};
 try { const result=await reverseReportLocation(suggestion); assert.ok(result.address.includes('Bantayan')); assert.equal(result.longitude,suggestion.longitude); }
 finally {global.fetch=original;}
});

test('two pins save exact endpoints and reject invalid or identical endpoints', () => {
 const end={latitude:point.latitude+0.001,longitude:point.longitude};
 const result=reportLocationInput({address:'Affected flood stretch',...point,endPoint:end});
 assert.deepEqual(result.affectedStart,point);assert.deepEqual(result.affectedEnd,end);
 assert.deepEqual(result.path?.[0],point);assert.deepEqual(result.path?.at(-1),end);
 assert.throws(()=>reportLocationInput({address:'Flood',...point,endPoint:point}),/distinct/);
 assert.throws(()=>reportLocationInput({address:'Flood',...point,endPoint:{latitude:14.6,longitude:120.98}}),/distinct/);
});

test('two-pin bridge keeps A/B distinct, draws extent and restores an outside drag', () => {
 const messages:any[]=[];const markers:any[]=[];let click:Function=()=>{};let line:any;
 const end={latitude:point.latitude+0.001,longitude:point.longitude};
 const window:any={parent:{},addEventListener:()=>{}};
 const L:any={divIcon:()=>({}),latLngBounds:(p:any)=>p,polyline:(p:any)=>{line=p;return {addTo:()=>({})};},marker:(p:any)=>{
  const handlers:any={};const marker:any={position:p,addTo:()=>marker,bindTooltip:()=>marker,on:(name:string,fn:Function)=>{handlers[name]=fn;return marker;},setLatLng:(next:any)=>{marker.position=next;return marker;},getLatLng:()=>({lat:marker.position[0],lng:marker.position[1]}),handlers};markers.push(marker);return marker;
 }};
 vm.runInNewContext(reportPickerScript,{window,L,boundary:BALAGTAS_BOUNDARY.map(p=>[p.latitude,p.longitude]),valid:(p:any)=>Number.isFinite(p?.latitude)&&Number.isFinite(p?.longitude),pair:(p:any)=>[p.latitude,p.longitude],map:{on:(_:any,fn:Function)=>{click=fn;},setView:()=>{},fitBounds:()=>{},removeLayer:()=>{}},send:(m:any)=>messages.push(m)});
 window.setReportPoint({...point,endPoint:end,activeEndpoint:'B'});
 assert.equal(markers.length,2);assert.equal(line.length,2);
 click({latlng:{lat:end.latitude+0.0001,lng:end.longitude}});assert.equal(messages.at(-1).endpoint,'B');
 markers[0].position=[14.6,120.98];markers[0].handlers.dragend();assert.equal(messages.at(-1).type,'location-outside');assert.equal(markers[0].position[0],end.latitude);
 markers[1].position=[point.latitude+0.0001,point.longitude];markers[1].handlers.dragend();assert.equal(messages.at(-1).endpoint,'A');
});

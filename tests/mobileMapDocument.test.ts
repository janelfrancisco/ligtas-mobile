import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { buildMobileMapDocument, mapScriptData } from '../src/services/mobileMapDocument';

test('emergency map credits can move to the top left while other maps keep their placement', () => {
 const regular = buildMobileMapDocument([]);
 const emergency = buildMobileMapDocument([], {evacuationCenterMap:true, creditsPosition:'topleft'});
 assert.ok(regular.includes("L.control.attribution({position:'bottomright'"));
 assert.ok(emergency.includes("L.control.attribution({position:'topleft'"));
 assert.ok(emergency.includes('Show map provider credits'));
 assert.ok(emergency.includes('https://www.openstreetmap.org/copyright'));
});
test('map data cannot break out of its script when a record contains HTML', () => {
 const input = { name: '</script><script>bad()</script>', id: 'road-1' };
 const serialized = mapScriptData(input);
 assert.ok(!serialized.includes('<')); assert.deepEqual(JSON.parse(serialized), input);
});
test('street map HTML is self-contained and its startup script parses', () => {
 const html = buildMobileMapDocument([{ latitude:14.8,longitude:120.9 },{latitude:14.81,longitude:120.9},{latitude:14.8,longitude:120.91}]);
 const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(match => match[1]);
 assert.equal(scripts.length,4);
 for (const script of scripts) assert.doesNotThrow(() => new Function(script));
 assert.ok(!html.includes('<script src='));
});

test('evacuation center map bounds and boundary filter are scoped away from other maps', () => {
 const boundary = [{latitude:14.8,longitude:120.9},{latitude:14.81,longitude:120.9},{latitude:14.8,longitude:120.91}];
 const regularHtml = buildMobileMapDocument(boundary);
 const evacuationHtml = buildMobileMapDocument(boundary, {evacuationCenterMap:true});
 const evacuationAliasHtml = buildMobileMapDocument(boundary, {evacuationCenterOnly:true});
 assert.equal(evacuationAliasHtml, evacuationHtml);
 const regularStartup = [...regularHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)![1];
 const evacuationStartup = [...evacuationHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)![1];
 assert.ok(regularStartup.includes('minZoom:11'));
 assert.ok(regularStartup.includes('maxBounds:[[-85,-180],[85,180]]'));
 assert.ok(evacuationStartup.includes('minZoom:12.5'));
 assert.ok(evacuationStartup.includes('maxBounds:[[14.795,120.894],[14.815,120.916]]'));
 assert.ok(evacuationStartup.includes('if(!valid(center)||(true&&!insideBoundary(center)))return'));
 assert.ok(evacuationStartup.includes('(!true||insideBoundary(data.currentLocation))'));

 const checker = evacuationStartup.slice(evacuationStartup.indexOf('function valid(p)'), evacuationStartup.indexOf('function title(text)'));
 const checks = vm.runInNewContext(`(()=>{const boundary=[[14.8,120.9],[14.81,120.9],[14.8,120.91]];${checker};return [insideBoundary({latitude:14.802,longitude:120.902}),insideBoundary({latitude:14.88,longitude:120.9})]})()`);
 assert.deepEqual(Array.from(checks), [true,false]);
});

test('outside shading uses an opaque gray world ring with the exact boundary as a transparent hole', () => {
 const boundary = [{latitude:14.8,longitude:120.9},{latitude:14.81,longitude:120.9},{latitude:14.8,longitude:120.91}];
 const html = buildMobileMapDocument(boundary);
 const startup = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)![1];
 let captured: { rings: number[][][]; options: Record<string, unknown> } | undefined;
 const map = {createPane: () => ({style:{}}), fitBounds: () => undefined};
 const layer = {addTo: () => undefined};
 const L = {
  map: () => map, control: {attribution: () => layer}, latLngBounds: () => ({}),
  polygon: (rings: number[][][], options: Record<string, unknown>) => {captured={rings,options};return layer;},
  polyline: () => layer,
 };
 // Execute the actual boundary setup, stopping before tile/network initialization.
 vm.runInNewContext(startup.slice(0,startup.indexOf('const notice='))+'})();', {L});
 assert.ok(captured);
 assert.equal(captured.options.fillRule,'evenodd');
 assert.equal(captured.options.fillColor,'#d6dad6');
 assert.equal(captured.options.fillOpacity,1);
 assert.equal(captured.options.interactive,false);
 assert.deepEqual(JSON.parse(JSON.stringify(captured.rings)), [
  [[-85,-180],[-85,180],[85,180],[85,-180]],
  boundary.map(p => [p.latitude,p.longitude]),
 ]);
});

function basemapHarness() {
 const html=buildMobileMapDocument([{latitude:14.8,longitude:120.9}]);
 const startup=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)![1];
 const section=startup.slice(startup.indexOf('const notice='),startup.indexOf('const records='));
 const handlers: Record<string, () => void>={};
 const tileHandlers: Record<string, () => void>={};
 const removed: unknown[]=[];
 const paints: unknown[][]=[];
 const messages: {type:string;basemap?:string}[]=[];
 const notice={hidden:false,textContent:'',appendChild:()=>undefined};
 const gl={on:(name:string,callback:()=>void)=>{handlers[name]=callback;},once:(name:string,callback:()=>void)=>{handlers[name]=callback;},getLayer:()=>true,getStyle:()=>({layers:[{id:'background',type:'background',paint:{}},{id:'water',type:'fill',paint:{'fill-color':'#fff'}},{id:'road',type:'line',paint:{'line-color':'#fff'}},{id:'place_label',type:'symbol',paint:{'text-color':'#000'}}]}),setPaintProperty:(...args:unknown[])=>paints.push(args)};
 const vector={addTo:()=>vector,getMaplibreMap:()=>gl,onRemove:()=>{throw new Error('WebGL initialization was incomplete');}};
 const raster={addTo:()=>raster,on:(name:string,callback:()=>void)=>{tileHandlers[name]=callback;}};
 let style='';let rasterStarts=0;
 const context={
  document:{getElementById:()=>notice,createElement:()=>({textContent:'',onclick:undefined})},
  window:{ReactNativeWebView:{postMessage:(message:string)=>messages.push(JSON.parse(message))}},
  map:{removeLayer:(layer:unknown)=>{(layer as {onRemove?:()=>void}).onRemove?.();removed.push(layer);},attributionControl:{addAttribution:()=>undefined,removeAttribution:()=>undefined}},
  L:{tileLayer:()=>{rasterStarts++;return raster;}},
  MaplibreGLLeaflet:{maplibreGL:(options:{style:string})=>{style=options.style;return vector;}},
  setTimeout:()=>undefined,
 };
 vm.runInNewContext(section,context);
 return {handlers,tileHandlers,notice,removed,paints,messages,context,vector,raster,style,rasterStarts:()=>rasterStarts};
}
test('modern streets are the default and use the reference dark palette after style load',()=>{
 const state=basemapHarness();
 assert.equal(state.style,'https://tiles.openfreemap.org/styles/liberty');
 assert.equal(state.rasterStarts(),0);
 state.handlers['style.load']();
 assert.ok(state.paints.some(args=>args[0]==='background'&&args[2]==='#18384a'));
 assert.ok(state.paints.some(args=>args[0]==='water'&&args[2]==='#102939'));
 state.handlers.load();
 assert.equal(state.notice.hidden,true);
 assert.equal(state.messages.at(-1)?.basemap,'modern');
});
test('failed modern startup falls back, ignores its late load event, and supports retry',()=>{
 const state=basemapHarness();
 state.handlers.error();
 assert.ok(state.removed.includes(state.vector));
 assert.equal(state.rasterStarts(),1);
 state.handlers.load();
 assert.equal(state.notice.hidden,false);
 state.tileHandlers.tileload();
 assert.equal(state.messages.at(-1)?.basemap,'standard');
 vm.runInNewContext('startModern()',state.context);
 assert.ok(state.removed.includes(state.raster));
 state.handlers.load();
 assert.equal(state.messages.at(-1)?.basemap,'modern');
});

test('unavailable and full centers remain on the map with distinct marker colors', () => {
  const html = buildMobileMapDocument([]);
  const startup = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)![1];
  const renderCenters = startup.split('\n').find(line => line.startsWith("if(data.tab==='evacuation-centers')"))!;
  const icons: string[] = [];
  const tooltips: string[] = [];
  const marker = { addTo: () => marker, bindTooltip: (text: string) => { tooltips.push(text); return marker; }, on: () => marker };
  vm.runInNewContext(renderCenters, {
    data: { tab:'evacuation-centers', centers:['OPEN','FULL','UNAVAILABLE'].map(status => ({ id:status, status, name:status, occupancy:'0/100', latitude:14.81, longitude:120.9 })) },
    valid: () => true, insideBoundary: () => true, pair: () => [14.81,120.9],
    title: (text: string) => text, markers: new Map(), records: {},
    L: { divIcon: (options: {html:string}) => { icons.push(options.html); return options; }, marker: () => marker },
  });
  assert.equal(icons.length, 3);
  assert.ok(icons[1].includes('center-pin full'));
  assert.ok(icons[2].includes('center-pin closed'));
  assert.ok(tooltips[2].includes('Unavailable'));
});

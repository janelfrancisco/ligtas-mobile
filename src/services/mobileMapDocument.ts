import { reportPickerScript } from './reportPickerScript';
import assets from '../assets/map/leaflet.json';
import modernAssets from '../assets/map/modern-map.json';
import type { Coordinate } from './floodCoverage';
export type MapPoint = { latitude: number; longitude: number };
export type StreetMapData = { centers: { id: string; displayId?: string; name: string; status: string; occupancy: string; latitude?: number; longitude?: number }[]; roads: { id: string; name: string; status: string; description?: string; location?: string; affectedEnd?: MapPoint; latitude?: number; longitude?: number; segments: MapPoint[][]; floodPaths?: Coordinate[][]; roadId?: string; roadName?: string; waterLevel?: string; createdAt?: number; reportId?: string; reporter?: string; barangay?: string; severity?: string; reviewStatus?: string; reportedAt?: string; photos?: string[] }[]; currentLocation: MapPoint | null; tab: string };
export function mapScriptData(value: unknown) { return JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029'); }
export function buildMobileMapDocument(boundary: MapPoint[], options: { creditsPosition?: 'topleft' | 'bottomright'; reportPicker?: boolean; evacuationCenterMap?: boolean; evacuationCenterOnly?: boolean } = {}) {
  const latitudes = boundary.map(point => point.latitude);
  const longitudes = boundary.map(point => point.longitude);
  const rounded = (value: number) => Number(value.toFixed(6));
  const evacuationCenterMap = options.evacuationCenterMap === true || options.evacuationCenterOnly === true;
  const mapBounds = evacuationCenterMap && boundary.length
    ? [[rounded(Math.min(...latitudes) - 0.005), rounded(Math.min(...longitudes) - 0.006)], [rounded(Math.max(...latitudes) + 0.005), rounded(Math.max(...longitudes) + 0.006)]]
    : [[-85, -180], [85, 180]];
  const evacuationOnly = evacuationCenterMap ? 'true' : 'false';
  return '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><meta name="referrer" content="strict-origin-when-cross-origin"><style>' + assets.css + modernAssets.css + `
${options.creditsPosition === 'topleft' ? '.leaflet-top.leaflet-left .leaflet-control-attribution{margin-top:16px;margin-left:16px}' : ''}
${options.reportPicker ? '.leaflet-bottom.leaflet-right{bottom:0!important}#notice{bottom:42px!important;font-size:11px!important}' : ''}
html,body,#map{height:100%;width:100%;padding:0;margin:0;background:#edf2f5}body{font-family:Arial,sans-serif}#notice{position:absolute;bottom:115px;left:10px;right:10px;z-index:1000;background:white;padding:10px;border-radius:8px;font-size:13px;box-shadow:0 1px 6px #5555}#notice[hidden]{display:none}#notice button{padding:7px;margin-left:5px}.house-pin{display:block;position:relative;width:36px;height:44px}.house-pin::after{content:"";position:absolute;bottom:0;left:12px;width:12px;height:12px;background:#2563eb;transform:rotate(45deg);border-right:3px solid white;border-bottom:3px solid white;z-index:-1}.center-pin{background:#2563eb;color:white;width:30px;height:30px;border:3px solid white;border-radius:50%;box-shadow:0 1px 5px #3338;display:grid;place-items:center;font-size:20px}.leaflet-bottom.leaflet-right{bottom:108px}.leaflet-control-attribution{max-width:210px;font-size:11px!important;background:#fffffff2!important;border-radius:10px;padding:0!important;box-shadow:0 1px 5px #142b4420}.map-credits summary{cursor:pointer;padding:9px 11px;min-height:24px;display:flex;align-items:center;color:#475569;font-weight:600;list-style:none}.map-credits summary::-webkit-details-marker{display:none}.map-credits summary{justify-content:center;min-width:24px;font-size:18px}.map-credits summary:focus-visible{outline:2px solid #2563eb;border-radius:10px}.map-credits-body{padding:0 11px 10px;line-height:1.6}.map-credits-body a{color:#1d4ed8}.fit-control{display:block;min-height:44px;min-width:44px;background:white;color:#1e3a5f;border:1px solid #dbe3ed;padding:10px 12px;border-radius:12px;cursor:pointer;font-size:13px;font-weight:600;box-shadow:0 2px 8px #142b4420;margin-top:8px}.fit-control:disabled{color:#64748b;cursor:default;background:#f8fafc}.fit-control:focus-visible{outline:3px solid #2563eb}.leaflet-bar{border:1px solid #dbe3ed!important;border-radius:12px!important;overflow:hidden;box-shadow:0 2px 8px #142b4420!important}.leaflet-bar a{width:42px!important;height:42px!important;line-height:42px!important;color:#1e3a5f!important}.house-pin.full::after,.center-pin.full{background:#dc2626}.house-pin.closed::after{background:#64748b}.center-pin.closed{background:#64748b}.center-pin.selected{outline:4px solid #93c5fd;box-shadow:0 0 0 7px #2563eb30}.leaflet-tooltip{border:0;border-radius:8px;padding:8px 10px;color:#183153;box-shadow:0 2px 8px #142b4420;box-sizing:border-box;width:max-content;max-width:min(200px,calc(100vw - 48px));white-space:normal;overflow-wrap:anywhere;font-size:13px;line-height:1.4;text-align:left}.leaflet-tooltip strong{display:block;white-space:normal;overflow-wrap:anywhere}.map-buttons{margin-bottom:110px!important}
.flood-group{color:#142b44;font-size:13px;min-width:0;overflow-wrap:anywhere}
.flood-group-header{display:flex;align-items:flex-start;justify-content:space-between;gap:8px;padding-bottom:8px}
.flood-group-header h3{font-size:15px;line-height:1.35;margin:0}
.flood-group-count{flex-shrink:0;padding:3px 8px;border-radius:12px;background:#e0f2fe;color:#075985;font-size:11px;font-weight:700}
.flood-group p{margin:0 0 5px;color:#475569}
.flood-group details{border-top:1px solid #dbe4ee;margin-top:9px}
.flood-group summary{padding:8px 0;color:#1d4ed8;font-weight:700;cursor:pointer}
.flood-group-row{box-sizing:border-box;display:flex;gap:8px;min-height:44px;width:100%;align-items:center;justify-content:space-between;text-align:left;border:0;border-top:1px solid #e2e8f0;background:white;color:#142b44;padding:7px 2px;font:inherit;cursor:pointer}
.flood-group-row:focus-visible,.flood-group summary:focus-visible{outline:2px solid #2563eb;outline-offset:-2px}
.flood-group-row small{display:block;color:#475569;font-size:11px}
.flood-group-depth{color:#075985;font-weight:600;text-align:right}
.flood-group-pin{font-weight:700;font-size:16px;background:#0284c7;box-sizing:border-box;width:32px;height:32px}
</style></head><body><div id="map" aria-label="Balagtas street map"></div><div id="notice" role="status">Loading Balagtas streets…</div><script>` + assets.js + '</script><script>' + modernAssets.js + '</script><script>' + modernAssets.adapter + `</script><script>
(function(){
const boundary=` + mapScriptData(boundary.map(p => [p.latitude,p.longitude])) + `;
const map=L.map('map',{minZoom:${evacuationCenterMap ? 12.5 : 11},maxZoom:19,attributionControl:false,zoomControl:${options.reportPicker ? 'true' : 'false'},maxBounds:${mapScriptData(mapBounds)},maxBoundsViscosity:1});
L.control.attribution({position:'${options.creditsPosition === 'topleft' ? 'topleft' : 'bottomright'}',prefix:false}).addTo(map);
const bounds=L.latLngBounds(boundary);map.fitBounds(bounds,{paddingTopLeft:[24,30],paddingBottomRight:[24,${options.reportPicker ? '24' : '120'}]});
// An even-odd hole keeps the municipality transparent while shading its surroundings.
const maskPane=map.createPane('outsideBoundary');maskPane.style.zIndex='650';maskPane.style.pointerEvents='none';
const outlinePane=map.createPane('boundaryOutline');outlinePane.style.zIndex='651';outlinePane.style.pointerEvents='none';
L.polygon([[[-85,-180],[-85,180],[85,180],[85,-180]],boundary],{pane:'outsideBoundary',stroke:false,fillColor:'#d6dad6',fillOpacity:1,fillRule:'evenodd',interactive:false}).addTo(map);
L.polyline(boundary.concat([boundary[0]]),{pane:'boundaryOutline',color:'#2563eb',weight:2,interactive:false}).addTo(map);
const notice=document.getElementById('notice');let loaded=false;let tiles=null;let vectorLayer=null;let attempt=0;
// Preserve provider credits behind a small, keyboard-accessible disclosure on mobile.
const attribution=map.attributionControl;
if(attribution&&attribution._update){const update=attribution._update;attribution._update=function(){const container=this.getContainer();const wasOpen=Boolean(container.querySelector('details')?.open);update.call(this);if(!container.innerHTML)return;const content=container.innerHTML;const details=document.createElement('details');details.className='map-credits';details.open=wasOpen;const summary=document.createElement('summary');summary.textContent='ⓘ';summary.setAttribute('aria-label','Show map provider credits');const body=document.createElement('div');body.className='map-credits-body';body.innerHTML=content;details.appendChild(summary);details.appendChild(body);container.replaceChildren(details);};attribution._update();}
const send=function(value){if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(JSON.stringify(value));};
const modernAttribution='<a href="https://openfreemap.org/">OpenFreeMap</a> · © <a href="https://openmaptiles.org/">OpenMapTiles</a> · © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
function failed(){if(loaded)return;notice.hidden=false;notice.textContent='Street tiles could not load. Check your connection. ';const retry=document.createElement('button');retry.textContent='Retry map';retry.onclick=startModern;notice.appendChild(retry);send({type:'tile-error'});}
function removeVector(){if(!vectorLayer)return;const previous=vectorLayer;vectorLayer=null;// Leaflet must finish removing its event listeners even if WebGL startup was incomplete.
const onRemove=previous.onRemove;previous.onRemove=function(layerMap){try{onRemove.call(this,layerMap);}catch{/* The adapter may not have created its GL instance yet. */}};map.removeLayer(previous);if(map.attributionControl)map.attributionControl.removeAttribution(modernAttribution);}
function standardMap(token){if(token!==attempt)return;removeVector();notice.hidden=false;notice.textContent='Using standard map. Modern streets could not load. ';const retry=document.createElement('button');retry.textContent='Retry modern map';retry.onclick=startModern;notice.appendChild(retry);
 tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,noWrap:true,attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',keepBuffer:2}).addTo(map);
 tiles.on('tileload',function(){if(token!==attempt)return;loaded=true;send({type:'tiles-visible',basemap:'standard'});});tiles.on('tileerror',function(){if(token===attempt)failed();});setTimeout(function(){if(token===attempt)failed();},15000);
}
function softenStyle(gl){
 gl.getStyle().layers.forEach(function(layer){
  const id=layer.id;const paint=layer.paint||{};
  if(layer.type==='background')gl.setPaintProperty(id,'background-color','#18384a');
  if(layer.type==='fill'&&paint['fill-color']!==undefined)gl.setPaintProperty(id,'fill-color',/water/.test(id)?'#102939':/park|wood|grass/.test(id)?'#19453f':/building/.test(id)?'#254554':'#18384a');
  if(layer.type==='line'&&paint['line-color']!==undefined)gl.setPaintProperty(id,'line-color',/water/.test(id)?'#102939':/casing/.test(id)?'#102939':/motorway|trunk/.test(id)?'#647d88':'#355666');
  if(layer.type==='symbol'&&paint['text-color']!==undefined)gl.setPaintProperty(id,'text-color','#c4d1d9');
  if(layer.type==='symbol'&&paint['text-halo-color']!==undefined)gl.setPaintProperty(id,'text-halo-color','#142b3a');
 });
}
function startModern(){
 const token=++attempt;loaded=false;if(tiles){map.removeLayer(tiles);tiles=null;}removeVector();notice.hidden=false;notice.textContent='Loading modern Balagtas streets…';
 try{
  vectorLayer=MaplibreGLLeaflet.maplibreGL({style:'https://tiles.openfreemap.org/styles/liberty',interactive:false,renderWorldCopies:false,pane:'tilePane',attributionControl:false});vectorLayer.addTo(map);
  const gl=vectorLayer.getMaplibreMap();
  if(map.attributionControl)map.attributionControl.addAttribution(modernAttribution);
  gl.on('style.load',function(){if(token===attempt&&vectorLayer&&${options.reportPicker ? 'false' : 'true'})softenStyle(gl);});
  gl.once('load',function(){if(token!==attempt||!vectorLayer)return;loaded=true;notice.hidden=true;send({type:'tiles-visible',basemap:'modern'});});
  gl.on('error',function(){if(token===attempt&&!loaded&&vectorLayer)standardMap(token);});
  gl.on('webglcontextlost',function(){if(token===attempt&&vectorLayer){loaded=false;standardMap(token);}});
  setTimeout(function(){if(token===attempt&&!loaded&&vectorLayer)standardMap(token);},20000);
 }catch{standardMap(token);}
}
startModern();
const records=L.layerGroup().addTo(map);const markers=new Map();let location=null;let selectedKey=null;const roadLines=new Map();let locateButton=null;
function highlight(){markers.forEach(function(marker,key){if(!marker.getElement)return;const pin=marker.getElement()?.querySelector('.center-pin');if(pin)pin.classList.toggle('selected',key===selectedKey);});const chosen=roadLines.get(selectedKey);new Set(roadLines.values()).forEach(function(lines){lines.forEach(function(line){line.setStyle({weight:lines===chosen?8:5,opacity:lines===chosen?1:0.85});});});}
function valid(p){return p&&Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180;}
function pair(p){return [p.latitude,p.longitude];}
function insideBoundary(point){if(!valid(point))return false;let inside=false;for(let i=0,j=boundary.length-1;i<boundary.length;j=i++){const a=boundary[i],b=boundary[j];if((a[0]>point.latitude)!==(b[0]>point.latitude)&&point.longitude<(b[1]-a[1])*(point.latitude-a[0])/(b[0]-a[0])+a[1])inside=!inside;}return inside;}
function title(text){const node=document.createElement('strong');node.textContent=text;return node;}
window.updateMap=function(data){records.clearLayers();markers.clear();roadLines.clear();location=null;
if(data.currentLocation&&valid(data.currentLocation)&&(!${evacuationOnly}||insideBoundary(data.currentLocation))){location=pair(data.currentLocation);L.circleMarker(location,{radius:7,color:'white',weight:3,fillColor:'#2563eb',fillOpacity:1}).bindTooltip('You are here').addTo(records);}
if(locateButton){locateButton.disabled=!location;locateButton.textContent=location?'My location':'Location unavailable';}
if(data.tab==='evacuation-centers')data.centers.forEach(function(center){if(!valid(center)||(${evacuationOnly}&&!insideBoundary(center)))return;const state=center.status==='FULL'?'full':(center.status==='CLOSED'||center.status==='UNAVAILABLE')?'closed':'';const icon=L.divIcon({className:'',html:'<span class="house-pin '+state+'"><span class="center-pin '+state+'">⌂</span></span>',iconSize:[36,36],iconAnchor:[18,18]});const marker=L.marker(pair(center),{icon:icon,title:center.name}).addTo(records).bindTooltip(title(center.name+' · '+(center.displayId||center.id)+' · '+(center.status==='CLOSED'||center.status==='UNAVAILABLE'?'Unavailable':center.status==='FULL'?'Full':center.status)+' · '+center.occupancy));marker.on('click',function(){selectedKey='center:'+center.id;highlight();send({type:'center',id:center.id});});markers.set('center:'+center.id,marker);});
const groupedFloodIds=new Set();
(data.floodGroups||[]).forEach(function(group){
const reports=group.reports;const first=reports[0];const popup=document.createElement('div');popup.className='flood-group';
const header=document.createElement('header');header.className='flood-group-header';
const heading=document.createElement('h3');heading.textContent=first.roadName||first.name;header.appendChild(heading);
const count=document.createElement('span');count.className='flood-group-count';count.textContent=reports.length+' active reports';header.appendChild(count);popup.appendChild(header);
const summary=document.createElement('p');summary.textContent='Highest reported water level: '+(group.highestWaterLevel||'Not recorded');popup.appendChild(summary);
const latest=document.createElement('p');latest.textContent='Latest submission: '+(first.reportedAt||'Time not recorded');popup.appendChild(latest);
const details=document.createElement('details');details.open=true;
const disclosure=document.createElement('summary');disclosure.textContent='Individual reports';details.appendChild(disclosure);popup.appendChild(details);
reports.forEach(function(road){
  groupedFloodIds.add(road.id);
  const id=road.reportId||road.id;const button=document.createElement('button');button.type='button';button.className='flood-group-row';
  button.setAttribute('aria-label','Open report '+id);
  const info=document.createElement('span');info.appendChild(title(id));
  const time=document.createElement('small');time.textContent=road.reportedAt||'Time not recorded';info.appendChild(time);button.appendChild(info);
  const depth=document.createElement('span');depth.className='flood-group-depth';depth.textContent=road.waterLevel||'Not recorded';button.appendChild(depth);
  button.onclick=function(){map.closePopup();send({type:'road',id:road.id});};details.appendChild(button);
});
const viewport=map.getSize();
const popupOptions={maxHeight:Math.max(60,Math.min(240,viewport.y-232)),maxWidth:Math.min(300,viewport.x-60),minWidth:144,autoPanPaddingTopLeft:[12,114],autoPanPaddingBottomRight:[12,74]};
const select=function(){selectedKey='road:'+first.id;highlight();};
const icon=L.divIcon({className:'',html:'<span class="center-pin flood-group-pin">'+reports.length+'</span>',iconSize:[32,32],iconAnchor:[16,16]});
L.marker(group.position,{icon:icon,title:reports.length+' overlapping flood reports'}).addTo(records).bindPopup(popup,popupOptions).on('click',select);
const lines=group.paths.length?[L.polyline(group.paths,{color:'#0284c7',weight:5,opacity:0.85,smoothFactor:0}).addTo(records).bindPopup(popup,popupOptions).on('click',select)]:[];
const bounds=L.latLngBounds(group.paths.length?group.paths.flat():[group.position]);
reports.forEach(function(road){const key='road:'+road.id;markers.set(key,bounds);roadLines.set(key,lines);});
});
data.roads.forEach(function(road){if(groupedFloodIds.has(road.id))return;const lines=[];const paths=road.segments.filter(function(path){return path.length>1&&path.every(valid);});paths.forEach(function(path){const line=L.polyline(path.map(pair),{color:road.status==='FLOODED'?'#0284c7':road.status==='PASSABLE'?'#16a34a':road.status==='LIMITED'?'#f59e0b':'#dc2626',weight:5,opacity:0.85,...(road.status==='FLOODED'?{smoothFactor:0}:{})}).addTo(records).bindTooltip(title(road.name+' · '+road.status+(road.description?' · '+road.description:'')));lines.push(line);line.on('click',function(){selectedKey='road:'+road.id;highlight();send({type:'road',id:road.id});});});if(valid(road)&&(road.status!=='FLOODED'||!paths.length)){const pin=L.circleMarker(pair(road),{radius:5,color:'white',weight:2,fillColor:road.status==='FLOODED'?'#0284c7':'#334155',fillOpacity:1}).addTo(records).bindTooltip(title(road.name+' · '+road.status+(road.description?' · '+road.description:'')));pin.on('click',function(){selectedKey='road:'+road.id;highlight();send({type:'road',id:road.id});});}if(road.status!=='FLOODED'&&valid(road.affectedEnd)){L.circleMarker(pair(road.affectedEnd),{radius:5,color:'white',weight:2,fillColor:road.status==='FLOODED'?'#0284c7':'#334155',fillOpacity:1}).addTo(records).bindTooltip(title('B · End of reported extent · '+road.name));}roadLines.set('road:'+road.id,lines);if(paths.length||valid(road))markers.set('road:'+road.id,L.latLngBounds(paths.length?paths.flat().map(pair):[pair(road)]));});
highlight();
};
window.clearSelection=function(){selectedKey=null;highlight();};
window.recenterOnMe=function(){if(location)map.setView(location,Math.max(map.getZoom(),15));};
window.focusRecord=function(kind,id){selectedKey=kind+':'+id;highlight();const target=markers.get(selectedKey);if(!target)return;if(kind==='road')map.fitBounds(target,{paddingTopLeft:[35,35],paddingBottomRight:[35,Math.max(140,Math.round(map.getSize().y*0.55))],maxZoom:17});else {map.setView(target.getLatLng(),Math.min(17,map.getMaxZoom()));map.panBy([0,Math.round(map.getSize().y*0.25)],{animate:false});}};
${options.reportPicker ? reportPickerScript : ''}
window.addEventListener('resize',function(){map.invalidateSize();});send({type:'ready'});
})();</script></body></html>`;
}

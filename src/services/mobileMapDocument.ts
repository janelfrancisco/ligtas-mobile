import assets from '../assets/map/leaflet.json';
import modernAssets from '../assets/map/modern-map.json';
export type MapPoint = { latitude: number; longitude: number };
export type StreetMapData = { centers: { id: string; name: string; status: string; occupancy: string; latitude?: number; longitude?: number }[]; roads: { id: string; name: string; status: string; segments: MapPoint[][] }[]; currentLocation: MapPoint | null; tab: string };
export function mapScriptData(value: unknown) { return JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029'); }
export function buildMobileMapDocument(boundary: MapPoint[]) {
  return '<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no"><meta name="referrer" content="strict-origin-when-cross-origin"><style>' + assets.css + modernAssets.css + `
html,body,#map{height:100%;width:100%;padding:0;margin:0;background:#edf2f5}body{font-family:Arial,sans-serif}#notice{position:absolute;bottom:115px;left:10px;right:10px;z-index:1000;background:white;padding:10px;border-radius:8px;font-size:13px;box-shadow:0 1px 6px #5555}#notice[hidden]{display:none}#notice button{padding:7px;margin-left:5px}.center-pin{background:#2563eb;color:white;width:30px;height:30px;border:3px solid white;border-radius:50%;box-shadow:0 1px 5px #3338;display:grid;place-items:center;font-size:20px}.leaflet-control-attribution{max-width:175px;font-size:9px!important}.fit-control{display:block;min-height:44px;min-width:44px;background:white;color:#1e3a5f;border:1px solid #dbe3ed;padding:10px 12px;border-radius:12px;cursor:pointer;font-size:13px;font-weight:600;box-shadow:0 2px 8px #142b4420;margin-top:8px}.fit-control:disabled{color:#64748b;cursor:default;background:#f8fafc}.fit-control:focus-visible{outline:3px solid #2563eb}.leaflet-bar{border:1px solid #dbe3ed!important;border-radius:12px!important;overflow:hidden;box-shadow:0 2px 8px #142b4420!important}.leaflet-bar a{width:42px!important;height:42px!important;line-height:42px!important;color:#1e3a5f!important}.center-pin.full{background:#dc2626}.center-pin.closed{background:#64748b}.center-pin.selected{outline:4px solid #93c5fd;box-shadow:0 0 0 7px #2563eb30}.leaflet-tooltip{border:0;border-radius:8px;padding:8px 10px;color:#183153;box-shadow:0 2px 8px #142b4420}.map-buttons{margin-bottom:110px!important}
</style></head><body><div id="map" aria-label="Balagtas street map"></div><div id="notice" role="status">Loading Balagtas streets…</div><script>` + assets.js + '</script><script>' + modernAssets.js + '</script><script>' + modernAssets.adapter + `</script><script>
(function(){
const boundary=` + mapScriptData(boundary.map(p => [p.latitude,p.longitude])) + `;
const map=L.map('map',{minZoom:11,maxZoom:19,attributionControl:false,maxBounds:[[-85,-180],[85,180]],maxBoundsViscosity:1});
L.control.attribution({position:'topleft',prefix:false}).addTo(map);
const bounds=L.latLngBounds(boundary);map.fitBounds(bounds,{paddingTopLeft:[24,30],paddingBottomRight:[24,120]});
// An even-odd hole keeps the municipality transparent while shading its surroundings.
const maskPane=map.createPane('outsideBoundary');maskPane.style.zIndex='650';maskPane.style.pointerEvents='none';
const outlinePane=map.createPane('boundaryOutline');outlinePane.style.zIndex='651';outlinePane.style.pointerEvents='none';
L.polygon([[[-85,-180],[-85,180],[85,180],[85,-180]],boundary],{pane:'outsideBoundary',stroke:false,fillColor:'#6b7280',fillOpacity:1,fillRule:'evenodd',interactive:false}).addTo(map);
L.polyline(boundary.concat([boundary[0]]),{pane:'boundaryOutline',color:'#2563eb',weight:2,interactive:false}).addTo(map);
const notice=document.getElementById('notice');let loaded=false;let tiles=null;let vectorLayer=null;let attempt=0;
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
 // Keep the provider's road geometry and labels, with a calmer street-map palette.
 const colors={background:['background-color','#f8f9fa'],water:['fill-color','#aadaff'],park:['fill-color','#dcebd5'],park_outline:['line-color','#dcebd5'],building:['fill-color','#e8e5e0']};
 Object.keys(colors).forEach(function(id){if(gl.getLayer(id))gl.setPaintProperty(id,colors[id][0],colors[id][1]);});
 gl.getStyle().layers.forEach(function(layer){if(layer.type==='line'&&/^road_(motorway|trunk_primary|secondary_tertiary|link)/.test(layer.id)&&layer.paint&&layer.paint['line-color']!==undefined&&!layer.id.includes('casing'))gl.setPaintProperty(layer.id,'line-color','#fddd9b');if(layer.type==='symbol'&&layer.paint&&layer.paint['text-color']!==undefined&&!/water/.test(layer.id))gl.setPaintProperty(layer.id,'text-color','#53616f');});
}
function startModern(){
 const token=++attempt;loaded=false;if(tiles){map.removeLayer(tiles);tiles=null;}removeVector();notice.hidden=false;notice.textContent='Loading modern Balagtas streets…';
 try{
  vectorLayer=MaplibreGLLeaflet.maplibreGL({style:'https://tiles.openfreemap.org/styles/liberty',interactive:false,renderWorldCopies:false,pane:'tilePane',attributionControl:false});vectorLayer.addTo(map);
  const gl=vectorLayer.getMaplibreMap();
  if(map.attributionControl)map.attributionControl.addAttribution(modernAttribution);
  gl.on('style.load',function(){if(token===attempt&&vectorLayer)softenStyle(gl);});
  gl.once('load',function(){if(token!==attempt||!vectorLayer)return;loaded=true;notice.hidden=true;send({type:'tiles-visible',basemap:'modern'});});
  gl.on('error',function(){if(token===attempt&&!loaded&&vectorLayer)standardMap(token);});
  gl.on('webglcontextlost',function(){if(token===attempt&&vectorLayer){loaded=false;standardMap(token);}});
  setTimeout(function(){if(token===attempt&&!loaded&&vectorLayer)standardMap(token);},20000);
 }catch{standardMap(token);}
}
startModern();
const records=L.layerGroup().addTo(map);const markers=new Map();let location=null;let selectedKey=null;const roadLines=new Map();let locateButton=null;
function highlight(){markers.forEach(function(marker,key){if(!marker.getElement)return;const pin=marker.getElement()?.querySelector('.center-pin');if(pin)pin.classList.toggle('selected',key===selectedKey);});roadLines.forEach(function(lines,key){lines.forEach(function(line){line.setStyle({weight:key===selectedKey?8:5,opacity:key===selectedKey?1:0.85});});});}
function valid(p){return p&&Number.isFinite(p.latitude)&&Number.isFinite(p.longitude)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180;}
function pair(p){return [p.latitude,p.longitude];}
function title(text){const node=document.createElement('strong');node.textContent=text;return node;}
window.updateMap=function(data){records.clearLayers();markers.clear();roadLines.clear();location=null;
if(data.currentLocation&&valid(data.currentLocation)){location=pair(data.currentLocation);L.circleMarker(location,{radius:7,color:'white',weight:3,fillColor:'#2563eb',fillOpacity:1}).bindTooltip('You are here').addTo(records);}
if(locateButton){locateButton.disabled=!location;locateButton.textContent=location?'My location':'Location unavailable';}
if(data.tab==='evacuation-centers')data.centers.forEach(function(center){if(!valid(center))return;const icon=L.divIcon({className:'',html:'<span class="center-pin '+(center.status==='FULL'?'full':center.status==='CLOSED'?'closed':'open')+'">⌂</span>',iconSize:[36,36],iconAnchor:[18,18]});const marker=L.marker(pair(center),{icon:icon,title:center.name}).addTo(records).bindTooltip(title(center.name+' · '+center.status+' · '+center.occupancy));marker.on('click',function(){selectedKey='center:'+center.id;highlight();send({type:'center',id:center.id});});markers.set('center:'+center.id,marker);});
if(data.tab==='roads')data.roads.forEach(function(road){const lines=[];const paths=road.segments.filter(function(path){return path.length>1&&path.every(valid);});paths.forEach(function(path){const line=L.polyline(path.map(pair),{color:road.status==='PASSABLE'?'#16a34a':road.status==='LIMITED'?'#f59e0b':'#dc2626',weight:5,opacity:0.85}).addTo(records).bindTooltip(title(road.name));lines.push(line);line.on('click',function(){selectedKey='road:'+road.id;highlight();send({type:'road',id:road.id});});});roadLines.set('road:'+road.id,lines);if(paths.length)markers.set('road:'+road.id,L.latLngBounds(paths.flat().map(pair)));});
highlight();
};
window.clearSelection=function(){selectedKey=null;highlight();};
window.focusRecord=function(kind,id){selectedKey=kind+':'+id;highlight();const target=markers.get(selectedKey);if(!target)return;if(kind==='road')map.fitBounds(target,{paddingTopLeft:[35,35],paddingBottomRight:[35,Math.max(140,Math.round(map.getSize().y*0.55))],maxZoom:17});else {map.setView(target.getLatLng(),17);map.panBy([0,Math.round(map.getSize().y*0.25)],{animate:false});}};
const fit=L.control({position:'bottomleft'});fit.onAdd=function(){const group=L.DomUtil.create('div','map-buttons');L.DomEvent.disableClickPropagation(group);L.DomEvent.disableScrollPropagation(group);const button=L.DomUtil.create('button','fit-control',group);button.type='button';button.textContent='Show Balagtas';button.setAttribute('aria-label','Fit the Balagtas boundary on the map');button.onclick=function(){map.fitBounds(bounds,{paddingTopLeft:[24,30],paddingBottomRight:[24,120]});};locateButton=L.DomUtil.create('button','fit-control',group);locateButton.type='button';locateButton.disabled=true;locateButton.textContent='Location unavailable';locateButton.onclick=function(){if(location)map.setView(location,17);};return group;};fit.addTo(map);
window.addEventListener('resize',function(){map.invalidateSize();});send({type:'ready'});
})();</script></body></html>`;
}

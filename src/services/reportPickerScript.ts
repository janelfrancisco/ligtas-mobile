// Runs inside the existing bundled Leaflet map; no native map SDK is required in Expo Go.
export const reportPickerScript = `
let reportMarker=null;let reportPoint=null;let endMarker=null;let extentLine=null;let activeEndpoint='A';let previousEnd=null;
function updateExtent(point){
 activeEndpoint=point&&point.activeEndpoint||'A';
 if(extentLine){map.removeLayer(extentLine);extentLine=null;}
 const end=point&&point.endPoint;
 if(!end||!insideReportArea(end)){if(endMarker)map.removeLayer(endMarker);endMarker=null;return;}
 if(!endMarker){endMarker=L.marker(pair(end),{draggable:true,title:'B - End',icon:L.divIcon({className:'',html:'<span style="display:block;width:26px;height:26px;background:#ea580c;border:3px solid white;border-radius:50%;box-shadow:0 2px 5px #0006"></span>',iconSize:[32,32],iconAnchor:[16,16]})}).addTo(map);endMarker.bindTooltip('B',{permanent:true});endMarker.on('dragend',function(){chooseReportPoint(endMarker.getLatLng(),'B');});}else endMarker.setLatLng(pair(end));
 extentLine=L.polyline(point.path&&point.path.length>1?point.path.map(pair):[pair(point),pair(end)],{color:'#2563eb',weight:5,interactive:false}).addTo(map);
}
function insideReportArea(point){
 if(!valid(point))return false;let inside=false;const x=point.longitude,y=point.latitude;
 for(let i=0,j=boundary.length-1;i<boundary.length;j=i++){
  const a=boundary[i],b=boundary[j];if((a[0]>y)!==(b[0]>y)&&x<(b[1]-a[1])*(y-a[0])/(b[0]-a[0])+a[1])inside=!inside;
 }return inside;
}
window.setReportPoint=function(point){
 updateExtent(point);
 if(!point){if(reportMarker)map.removeLayer(reportMarker);reportMarker=null;reportPoint=null;return;}
 if(!insideReportArea(point))return;
 const changed=!reportPoint||reportPoint.latitude!==point.latitude||reportPoint.longitude!==point.longitude;
 reportPoint=point;
 if(!reportMarker){
  reportMarker=L.marker(pair(point),{draggable:true,title:'Report location',zIndexOffset:2000,icon:L.divIcon({className:'',html:'<span style="display:block;width:26px;height:26px;background:#2563eb;border:3px solid white;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 2px 5px #0006"></span>',iconSize:[32,38],iconAnchor:[16,38]})}).addTo(map);
  reportMarker.bindTooltip('A',{permanent:true});reportMarker.on('dragend',function(){chooseReportPoint(reportMarker.getLatLng(),'A');});
 }else reportMarker.setLatLng(pair(point));
 const endChanged=point.endPoint&&(!previousEnd||previousEnd.latitude!==point.endPoint.latitude||previousEnd.longitude!==point.endPoint.longitude);
 if(point.endPoint&&(changed||endChanged))map.fitBounds(L.latLngBounds([pair(point),pair(point.endPoint)]),{padding:[30,30],maxZoom:17,animate:false});else if(changed)map.setView(pair(point),17);
 previousEnd=point.endPoint||null;
};
function chooseReportPoint(latlng,endpoint){
 endpoint=endpoint||activeEndpoint;
 const point={latitude:latlng.lat,longitude:latlng.lng};
 if(!insideReportArea(point)){if(endpoint==='A'&&reportMarker&&reportPoint)reportMarker.setLatLng(pair(reportPoint));if(endpoint==='B'&&endMarker&&reportPoint&&reportPoint.endPoint)endMarker.setLatLng(pair(reportPoint.endPoint));send({type:'location-outside'});return;}
 if(endpoint==='A'){reportPoint=point;reportMarker&&reportMarker.setLatLng(pair(point));}send({type:'report-point',point:point,endpoint:endpoint});
}
map.on('click',function(event){chooseReportPoint(event.latlng);});
window.addEventListener('message',function(event){if(event.source!==window.parent)return;const data=event.data;if(data&&data.type==='report-set-point')window.setReportPoint(data.point);});
`;

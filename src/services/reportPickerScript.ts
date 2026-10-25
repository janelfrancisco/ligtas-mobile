// Runs inside the existing bundled Leaflet map; no native map SDK is required in Expo Go.
export const reportPickerScript = `
let reportMarker=null;let reportPoint=null;
function insideReportArea(point){
 if(!valid(point))return false;let inside=false;const x=point.longitude,y=point.latitude;
 for(let i=0,j=boundary.length-1;i<boundary.length;j=i++){
  const a=boundary[i],b=boundary[j];if((a[0]>y)!==(b[0]>y)&&x<(b[1]-a[1])*(y-a[0])/(b[0]-a[0])+a[1])inside=!inside;
 }return inside;
}
window.setReportPoint=function(point){
 if(!point){if(reportMarker)map.removeLayer(reportMarker);reportMarker=null;reportPoint=null;return;}
 if(!insideReportArea(point))return;
 const changed=!reportPoint||reportPoint.latitude!==point.latitude||reportPoint.longitude!==point.longitude;
 reportPoint={latitude:point.latitude,longitude:point.longitude};
 if(!reportMarker){
  reportMarker=L.marker(pair(point),{draggable:true,title:'Report location',zIndexOffset:2000,icon:L.divIcon({className:'',html:'<span style="display:block;width:26px;height:26px;background:#2563eb;border:3px solid white;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 2px 5px #0006"></span>',iconSize:[32,38],iconAnchor:[16,38]})}).addTo(map);
  reportMarker.on('dragend',function(){chooseReportPoint(reportMarker.getLatLng());});
 }else reportMarker.setLatLng(pair(point));
 if(changed)map.setView(pair(point),17);
};
function chooseReportPoint(latlng){
 const point={latitude:latlng.lat,longitude:latlng.lng};
 if(!insideReportArea(point)){if(reportMarker&&reportPoint)reportMarker.setLatLng(pair(reportPoint));send({type:'location-outside'});return;}
 reportPoint=point;window.setReportPoint(point);send({type:'report-point',point:point});
}
map.on('click',function(event){chooseReportPoint(event.latlng);});
window.addEventListener('message',function(event){if(event.source!==window.parent)return;const data=event.data;if(data&&data.type==='report-set-point')window.setReportPoint(data.point);});
`;

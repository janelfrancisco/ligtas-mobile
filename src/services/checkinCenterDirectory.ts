import type { EvacuationCenter } from '../components/map/EvacuationCenterCard';
import type { DeviceLocation } from './deviceLocation';

export function normalizeCenterBarangay(value?: string | null) {
  return String(value ?? '').toLowerCase().replace(/^barangay[\s_-]*/, '').replace(/1st/g, 'first').replace(/2nd/g, 'second').replace(/[\s_-]+/g, '');
}
function validPoint(point: {latitude?: number; longitude?: number} | null): point is DeviceLocation {
  return !!point && typeof point.latitude === 'number' && typeof point.longitude === 'number' && Number.isFinite(point.latitude) && Number.isFinite(point.longitude) && Math.abs(point.latitude) <= 90 && Math.abs(point.longitude) <= 180;
}
export function centerDistanceKm(origin: DeviceLocation | null, center: {latitude?: number;longitude?: number}) {
  if (!validPoint(origin) || !validPoint(center)) return null;
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const latitude = radians(center.latitude-origin.latitude), longitude = radians(center.longitude-origin.longitude);
  const square = Math.sin(latitude/2)**2 + Math.cos(radians(origin.latitude))*Math.cos(radians(center.latitude))*Math.sin(longitude/2)**2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, square)));
}
export function checkinCenterDirectory(centers: EvacuationCenter[], barangayId?: string | null, location: DeviceLocation | null = null, search = '') {
  const assigned = normalizeCenterBarangay(barangayId), query=search.trim().toLowerCase();
  return centers.filter(center=>[center.name,center.barangay,center.address,center.displayId].join(' ').toLowerCase().includes(query))
    .map(center=>{
      const ownBarangay=!!assigned && normalizeCenterBarangay(center.barangay)===assigned;
      const distanceKm=centerDistanceKm(location,center);
      return {center,ownBarangay,distanceKm,group:ownBarangay?0:distanceKm!==null?1:2};
    }).sort((a,b)=>a.group-b.group || (a.distanceKm??Infinity)-(b.distanceKm??Infinity) || a.center.name.localeCompare(b.center.name) || a.center.id.localeCompare(b.center.id));
}

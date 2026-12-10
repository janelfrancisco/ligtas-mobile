import type { EvacuationCenter } from '@/components/map/EvacuationCenterCard';

export type NavigationPoint = { latitude: number; longitude: number };
type Destination = {latitude?: number; longitude?: number; address?: string; name?: string};

export function isValidNavigationPoint(point: Partial<NavigationPoint> | null | undefined): point is NavigationPoint {
 return typeof point?.latitude === 'number' && Number.isFinite(point.latitude) && Math.abs(point.latitude) <= 90
  && typeof point.longitude === 'number' && Number.isFinite(point.longitude) && Math.abs(point.longitude) <= 180;
}

export function directDistanceMeters(start: NavigationPoint, end: NavigationPoint) {
 const radians=(value:number)=>value*Math.PI/180;
 const latitudeDelta=radians(end.latitude-start.latitude);
 const longitudeDelta=radians(end.longitude-start.longitude);
 const startLatitude=radians(start.latitude);
 const endLatitude=radians(end.latitude);
 const value=Math.sin(latitudeDelta/2)**2+Math.cos(startLatitude)*Math.cos(endLatitude)*Math.sin(longitudeDelta/2)**2;
 return 6_371_000*2*Math.asin(Math.sqrt(Math.min(1,Math.max(0,value))));
}

export function isAvailableEvacuationCenter(center: EvacuationCenter) {
 if (center.occupancySummary && center.occupancySummary.state !== 'matched') return false;
 const destination={latitude:center.latitude,longitude:center.longitude};
 const capacity=Number(center.capacity);
 const occupied=Number(center.occupied);
 const available=Number(center.availableSpace ?? (capacity-occupied));
 return isValidNavigationPoint(destination) && ['OPEN','NEARLY FULL'].includes(center.status)
  && Number.isFinite(capacity) && capacity>0 && Number.isFinite(occupied) && occupied>=0
  && Number.isFinite(available) && available>0 && occupied<capacity;
}

export function nearestAvailableEvacuationCenter(location: NavigationPoint, centers: EvacuationCenter[]) {
 if (!isValidNavigationPoint(location)) return null;
 return centers.flatMap(center => {
  const destination={latitude:center.latitude,longitude:center.longitude};
  if (!isAvailableEvacuationCenter(center) || !isValidNavigationPoint(destination)) return [];
  return [{center,directDistanceMeters:directDistanceMeters(location,destination)}];
 }).sort((left,right)=>left.directDistanceMeters-right.directDistanceMeters)[0] ?? null;
}

/** Prefer the saved pin. An address search is used only when coordinates are missing. */
export function mapDirectionsUrl(destination: Destination, origin?: NavigationPoint | null) {
 const {latitude,longitude} = destination;
 const point = { latitude, longitude };
 const hasPoint = isValidNavigationPoint(point);
 const target = hasPoint ? `${point.latitude},${point.longitude}` : [destination.address, destination.name, 'Balagtas, Bulacan, Philippines'].filter(Boolean).join(', ');
 const params = new URLSearchParams({ api: '1', destination: target, travelmode: 'driving' });
 if (isValidNavigationPoint(origin)) params.set('origin', `${origin.latitude},${origin.longitude}`);
 return 'https://www.google.com/maps/dir/?'+params.toString();
}

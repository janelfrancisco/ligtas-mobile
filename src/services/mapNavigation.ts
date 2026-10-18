type Destination = {latitude?: number; longitude?: number; address?: string; name?: string};
/** Prefer the saved pin. An address search is used only when coordinates are missing. */
export function mapDirectionsUrl(destination: Destination) {
 const {latitude,longitude} = destination;
 const hasPoint = typeof latitude === 'number' && Number.isFinite(latitude) && Math.abs(latitude) <= 90 && typeof longitude === 'number' && Number.isFinite(longitude) && Math.abs(longitude) <= 180;
 const target = hasPoint ? latitude+','+longitude : [destination.address, destination.name, 'Balagtas, Bulacan, Philippines'].filter(Boolean).join(', ');
 return 'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(target);
}

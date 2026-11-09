import { affectedReportPath } from './approvedRoadIssues';
import { BALAGTAS_BOUNDARY, isPointInBalagtas } from './balagtasBoundary';
import { ROAD_NETWORK } from './roadNetworkData';
export type ReportLocation = { address: string; latitude?: number; longitude?: number; selectedRoadId?: string; endPoint?: Point };
export type LocationSuggestion = ReportLocation & { id: string; kind: 'Road' | 'Place' | 'Area'; detail: string; latitude: number; longitude: number };
export type Point = { latitude: number; longitude: number };
export function hasReportPoint(value: ReportLocation): value is ReportLocation & Point {
  return Number.isFinite(value.latitude) && Number.isFinite(value.longitude) && isPointInBalagtas(value as Point);
}
export function hasValidReportLocation(value: ReportLocation) {
 return Boolean(value.address.trim() && hasReportPoint(value) && (!value.endPoint || (hasReportPoint({address:'',...value.endPoint}) && Math.hypot(value.latitude!-value.endPoint.latitude,value.longitude!-value.endPoint.longitude)>=0.00001)));
}
export function reportLocationInput(value: ReportLocation) {
  if (!value.address.trim() || !hasReportPoint(value)) throw new Error('Select a location or place a pin inside Balagtas before submitting.');
  if (value.endPoint && (!hasReportPoint({ address: '', ...value.endPoint }) || Math.hypot(value.latitude - value.endPoint.latitude, value.longitude - value.endPoint.longitude) < 0.00001)) throw new Error('Choose two distinct points inside Balagtas.');
  return { ...(value.endPoint ? { affectedEnd: value.endPoint, affectedStart: { latitude: value.latitude, longitude: value.longitude }, path: affectedReportPath({ latitude: value.latitude, longitude: value.longitude }, value.endPoint) } : {}), location: value.address.trim(), latitude: value.latitude, longitude: value.longitude, ...(value.selectedRoadId ? { selectedRoadId: value.selectedRoadId } : {}) };
}
const normalize = (value: string) => value.toLowerCase().replace(/mcarthur/g, 'macarthur').replace(/[^a-z0-9]+/g, ' ').trim();
const roads: LocationSuggestion[] = ROAD_NETWORK.flatMap(road => {
  const points = road.coordinates.filter(isPointInBalagtas);
  if (!points.length) return [];
  const point = points[Math.floor(points.length / 2)];
  return [{ id: road.id, address: road.name + ', Balagtas, Bulacan', ...point, selectedRoadId: road.id,
    kind: 'Road' as const, detail: /walang pangalan/i.test(road.name) ? 'Unnamed mapped road · adjust the pin to the incident' : 'Mapped road · adjust the pin to the incident' }];
});
export function localLocationSuggestions(query: string, limit = 18) {
  const q = normalize(query); if (q.length < 2) return [];
  return roads.filter(road => q.split(' ').every(word => normalize(road.address).includes(word)))
    .sort((a, b) => Number(/walang pangalan/i.test(a.address)) - Number(/walang pangalan/i.test(b.address))
      || Number(!normalize(a.address).startsWith(q)) - Number(!normalize(b.address).startsWith(q)) || a.address.localeCompare(b.address, undefined, { numeric: true }))
    .slice(0, limit);
}
export const searchBounds = [Math.min(...BALAGTAS_BOUNDARY.map(p => p.longitude)), Math.min(...BALAGTAS_BOUNDARY.map(p => p.latitude)), Math.max(...BALAGTAS_BOUNDARY.map(p => p.longitude)), Math.max(...BALAGTAS_BOUNDARY.map(p => p.latitude))];
export function photonSuggestions(payload: any): LocationSuggestion[] {
  return (Array.isArray(payload?.features) ? payload.features : []).flatMap((feature: any) => {
    const [longitude, latitude] = feature.geometry?.coordinates ?? []; const point = { latitude, longitude };
    if (!hasReportPoint({ address: '', ...point })) return [];
    const p = feature.properties ?? {}; if (p.countrycode && String(p.countrycode).toLowerCase() !== 'ph') return [];
    const name = [p.name, [p.housenumber, p.street].filter(Boolean).join(' ')].filter(Boolean);
    if (!name.length) return [];
    const address = Array.from(new Set([...name, 'Balagtas', 'Bulacan'].filter(Boolean))).join(', ');
    const osmType = String(p.osm_type ?? '').toUpperCase();
    const id = ({ W: 'way', N: 'node', R: 'relation' }[osmType] ?? 'place') + '/' + (p.osm_id ?? latitude + ',' + longitude);
    const area = ['city', 'town', 'village', 'suburb', 'district', 'administrative'].includes(p.osm_value);
    return [{ id, address, ...point, kind: area ? 'Area' : p.osm_key === 'highway' ? 'Road' : 'Place', detail: area ? 'Area reference · move the pin to the exact incident' : 'OpenStreetMap location · confirm the incident pin' }];
  });
}
export function mergeLocationSuggestions(local: LocationSuggestion[], remote: LocationSuggestion[], limit = 24) {
  const seen = new Set<string>();
  const accepted: LocationSuggestion[] = [];
  return [...remote.filter(item => item.kind !== 'Area'), ...local, ...remote.filter(item => item.kind === 'Area')].filter(item => {
    const key = item.id;
    if (seen.has(key) || accepted.some(other => normalize(other.address) === normalize(item.address) && ((other.kind === 'Road' && item.kind === 'Road') || Math.hypot(other.latitude - item.latitude, other.longitude - item.longitude) < 0.0005))) return false;
    seen.add(key); accepted.push(item); return true;
  }).slice(0, limit);
}
const cache = new Map<string, LocationSuggestion[]>();
async function photon(path: string, signal?: AbortSignal) {
  const controller = new AbortController(); const abort = () => controller.abort();
  if (signal?.aborted) controller.abort(); signal?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(abort, 8000);
  try {
    const response = await fetch('https://photon.komoot.io/' + path, { signal: controller.signal, headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('Online location search is unavailable.');
    return photonSuggestions(await response.json());
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
}
export async function searchReportLocations(query: string, signal?: AbortSignal) {
  const key = normalize(query); if (key.length < 3) return [];
  if (cache.has(key)) return cache.get(key)!;
  const results = await photon('api/?' + new URLSearchParams({ q: query.trim(), bbox: searchBounds.join(','), limit: '16', lang: 'en', lat: '14.8187', lon: '120.9054' }), signal);
  if (cache.size >= 40) cache.delete(cache.keys().next().value!); cache.set(key, results); return results;
}
export function pinnedLocation(point: Point): ReportLocation {
  return { ...point, address: 'Pinned location, Balagtas, Bulacan (' + point.latitude.toFixed(6) + ', ' + point.longitude.toFixed(6) + ')' };
}
export function localPinAddress(point: Point): ReportLocation {
  let closest: string | null = null; let distance = 80;
  const scaleX = 111320 * Math.cos(point.latitude * Math.PI / 180); const scaleY = 111320;
  for (const road of ROAD_NETWORK) {
    if (/walang pangalan/i.test(road.name)) continue;
    for (let i = 1; i < road.coordinates.length; i++) {
      const a = road.coordinates[i - 1], b = road.coordinates[i];
      const ax = (a.longitude - point.longitude) * scaleX, ay = (a.latitude - point.latitude) * scaleY;
      const dx = (b.longitude - a.longitude) * scaleX, dy = (b.latitude - a.latitude) * scaleY;
      const length = dx * dx + dy * dy;
      const t = length ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / length)) : 0;
      const metres = Math.hypot(ax + t * dx, ay + t * dy);
      if (metres < distance) { distance = metres; closest = road.name; }
    }
  }
  return closest ? { ...point, address: 'Near ' + closest + ', Balagtas, Bulacan (' + point.latitude.toFixed(6) + ', ' + point.longitude.toFixed(6) + ')' } : pinnedLocation(point);
}
export async function reverseReportLocation(point: Point, signal?: AbortSignal): Promise<ReportLocation> {
  try {
    const results = await photon('reverse?' + new URLSearchParams({ lat: String(point.latitude), lon: String(point.longitude), radius: '0.15', limit: '5', lang: 'en' }), signal);
    const first = results.find(item => item.kind !== 'Area');
    // Reverse geocoding describes a nearby feature; never replace the actual incident pin with its centroid.
    if (first) return { ...point, address: 'Near ' + first.address + ' (' + point.latitude.toFixed(6) + ', ' + point.longitude.toFixed(6) + ')' };
  } catch (error) { if (signal?.aborted) throw error; }
  return localPinAddress(point);
}

import type { LatLng } from 'react-native-maps';
import { ROAD_NETWORK, type RoadNetworkEntry } from './roadNetworkData';

// ---- Point-to-line-segment distance (para sa "nearest road" matching) ----
// Ibinabalik ang distansya (sa degrees, approximate lang pero sapat na para
// sa pag-compare kung alin ang pinakamalapit) mula sa isang punto papunta sa
// pinakamalapit na parte ng isang linya segment (dalawang magkasunod na
// points sa isang road).
function pointToSegmentDistance(p: LatLng, a: LatLng, b: LatLng): number {
  const dx = b.longitude - a.longitude;
  const dy = b.latitude - a.latitude;

  if (dx === 0 && dy === 0) {
    return Math.hypot(p.longitude - a.longitude, p.latitude - a.latitude);
  }

  const t = ((p.longitude - a.longitude) * dx + (p.latitude - a.latitude) * dy) / (dx * dx + dy * dy);
  const clampedT = Math.min(1, Math.max(0, t));

  const closestX = a.longitude + clampedT * dx;
  const closestY = a.latitude + clampedT * dy;

  return Math.hypot(p.longitude - closestX, p.latitude - closestY);
}

function minDistanceToRoad(point: LatLng, road: RoadNetworkEntry): number {
  let minDist = Infinity;
  for (let i = 1; i < road.coordinates.length; i++) {
    const dist = pointToSegmentDistance(point, road.coordinates[i - 1], road.coordinates[i]);
    if (dist < minDist) minDist = dist;
  }
  return minDist;
}

export type NearestRoadResult = {
  id: string;
  name: string;
  path: LatLng[];
  distanceDegrees: number;
};

// Hinahanap ang PINAKAMALAPIT na tunay na kalsada (kahit subdivision street,
// hindi lang yung 6 named major roads) sa isang GPS coordinate. Ginagamit
// ito bilang FALLBACK kapag walang direct text match sa mga named roads sa
// balagtasLocations.ts (halimbawa kapag nag-submit ng report sa loob ng
// isang subdivision na walang specific na pangalan na nakalagay sa app).
export function findNearestRoad(point: LatLng): NearestRoadResult | null {
  let best: RoadNetworkEntry | null = null;
  let bestDist = Infinity;

  for (const road of ROAD_NETWORK) {
    const dist = minDistanceToRoad(point, road);
    if (dist < bestDist) {
      bestDist = dist;
      best = road;
    }
  }

  if (!best) return null;

  return {
    id: best.id,
    name: best.name || 'Unnamed road',
    path: best.coordinates,
    distanceDegrees: bestDist,
  };
}

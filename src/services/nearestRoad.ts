import type { LatLng } from "react-native-maps";
import { ROAD_NETWORK, type RoadNetworkEntry } from "./roadNetworkData";

// ---- Point-to-line-segment distance (para sa "nearest road" matching) ----
function pointToSegmentDistance(p: LatLng, a: LatLng, b: LatLng): number {
  const dx = b.longitude - a.longitude;
  const dy = b.latitude - a.latitude;

  if (dx === 0 && dy === 0) {
    return Math.hypot(p.longitude - a.longitude, p.latitude - a.latitude);
  }

  const t =
    ((p.longitude - a.longitude) * dx + (p.latitude - a.latitude) * dy) /
    (dx * dx + dy * dy);
  const clampedT = Math.min(1, Math.max(0, t));

  const closestX = a.longitude + clampedT * dx;
  const closestY = a.latitude + clampedT * dy;

  return Math.hypot(p.longitude - closestX, p.latitude - closestY);
}

function minDistanceToRoad(point: LatLng, road: RoadNetworkEntry): number {
  let minDist = Infinity;
  for (let i = 1; i < road.coordinates.length; i++) {
    const dist = pointToSegmentDistance(
      point,
      road.coordinates[i - 1],
      road.coordinates[i],
    );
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

// ---- Barangay-aware hint extraction ----
// Karamihan sa ROAD_NETWORK (yung mga "walang pangalan" na daan) ay
// naka-prefix ng barangay sa PANGALAN mismo, hal. "Daan sa Wawa (walang
// pangalan #3)". Kaya kung alam natin mula sa TEXT (location/description)
// kung aling barangay ang tinutukoy, dapat doon muna tayo maghanap ng
// pinakamalapit na kalsada — bago tumingin sa BUONG network — para hindi
// tayo maka-match ng kalsada sa IBANG barangay dahil lang doon ang
// pinakamalapit na GPS point (hal. dahil sa maling/default coordinates).
const KNOWN_BARANGAYS = [
  "borol 1st",
  "borol 2nd",
  "dalig",
  "longos",
  "panginay",
  "pulong gubat",
  "san juan",
  "santol",
  "wawa",
];

export function extractBarangayHint(
  ...values: Array<string | undefined | null>
): string | null {
  const haystack = values.filter(Boolean).join(" ").toLowerCase();
  if (!haystack.trim()) return null;
  return (
    KNOWN_BARANGAYS.find((barangay) => haystack.includes(barangay)) ?? null
  );
}

function roadMatchesBarangay(road: RoadNetworkEntry, barangayHint: string) {
  return road.name.toLowerCase().includes(barangayHint);
}

function pickNearest(point: LatLng, roads: RoadNetworkEntry[]) {
  let best: RoadNetworkEntry | null = null;
  let bestDist = Infinity;
  for (const road of roads) {
    const dist = minDistanceToRoad(point, road);
    if (dist < bestDist) {
      bestDist = dist;
      best = road;
    }
  }
  return { best, bestDist };
}

// Hinahanap ang PINAKAMALAPIT na tunay na kalsada sa isang GPS coordinate.
// May maxDistanceKm threshold — kung sobrang layo ang pinakamalapit na
// totoong road, wala nang ibabalik sa halip na mag-force-match ng
// malayo/maling kalsada.
//
// Kung may `barangayHint` (hal. "wawa"), UNANG hahanapin ang pinakamalapit
// na kalsada SA LOOB LANG ng mga road na ang pangalan ay may kasamang
// barangay na iyon. Kapag walang match doon sa loob ng maxDistanceKm,
// saka lang babalik sa paghahanap sa BUONG road network (fallback).
export function findNearestRoad(
  point: LatLng,
  maxDistanceKm = 0.3,
  barangayHint?: string | null,
): NearestRoadResult | null {
  if (barangayHint) {
    const roadsInBarangay = ROAD_NETWORK.filter((road) =>
      roadMatchesBarangay(road, barangayHint),
    );
    if (roadsInBarangay.length > 0) {
      const { best, bestDist } = pickNearest(point, roadsInBarangay);
      if (best && bestDist * 111 <= maxDistanceKm) {
        return {
          id: best.id,
          name: best.name || "",
          path: best.coordinates,
          distanceDegrees: bestDist,
        };
      }
    }
  }

  const { best, bestDist } = pickNearest(point, ROAD_NETWORK);
  if (!best) return null;

  const distanceKm = bestDist * 111;
  if (distanceKm > maxDistanceKm) return null;

  return {
    id: best.id,
    name: best.name || "",
    path: best.coordinates,
    distanceDegrees: bestDist,
  };
}

// ---- Search function para sa autocomplete sa Location field ----
export type RoadSuggestion = { id: string; name: string };

export function searchRoadsByQuery(
  query: string,
  limit = 20,
): RoadSuggestion[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return [];

  const matches: RoadSuggestion[] = [];
  for (const road of ROAD_NETWORK) {
    if (road.name.toLowerCase().includes(trimmed)) {
      matches.push({ id: road.id, name: road.name });
      if (matches.length >= limit) break;
    }
  }
  return matches;
}

export function getRoadById(id: string) {
  return ROAD_NETWORK.find((road) => road.id === id) ?? null;
}

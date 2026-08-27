import type { LatLng } from 'react-native-maps';

const GOOGLE_MAPS_API_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;

export type DrivingRoute = {
  coordinates: LatLng[];
  duration: string;
  distance: string;
};

function decodePolyline(encoded: string): LatLng[] {
  const coordinates: LatLng[] = [];
  let index = 0;
  let latitude = 0;
  let longitude = 0;

  while (index < encoded.length) {
    let byte = 0;
    let shift = 0;
    let result = 0;

    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);

    latitude += result & 1 ? ~(result >> 1) : result >> 1;
    shift = 0;
    result = 0;

    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);

    longitude += result & 1 ? ~(result >> 1) : result >> 1;
    coordinates.push({
      latitude: latitude / 1e5,
      longitude: longitude / 1e5,
    });
  }

  return coordinates;
}

function stepCoordinates(steps: any[] | undefined): LatLng[] {
  if (!Array.isArray(steps)) return [];

  return steps.flatMap((step) => {
    const encodedPolyline = step?.polyline?.points;
    return typeof encodedPolyline === 'string' ? decodePolyline(encodedPolyline) : [];
  });
}

export async function getDrivingRoute(origin: LatLng, destination: LatLng): Promise<DrivingRoute | null> {
  if (!GOOGLE_MAPS_API_KEY) return null;

  const params = new URLSearchParams({
    origin: `${origin.latitude},${origin.longitude}`,
    destination: `${destination.latitude},${destination.longitude}`,
    mode: 'driving',
    units: 'metric',
    region: 'ph',
    key: GOOGLE_MAPS_API_KEY,
  });

  const response = await fetch(`https://maps.googleapis.com/maps/api/directions/json?${params.toString()}`);
  const payload = await response.json().catch(() => null);
  const firstRoute = payload?.routes?.[0];
  const firstLeg = firstRoute?.legs?.[0];
  const detailedCoordinates = stepCoordinates(firstLeg?.steps);
  const overviewPolyline = firstRoute?.overview_polyline?.points;
  const coordinates = detailedCoordinates.length > 1
    ? detailedCoordinates
    : typeof overviewPolyline === 'string'
      ? decodePolyline(overviewPolyline)
      : [];

  if (coordinates.length < 2) return null;

  return {
    coordinates,
    duration: String(firstLeg?.duration?.text ?? ''),
    distance: String(firstLeg?.distance?.text ?? ''),
  };
}

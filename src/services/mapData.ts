import { collection, onSnapshot, query, where, type Unsubscribe } from 'firebase/firestore';

import type { EvacuationCenter, EvacuationCenterStatus } from '@/components/map/EvacuationCenterCard';
import type { Road, RoadStatus } from '@/components/map/RoadCard';
import { resolveBalagtasCoordinate } from '@/services/balagtasLocations';
import { db } from '@/services/firebase';
import { timestampText } from '@/services/firestoreMappers';

export type MapReport = {
  id: string;
  type: 'flood' | 'road';
  title: string;
  description: string;
  status: string;
  latitude?: number;
  longitude?: number;
};

function centerStatus(data: any): EvacuationCenterStatus {
  const raw = String(data.status ?? '').toUpperCase();
  if (raw === 'FULL' || raw === 'CLOSED') return raw;

  const occupied = Number(data.occupied ?? data.currentOccupancy ?? data.occupancyCount ?? 0);
  const capacity = Number(data.capacity ?? data.maxCapacity ?? 0);
  if (capacity > 0 && occupied >= capacity) return 'FULL';

  return 'OPEN';
}

function roadStatus(data: any): RoadStatus {
  const raw = String(data.status ?? data.roadStatus ?? data.condition ?? '').trim().toUpperCase();
  if (raw.includes('NOT') || raw.includes('CLOSED')) return 'NOT PASSABLE';
  if (raw.includes('LIMIT')) return 'LIMITED';
  if (raw.includes('FLOOD')) return 'LIMITED';
  return 'PASSABLE';
}

function shouldShowRoadCondition(data: any) {
  const verification = String(data.verification ?? data.reportStatus ?? '').trim().toLowerCase();
  return verification === 'verified';
}

function coordinate(data: any, key: 'latitude' | 'longitude') {
  const value = data[key] ?? data.locationPoint?.[key] ?? data.coordinates?.[key];
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : undefined;
}

function resolvedCoordinates(data: any) {
  const latitude = coordinate(data, 'latitude');
  const longitude = coordinate(data, 'longitude');

  if (typeof latitude === 'number' && typeof longitude === 'number') {
    return { latitude, longitude };
  }

  return resolveBalagtasCoordinate(
    data.name,
    data.centerName,
    data.roadName,
    data.location,
    data.address,
    data.barangay,
    data.barangayName,
  );
}

function coordinatePath(data: any) {
  const rawPath = Array.isArray(data.path)
    ? data.path
    : Array.isArray(data.points)
      ? data.points
      : Array.isArray(data.route)
        ? data.route
        : Array.isArray(data.coordinates)
          ? data.coordinates
          : [];

  const path = rawPath
    .map((point: any) => {
      const latitude = Number(point?.latitude ?? point?.lat);
      const longitude = Number(point?.longitude ?? point?.lng ?? point?.lon);
      return Number.isFinite(latitude) && Number.isFinite(longitude) ? { latitude, longitude } : null;
    })
    .filter(Boolean);

  return path.length > 1 ? path : undefined;
}

export function watchEvacuationCenters(onChange: (centers: EvacuationCenter[]) => void, onError?: () => void): Unsubscribe {
  return onSnapshot(
    collection(db, 'evacuationCenters'),
    (snapshot) => onChange(snapshot.docs.map((item) => {
      const data = item.data();
      const occupied = Number(data.occupied ?? data.currentOccupancy ?? data.occupancyCount ?? 0);
      const capacity = Number(data.capacity ?? data.maxCapacity ?? 0);
      const mapPoint = resolvedCoordinates(data);

      return {
        id: item.id,
        name: String(data.name ?? data.centerName ?? 'Evacuation Center'),
        occupancy: `${occupied}/${capacity}`,
        status: centerStatus(data),
        occupied,
        capacity,
        description: String(data.description ?? data.notes ?? 'No description provided.'),
        address: String(data.address ?? data.location ?? 'No address provided.'),
        latitude: mapPoint?.latitude,
        longitude: mapPoint?.longitude,
      };
    })),
    () => onError?.(),
  );
}

export function watchRoads(onChange: (roads: Road[]) => void, onError?: () => void): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'roadConditions'), where('verification', '==', 'Verified')),
    (snapshot) => onChange(snapshot.docs
      .filter((item) => shouldShowRoadCondition(item.data()))
      .map((item) => {
        const data = item.data();
        const status = roadStatus(data);
        const mapPoint = resolvedCoordinates(data);

        return {
          id: item.id,
          name: String(data.name ?? data.roadName ?? data.location ?? 'Road update'),
          description: String(data.description ?? data.details ?? data.condition ?? status),
          status,
          reason: data.reason ? String(data.reason) : undefined,
          lastUpdated: timestampText(data.updatedAt ?? data.createdAt, 'Recently'),
          location: String(data.location ?? data.address ?? data.roadName ?? 'No location provided.'),
          latitude: mapPoint?.latitude,
          longitude: mapPoint?.longitude,
          path: coordinatePath(data),
        };
      })),
    () => onError?.(),
  );
}

export function watchMapReports(onChange: (reports: MapReport[]) => void, onError?: () => void): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'reports'), where('verification', '==', 'Verified')),
    (snapshot) => onChange(snapshot.docs.map((item) => {
      const data = item.data();
      const mapPoint = resolvedCoordinates(data);
      const type = String(data.type ?? data.reportType ?? '').toLowerCase().includes('road') ? 'road' : 'flood';

      return {
        id: item.id,
        type,
        title: type === 'road' ? 'Road Report' : 'Flood Report',
        description: String(data.description ?? data.details ?? 'No description provided.'),
        status: String(data.verification ?? data.status ?? 'Pending'),
        latitude: mapPoint?.latitude,
        longitude: mapPoint?.longitude,
      };
    })),
    () => onError?.(),
  );
}

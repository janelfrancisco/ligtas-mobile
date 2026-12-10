import { newestReportFirst } from './reportOrder';
import { approvedRoadIssue } from './approvedRoadIssues';
import { collection, onSnapshot, query, where, type Unsubscribe } from 'firebase/firestore';

import type { EvacuationCenter, EvacuationCenterStatus } from '@/components/map/EvacuationCenterCard';
import type { Road } from '@/components/map/RoadCard';
import { resolveBalagtasCoordinate } from '@/services/balagtasLocations';
import { db } from '@/services/firebase';
import { timestampText } from '@/services/firestoreMappers';
import { availableCenterSpace, evacuationCenterStatus, centerAvailabilityRank, type OccupancySummary } from '@/services/evacuationCenterMetrics';
import { backendOperation } from './backendOperation';
import { reportBarangayLabel, reportReviewStatus } from '@/services/reportPresentation';

export type MapReport = {
  id: string;
  type: 'flood' | 'road';
  title: string;
  description: string;
  status: string;
  latitude?: number;
  longitude?: number;
};

const centerAvailabilitySort = (left: EvacuationCenter, right: EvacuationCenter) => centerAvailabilityRank(left) - centerAvailabilityRank(right);

function centerStatus(data: any): EvacuationCenterStatus {
  return evacuationCenterStatus(data);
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

export function watchEvacuationCenters(onChange: (centers: EvacuationCenter[]) => void, onError?: () => void, onSyncState?: (state: 'cached' | 'verified') => void): Unsubscribe {
  let live = true, online = false, loading = false, queued = false;
  let centers: EvacuationCenter[] = [];
  let revision = '', occupancy = new Map<string, OccupancySummary>();
  const unverified: OccupancySummary = { confirmed: null, available: null, state: 'unknown' };
  const publish = () => onChange(centers.map(center => {
    const summary = occupancy.get(center.id) ?? unverified;
    const label = summary.state === 'matched' ? `${summary.confirmed}/${center.capacity}`
      : summary.confirmed === null ? 'Needs review' : `${summary.confirmed}/${center.capacity} confirmed`;
    return { ...center, occupancy: label, occupancySummary: summary };
  }).sort(centerAvailabilitySort));
  const refresh = () => {
    if (!online || !centers.length) return;
    if (loading) { queued = true; return; }
    loading = true;
    const requestedRevision = revision;
    void backendOperation<(OccupancySummary & { id: string })[]>('evacuation-centers/occupancy', undefined, 'GET')
      .then(result => {
        if (!live || !online || revision !== requestedRevision) return;
        occupancy = new Map(result.map(({ id, ...summary }) => [id, summary]));
        publish();
      })
      .catch(() => {
        if (!live || !online || revision !== requestedRevision) return;
        occupancy.clear();
        publish();
      })
      .finally(() => { loading = false; if (live && queued) { queued = false; refresh(); } });
  };
  const unsubscribe = onSnapshot(
    collection(db, 'evacuationCenters'),
    { includeMetadataChanges: true },
    (snapshot) => {
      const wasOnline = online;
      online = !snapshot.metadata.fromCache;
      onSyncState?.(online ? 'verified' : 'cached');
      centers = snapshot.docs.map((item) => {
      const data = item.data();
      const occupied = Number(data.occupied ?? data.currentOccupancy ?? data.occupancyCount ?? 0);
      const capacity = Number(data.capacity ?? data.maxCapacity ?? 0);
      const mapPoint = resolvedCoordinates(data);
      const status = centerStatus(data);

      return {
        id: item.id,
        displayId: String(data.displayId ?? item.id),
        name: String(data.name ?? data.centerName ?? 'Evacuation Center'),
        occupancy: `${occupied}/${capacity}`,
        status,
        deactivationReason: String(data.deactivationReason ?? ''),
        occupied,
        attendanceRevision: JSON.stringify([data.lastAttendanceId ?? null, data.updatedAt ?? null]),
        capacity,
        availableSpace: availableCenterSpace(capacity, occupied, status === 'CLOSED' || status === 'UNAVAILABLE'),
        barangay: data.barangayName || data.barangay || data.barangayId ? reportBarangayLabel(data.barangayName || data.barangay || data.barangayId) : '',
        facilities: Array.isArray(data.facilities) ? data.facilities.filter((item: unknown): item is string => typeof item === 'string') : [],
        contactPerson: String(data.contactPerson ?? ''),
        contactNumber: String(data.contactNumber ?? ''),
        description: String(data.description ?? data.notes ?? 'No description provided.'),
        address: String(data.address ?? data.location ?? 'No address provided.'),
        latitude: mapPoint?.latitude,
        longitude: mapPoint?.longitude,
      };
      });
      const nextRevision = JSON.stringify(centers.map(center => [center.id, center.attendanceRevision, center.occupied, center.capacity, center.status]));
      const changed = revision !== nextRevision;
      revision = nextRevision;
      if (changed || !online) occupancy.clear();
      publish();
      if (changed || !wasOnline) refresh();
    },
    () => onError?.(),
  );
  const timer = setInterval(refresh, 30_000);
  return () => { live = false; clearInterval(timer); unsubscribe(); };
}

export function watchRoads(onChange: (roads: Road[]) => void, onError?: () => void): Unsubscribe {
  let reports = new Map<string, Road>(); let mirrors = new Map<string, Road>();
  const canonicalIds = new Set<string>();
  const publish = () => onChange([...mirrors.values()].filter(road => !canonicalIds.has(road.id)).concat([...reports.values()]).sort(newestReportFirst));
  const read = (data: any, id: string) => approvedRoadIssue(id, data, timestampText(data.updatedAt ?? data.createdAt, 'Recently'));
  const reportUnsubscribe = onSnapshot(query(collection(db, 'reports'), where('verification', 'in', ['Verified', 'Resolved'])), snapshot => {
    reports = new Map();
    for (const change of snapshot.docChanges()) canonicalIds.add(String(change.doc.data().roadConditionId ?? change.doc.id));
    for (const item of snapshot.docs) {
      const data = item.data(); const id = String(data.roadConditionId ?? item.id); canonicalIds.add(id);
      const road = read(data, id); if (road) reports.set(road.status === 'FLOODED' ? 'flood:' + item.id : id, road.status === 'FLOODED' ? { ...road, id: item.id } : road);
    }
    publish();
  }, () => { reports.clear(); publish(); onError?.(); });
  const mirrorUnsubscribe = onSnapshot(query(collection(db, 'roadConditions'), where('verification', '==', 'Verified')), snapshot => {
    mirrors = new Map(); for (const item of snapshot.docs) { const road = read(item.data(), item.id); if (road) mirrors.set(item.id, road); }
    publish();
  }, () => { mirrors.clear(); publish(); onError?.(); });
  return () => { reportUnsubscribe(); mirrorUnsubscribe(); };
}

export function watchMapReports(onChange: (reports: MapReport[]) => void, onError?: () => void): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'reports'), where('verification', '==', 'Verified')),
    (snapshot) => onChange(snapshot.docs.filter(item => reportReviewStatus(item.data()) === 'Verified').sort((a,b)=>newestReportFirst({...a.data(),id:a.id},{...b.data(),id:b.id})).map((item) => {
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

import { mobileAlertStatus } from './alertFeed';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState } from 'react-native';
import { collection, doc, onSnapshot, where, query, type Unsubscribe } from 'firebase/firestore';

import { alertTimestampMillis, alertInArea } from '@/services/validation';
import { alertCacheKey, readAlertCache, projectAlertEntries, type AlertCacheEntry } from '@/services/alertCache';
import { db } from '@/services/firebase';
import type { AlertCardData } from '@/components/alerts/AlertCard';
import type { AlertStatus } from '@/components/alerts/AlertStatusBadge';
import { canNavigateEvacuationAlert } from '@/services/alertNavigation';

function toDateText(value: any) {
  const millis = alertTimestampMillis(value);
  if (millis === null) return 'Draft';

  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(millis);
}

function toCategory(data: any): AlertCardData['category'] {
  const severity = String(data.severityLevel ?? data.severity ?? '').toLowerCase();
  const type = String(data.alertType ?? data.type ?? '').toLowerCase();

  if (severity === 'high' || severity === 'critical' || type.includes('evacuation')) return 'Critical';
  if (type.includes('weather') || type.includes('flood') || type.includes('rain')) return 'Weather';
  return 'Community';
}

function alertStatus(data: any): AlertStatus {
  if (mobileAlertStatus(data) === 'Expired') return 'Expired';
  const raw = String(data.status ?? '').toLowerCase();
  if (raw.includes('resolve')) return 'Resolved';
  if (raw.includes('monitor') || raw.includes('draft')) return 'Monitoring';
  return 'Active';
}

export type AlertSnapshotInfo = { fromCache: boolean; stale: boolean };

export function watchExpiry(publish: () => number | null) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const refresh = () => {
    clearTimeout(timer);
    const nextExpiry = publish();
    if (nextExpiry !== null) {
      timer = setTimeout(refresh, Math.min(2_147_483_647, Math.max(0, nextExpiry - Date.now())));
    }
  };
  const foreground = AppState.addEventListener('change', state => {
    if (state === 'active') refresh();
  });
  return {
    refresh,
    stop() {
      clearTimeout(timer);
      foreground.remove();
    },
  };
}

function alertCardFromDoc(id: string, data: any): AlertCardData {
  return {
    id,
    displayId: typeof data.displayId === 'string' && data.displayId ? data.displayId : id,
    status: mobileAlertStatus(data) ?? 'Active',
    publishedAt: alertTimestampMillis(data.publishedAt ?? data.createdAt),
    category: toCategory(data),
    title: data.title ?? data.alertType ?? 'Flood alert',
    description: data.message ?? data.description ?? 'No details provided.',
    source: (typeof data.createdBy === 'string' && data.createdBy.includes('lgu')) ? 'LGU' : data.source ?? 'MDRRMO',
    timestamp: data.status === 'draft' ? 'Draft' : toDateText(data.publishedAt ?? data.createdAt),
  };
}

export type SavedAlertDetails = {
  id: string;
  displayId: string;
  severity: AlertCardData['category'];
  title: string;
  issuedBy: string;
  timestamp: string;
  description: string;
  affectedAreas: string[];
  recommendations: string[];
  status: AlertStatus;
  navigationQuery?: string;
};

function alertDetailsFromDoc(id: string, data: any): SavedAlertDetails {
  const latitude = Number(data.latitude ?? data.locationPoint?.latitude ?? data.coordinates?.latitude);
  const longitude = Number(data.longitude ?? data.locationPoint?.longitude ?? data.coordinates?.longitude);
  const navigationQuery = Number.isFinite(latitude) && Number.isFinite(longitude) && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180
    ? `${latitude},${longitude}` : String(data.location ?? data.address ?? data.title ?? '');
  const scope = data.locationScope;
  const affectedAreas = Array.isArray(data.affectedAreas)
    ? data.affectedAreas.map(String)
    : Array.isArray(scope?.barangayIds)
      ? scope.barangayIds.map(String)
      : [];

  return {
    id,
    displayId: typeof data.displayId === 'string' && data.displayId ? data.displayId : id,
    severity: toCategory(data),
    title: data.title ?? data.alertType ?? 'Flood alert',
    issuedBy: (typeof data.createdBy === 'string' && data.createdBy.includes('lgu')) ? 'LGU' : data.source ?? 'MDRRMO',
    timestamp: data.status === 'draft' ? 'Draft' : toDateText(data.publishedAt ?? data.createdAt),
    description: data.message ?? data.description ?? 'No details provided.',
    affectedAreas,
    recommendations: Array.isArray(data.recommendations) ? data.recommendations.map(String) : [],
    status: alertStatus(data),
    navigationQuery: mobileAlertStatus(data) === 'Active' && canNavigateEvacuationAlert(data) ? navigationQuery : undefined,
  };
}

export function watchAlertDetails(
  id: string,
  barangayId: string | null | undefined,
  onChange: (alert: SavedAlertDetails | null) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  let data: Record<string, any> | undefined;
  let receivedSnapshot = false;
  const expiry = watchExpiry(() => {
    if (!receivedSnapshot) return null;
    if (!data || !mobileAlertStatus(data, Date.now()) || !alertInArea(data, barangayId)) {
      onChange(null);
      return null;
    }
    onChange(alertDetailsFromDoc(id, data));
    const deadline = data.validityMode==='manual' ? null : alertTimestampMillis(data.expiresAt);
    return deadline !== null && deadline > Date.now() ? deadline : null;
  });
  const stop = onSnapshot(doc(db, 'alerts', id), { includeMetadataChanges: true }, snapshot => {
    if (snapshot.metadata.fromCache && !snapshot.exists()) return;
    data = snapshot.data();
    receivedSnapshot = true;
    expiry.refresh();
  }, error => {
    expiry.stop();
    onError(error);
  });
  return () => {
    expiry.stop();
    stop();
  };
}

export function watchAlerts(
  onChange: (alerts: AlertCardData[], info: AlertSnapshotInfo) => void,
  onError: (error: unknown) => void,
  barangayId?: string | null,
): Unsubscribe {
  // Rules are not filters. Keep the legacy active query and prove publication
  // separately for expired history, rather than opening all historical alerts.
  const alertsQueries = [
    query(collection(db, 'alerts'), where('status', 'in', ['active', 'published', 'monitoring', 'Active', 'Published', 'Monitoring'])),
    query(collection(db, 'alerts'), where('status', 'in', ['expired', 'Expired']), where('publishedAt', '!=', null)),
  ];
  const snapshots = new Map<number, { docs: { id: string; data: () => Record<string, any> }[]; fromCache: boolean }>();
  const key = alertCacheKey(barangayId);
  let active = true;
  let serverSnapshotDelivered = false;
  let fromCache = true;
  let entries: AlertCacheEntry[] | null = null;
  const expiry = watchExpiry(() => {
    if (entries === null) return null;
    const now = Date.now();
    entries = projectAlertEntries(entries, now);
    onChange(entries.map(entry => entry.alert), { fromCache, stale: fromCache });
    return entries.reduce<number | null>((next, entry) => {
      if (entry.expiresAt === null || entry.expiresAt <= now) return next;
      return next === null ? entry.expiresAt : Math.min(next, entry.expiresAt);
    }, null);
  });

  void AsyncStorage.getItem(key).then(readAlertCache).catch(() => null).then(cached => {
    if (!active || entries !== null) return;
    entries = cached ?? [];
    expiry.refresh();
  });
  const unsubscribes = alertsQueries.map((alertsQuery, index) => onSnapshot(alertsQuery, { includeMetadataChanges: true }, snapshot => {
    snapshots.set(index, { docs: snapshot.docs, fromCache: snapshot.metadata.fromCache });
    if (snapshots.size !== alertsQueries.length) return;
    fromCache = [...snapshots.values()].some(value => value.fromCache);
    const documents = new Map([...snapshots.values()].flatMap(value => value.docs).map(item => [item.id, item]));
    if (fromCache && !serverSnapshotDelivered && documents.size === 0) return;
    const now = Date.now();
    entries = [...documents.values()]
      .map(item => ({ id: item.id, data: item.data() }))
      .filter(({ data }) => mobileAlertStatus(data, now) && alertInArea(data, barangayId))
      .sort((a, b) => (alertTimestampMillis(b.data.publishedAt ?? b.data.createdAt) ?? 0)
        - (alertTimestampMillis(a.data.publishedAt ?? a.data.createdAt) ?? 0))
      .map(({ id, data }) => ({ alert: alertCardFromDoc(id, data), expiresAt: data.validityMode==='manual'?null:alertTimestampMillis(data.expiresAt) }));
    expiry.refresh();
    if (!fromCache) {
      serverSnapshotDelivered = true;
      void AsyncStorage.setItem(key, JSON.stringify({ cachedAt: now, entries })).catch(() => undefined);
    }
  }, error => {
    fromCache = true;
    onError(error);
  }));
  return () => {
    active = false;
    expiry.stop();
    unsubscribes.forEach(unsubscribe => unsubscribe());
  };
}

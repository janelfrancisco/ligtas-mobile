import AsyncStorage from '@react-native-async-storage/async-storage';
import { collection, doc, getDoc, onSnapshot, where, query, type Unsubscribe } from 'firebase/firestore';

import { isPublished, alertInArea } from '@/services/validation';
import { alertCacheKey, filterCachedAlerts } from '@/services/alertCache';
import { db } from '@/services/firebase';
import type { AlertCardData } from '@/components/alerts/AlertCard';
import type { AlertStatus } from '@/components/alerts/AlertStatusBadge';

function toDateText(value: any) {
  const date = value?.toDate ? value.toDate() : value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return 'Draft';

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function toCategory(data: any): AlertCardData['category'] {
  const severity = String(data.severityLevel ?? data.severity ?? '').toLowerCase();
  const type = String(data.alertType ?? data.type ?? '').toLowerCase();

  if (severity === 'high' || severity === 'critical' || type.includes('evacuation')) return 'Critical';
  if (type.includes('weather') || type.includes('flood') || type.includes('rain')) return 'Weather';
  return 'Community';
}

function alertStatus(data: any): AlertStatus {
  const raw = String(data.status ?? '').toLowerCase();
  if (raw.includes('resolve')) return 'Resolved';
  if (raw.includes('monitor') || raw.includes('draft')) return 'Monitoring';
  return 'Active';
}

function isPublishedAlert(data: any) {
  return isPublished(data);
}

export type AlertSnapshotInfo = { fromCache: boolean; stale: boolean };

function timestampMillis(value: any): number | null {
  const millis = value?.toMillis?.() ?? value?.toDate?.()?.getTime() ?? (value ? new Date(value).getTime() : null);
  return typeof millis === 'number' && Number.isFinite(millis) ? millis : null;
}

function alertCardFromDoc(id: string, data: any): AlertCardData {
  return {
    id,
    displayId: typeof data.displayId === 'string' && data.displayId ? data.displayId : id,
    category: toCategory(data),
    title: data.title ?? data.alertType ?? 'Flood alert',
    description: data.message ?? data.description ?? 'No details provided.',
    source: data.createdBy?.includes('lgu') ? 'LGU' : data.source ?? 'MDRRMO',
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
};

function alertDetailsFromDoc(id: string, data: any): SavedAlertDetails {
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
    issuedBy: data.createdBy?.includes('lgu') ? 'LGU' : data.source ?? 'MDRRMO',
    timestamp: data.status === 'draft' ? 'Draft' : toDateText(data.publishedAt ?? data.createdAt),
    description: data.message ?? data.description ?? 'No details provided.',
    affectedAreas,
    recommendations: Array.isArray(data.recommendations) ? data.recommendations.map(String) : [],
    status: alertStatus(data),
  };
}

export async function getAlertDetails(id: string) {
  const snapshot = await getDoc(doc(db, 'alerts', id));
  if (!snapshot.exists()) return null;
  if (!isPublishedAlert(snapshot.data())) return null;
  return alertDetailsFromDoc(snapshot.id, snapshot.data());
}

export function watchAlerts(onChange: (alerts: AlertCardData[], info?: AlertSnapshotInfo) => void, onError?: (error?: unknown) => void, barangayId?: string | null): Unsubscribe {
  const alertsQuery = query(collection(db, 'alerts'), where('status', 'in', ['active', 'published', 'monitoring', 'Active', 'Published', 'Monitoring']));
  const key = alertCacheKey(barangayId);
  let active = true;
  let serverSnapshotDelivered = false;
  let snapshotCacheHasAlerts = false;
  void AsyncStorage.getItem(key).then((cached) => {
    if (!active || serverSnapshotDelivered || snapshotCacheHasAlerts || !cached) return;
    const savedAlerts = filterCachedAlerts(cached);
    if (savedAlerts) onChange(savedAlerts, { fromCache: true, stale: true });
  }).catch(() => undefined);
  const unsubscribe = onSnapshot(
    alertsQuery,
    { includeMetadataChanges: true },
    (snapshot) => {
      const docs = snapshot.docs.filter((item) => isPublishedAlert(item.data()) && alertInArea(item.data(), barangayId)).sort((a, b) => {
      const time = (data: any) => (data.publishedAt ?? data.createdAt)?.toMillis?.() ?? 0;
      return time(b.data()) - time(a.data());
      });
      const alerts = docs.map((item) => alertCardFromDoc(item.id, item.data()));
      const fromCache = snapshot.metadata.fromCache;
      serverSnapshotDelivered = !fromCache;
      snapshotCacheHasAlerts = fromCache && alerts.length > 0;
      onChange(alerts, { fromCache, stale: fromCache });
      if (!fromCache) {
        const entries = docs.map((item, index) => ({ alert: alerts[index], expiresAt: timestampMillis(item.data().expiresAt) }));
        void AsyncStorage.setItem(key, JSON.stringify({ cachedAt: Date.now(), entries })).catch(() => undefined);
      }
    },
    (error) => onError?.(error),
  );
  return () => {
    active = false;
    unsubscribe();
  };
}

import { collection, doc, getDoc, onSnapshot, orderBy, query, type Unsubscribe } from 'firebase/firestore';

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
  const raw = String(data.status ?? '').toLowerCase();
  return !raw.includes('draft') && !raw.includes('resolved') && !raw.includes('closed');
}

export type FirestoreAlertDetails = {
  id: string;
  severity: AlertCardData['category'];
  title: string;
  issuedBy: string;
  timestamp: string;
  description: string;
  affectedAreas: string[];
  recommendations: string[];
  status: AlertStatus;
};

function alertDetailsFromDoc(id: string, data: any): FirestoreAlertDetails {
  const scope = data.locationScope;
  const affectedAreas = Array.isArray(data.affectedAreas)
    ? data.affectedAreas.map(String)
    : Array.isArray(scope?.barangayIds)
      ? scope.barangayIds.map(String)
      : [];

  return {
    id,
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

export function watchAlerts(onChange: (alerts: AlertCardData[]) => void, onError?: () => void): Unsubscribe {
  const alertsQuery = query(collection(db, 'alerts'), orderBy('createdAt', 'desc'));
  return onSnapshot(
    alertsQuery,
    (snapshot) => onChange(snapshot.docs.filter((item) => isPublishedAlert(item.data())).map((item) => {
      const data = item.data();
      return {
        id: item.id,
        category: toCategory(data),
        title: data.title ?? data.alertType ?? 'Flood alert',
        description: data.message ?? data.description ?? 'No details provided.',
        source: data.createdBy?.includes('lgu') ? 'LGU' : data.source ?? 'MDRRMO',
        timestamp: data.status === 'draft' ? 'Draft' : toDateText(data.publishedAt ?? data.createdAt),
      };
    })),
    () => onError?.(),
  );
}

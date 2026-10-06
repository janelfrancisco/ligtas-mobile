import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';

import { db } from '@/services/firebase';
import { timestampText } from '@/services/firestoreMappers';
import type { OfficialAlertCategory, OfficialAlertPriority } from '@/services/officialAlerts';
import { useAuth } from './AuthContext';

export type OfficialAlertStatus = 'Draft' | 'Active' | 'Resolved' | 'Closed';
export type OfficialAlert = {
  id: string;
  category: OfficialAlertCategory;
  priority: OfficialAlertPriority;
  status: OfficialAlertStatus;
  title: string;
  description: string;
  message: string;
  date: string;
  timeAgo: string;
  issuedBy: string;
  affectedAreas: string[];
  isRead: boolean;
};

type Value = {
  alerts: OfficialAlert[];
  loading: boolean;
  error: boolean;
  retry: () => void;
  canManageAlerts: boolean;
  unreadCount: number;
  getAlert: (id: string) => OfficialAlert | undefined;
  markAsRead: (id: string) => void;
};

const Context = createContext<Value | undefined>(undefined);

export function OfficialAlertsProvider({ children }: { children: ReactNode }) {
  const { initializing, user } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const [snapshotState, setSnapshotState] = useState<{ owner: typeof user; attempt: number; alerts: OfficialAlert[]; error: boolean } | null>(null);
  const [readState, setReadState] = useState<{ owner: typeof user; ids: string[] } | null>(null);
  const canRead = user?.role === 'BARANGAY_OFFICIAL' || user?.role === 'LGU_ADMIN';

  useEffect(() => {
    if (initializing || !canRead) return undefined;
    const alertsQuery = query(collection(db, 'alerts'), orderBy('createdAt', 'desc'));
    return onSnapshot(alertsQuery, (snapshot) => {
      setSnapshotState({ owner: user, attempt, error: false, alerts: snapshot.docs
        .filter((item) => officialCanSeeAlert(item.data(), user))
        .map((item) => alertFromDoc(item.id, item.data(), false)) });
    }, (error) => {
      console.error('Official alerts sync failed:', error);
      setSnapshotState({ owner: user, attempt, error: true, alerts: [] });
    });
  }, [initializing, canRead, user, attempt]);

  const value = useMemo(() => {
    const current = canRead && snapshotState?.owner === user && snapshotState?.attempt === attempt ? snapshotState : null;
    const alerts = (current?.alerts ?? []).map(alert => ({ ...alert, isRead: readState?.owner === user && readState.ids.includes(alert.id) }));
    return {
      alerts,
      loading: initializing || (canRead && !current),
      error: current?.error ?? false,
      retry: () => setAttempt(value => value + 1),
      canManageAlerts: user?.role === 'LGU_ADMIN',
      unreadCount: alerts.filter(alert => !alert.isRead).length,
      getAlert: (id: string) => alerts.find(alert => alert.id === id),
      markAsRead: (id: string) => setReadState(current => ({ owner: user, ids: Array.from(new Set([...(current?.owner === user ? current.ids : []), id])) })),
    };
  }, [snapshotState, readState, user, initializing, canRead, attempt]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useOfficialAlerts() {
  const context = useContext(Context);
  if (!context) throw new Error('useOfficialAlerts must be used within OfficialAlertsProvider');
  return context;
}

function alertFromDoc(id: string, data: any, isRead: boolean): OfficialAlert {
  const title = String(data.title ?? data.alertType ?? 'Flood alert');
  const message = String(data.message ?? data.description ?? 'No details provided.');
  const status = statusFromData(data);
  const scope = data.locationScope;
  const affectedAreas = Array.isArray(data.affectedAreas)
    ? data.affectedAreas.map(String)
    : Array.isArray(scope?.barangayIds)
      ? scope.barangayIds.map(String)
      : [];

  return {
    id,
    category: categoryFromData(data),
    priority: priorityFromData(data),
    status,
    title,
    description: message,
    message,
    date: status === 'Draft' ? 'Draft' : timestampText(data.publishedAt ?? data.createdAt, 'Recently'),
    timeAgo: timestampText(data.createdAt ?? data.updatedAt, 'Recently'),
    issuedBy: String(data.source ?? data.issuedBy ?? (String(data.createdBy ?? '').includes('lgu') ? 'LGU' : 'MDRRMO')),
    affectedAreas,
    isRead,
  };
}

function statusFromData(data: any): OfficialAlertStatus {
  const raw = String(data.status ?? '').toLowerCase();
  if (raw.includes('draft')) return 'Draft';
  if (raw.includes('resolve')) return 'Resolved';
  if (raw.includes('closed')) return 'Closed';
  return 'Active';
}

function isPublishedStatus(data: any) {
  const status = statusFromData(data);
  return status === 'Active';
}

function officialCanSeeAlert(data: any, user: any) {
  if (user?.role === 'LGU_ADMIN') return true;
  if (user?.role !== 'BARANGAY_OFFICIAL') return false;
  if (!isPublishedStatus(data)) return false;

  const barangayId = user.barangayId;
  const scope = data.locationScope;
  const scopeType = String(scope?.type ?? data.coverageArea ?? '').toLowerCase();
  const scopedBarangays = Array.isArray(scope?.barangayIds) ? scope.barangayIds.map(String) : [];

  if (scopeType === 'municipality' || scopedBarangays.length === 0) return true;
  return typeof barangayId === 'string' && scopedBarangays.includes(barangayId);
}

function priorityFromData(data: any): OfficialAlertPriority {
  const raw = String(data.priority ?? data.severityLevel ?? data.severity ?? '').toLowerCase();
  if (raw.includes('critical')) return 'Critical';
  if (raw.includes('high') || raw.includes('severe')) return 'High';
  return 'Normal';
}

function categoryFromData(data: any): OfficialAlertCategory {
  const raw = String(data.category ?? data.alertType ?? data.type ?? '').toLowerCase();
  if (raw.includes('evac')) return 'Evacuation Notice';
  if (raw.includes('road')) return 'Road Advisory';
  if (raw.includes('weather') || raw.includes('rain')) return 'Weather Advisory';
  if (raw.includes('flood')) return 'Flood Warning';
  if (raw.includes('operation')) return 'Operations';
  return 'General Announcement';
}

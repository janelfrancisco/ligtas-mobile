import { mobileAlertStatus } from '@/services/alertFeed';
import { watchExpiry } from '@/services/alerts';
import { alertTimestampMillis } from '@/services/validation';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';

import { alertInArea, isPublished } from '@/services/validation';
import { useNotifications } from './NotificationsContext';
import { db } from '@/services/firebase';
import { timestampText } from '@/services/firestoreMappers';
import type { OfficialAlertCategory, OfficialAlertPriority } from '@/services/officialAlerts';
import { useAuth } from './AuthContext';

export type OfficialAlertStatus = 'Draft' | 'Active' | 'Expired' | 'Resolved' | 'Closed';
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
  publishedAt: number | null;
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
  const { isRead: isNotificationRead, markAsRead } = useNotifications();
  const canRead = user?.role === 'BARANGAY_OFFICIAL' || user?.role === 'LGU_ADMIN';

  useEffect(() => {
    if (initializing || !canRead) return undefined;
    const alertsQuery = query(collection(db, 'alerts'), orderBy('createdAt', 'desc'));
    let records: {id:string;data:any}[] = [];
    const expiry = watchExpiry(() => {
      const visible = records.filter(item => officialCanSeeAlert(item.data, user));
      const alerts = visible.map(item => alertFromDoc(item.id, item.data, false))
        .sort((left,right) => Number(left.status === 'Expired') - Number(right.status === 'Expired') || (right.publishedAt ?? 0) - (left.publishedAt ?? 0));
      setSnapshotState({owner:user,attempt,error:false,alerts});
      const deadlines = visible.filter(item => item.data.validityMode !== 'manual').map(item => alertTimestampMillis(item.data.expiresAt)).filter((time): time is number => time !== null && time > Date.now());
      return deadlines.length ? Math.min(...deadlines) : null;
    });
    const stop = onSnapshot(alertsQuery, snapshot => {
      records = snapshot.docs.map(item => ({id:item.id,data:item.data()}));
      expiry.refresh();
    }, error => {
      console.error('Official alerts sync failed:', error);
      expiry.stop();
      setSnapshotState({owner:user,attempt,error:true,alerts:[]});
    });
    return () => { expiry.stop(); stop(); };
  }, [initializing, canRead, user, attempt]);

  const value = useMemo(() => {
    const current = canRead && snapshotState?.owner === user && snapshotState?.attempt === attempt ? snapshotState : null;
    const alerts = (current?.alerts ?? []).map(alert => ({ ...alert, isRead: isNotificationRead(`alert:${alert.id}`) }));
    return {
      alerts,
      loading: initializing || (canRead && !current),
      error: current?.error ?? false,
      retry: () => setAttempt(value => value + 1),
      canManageAlerts: user?.role === 'LGU_ADMIN',
      unreadCount: alerts.filter(alert => alert.status === 'Active' && !alert.isRead).length,
      getAlert: (id: string) => alerts.find(alert => alert.id === id),
      markAsRead: (id: string) => markAsRead(`alert:${id}`),
    };
  }, [snapshotState, isNotificationRead, markAsRead, user, initializing, canRead, attempt]);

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
    publishedAt: alertTimestampMillis(data.publishedAt ?? data.createdAt),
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
  const feedStatus = mobileAlertStatus(data);
  if (feedStatus) return feedStatus;
  const raw = String(data.status ?? '').toLowerCase();
  if (raw.includes('draft')) return 'Draft';
  if (raw.includes('resolve')) return 'Resolved';
  if (raw.includes('closed') || raw.includes('archive') || !isPublished(data)) return 'Closed';
  return 'Active';
}

function officialCanSeeAlert(data: any, user: any) {
  if (String(data.status ?? '').toLowerCase() === 'draft') return false;
  if (!mobileAlertStatus(data)) return false;
  if (user?.role === 'LGU_ADMIN') return true;
  return user?.role === 'BARANGAY_OFFICIAL'
    && alertInArea(data, user.barangayId);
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

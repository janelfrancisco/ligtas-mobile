import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { collection, onSnapshot, orderBy, query } from 'firebase/firestore';

import { db } from '@/services/firebase';
import { timestampText } from '@/services/firestoreMappers';

export type OfficialAlertPriority = 'Critical' | 'High' | 'Normal';
export type OfficialAlertCategory = 'Flood Warning' | 'Evacuation Notice' | 'Road Advisory' | 'Weather Advisory' | 'General Announcement' | 'Operations';
export type OfficialAlert = {
  id: string;
  category: OfficialAlertCategory;
  priority: OfficialAlertPriority;
  title: string;
  description: string;
  message: string;
  date: string;
  timeAgo: string;
  issuedBy: string;
  isRead: boolean;
};

type Value = {
  alerts: OfficialAlert[];
  unreadCount: number;
  getAlert: (id: string) => OfficialAlert | undefined;
  markAsRead: (id: string) => void;
};

const Context = createContext<Value | undefined>(undefined);

export function OfficialAlertsProvider({ children }: { children: ReactNode }) {
  const [alerts, setAlerts] = useState<OfficialAlert[]>([]);
  const [readIds, setReadIds] = useState<string[]>([]);

  useEffect(() => {
    const alertsQuery = query(collection(db, 'alerts'), orderBy('createdAt', 'desc'));
    return onSnapshot(alertsQuery, (snapshot) => {
      setAlerts(snapshot.docs.map((item) => alertFromDoc(item.id, item.data(), readIds.includes(item.id))));
    }, (error) => {
      console.error('Official alerts sync failed:', error);
      setAlerts([]);
    });
  }, [readIds]);

  const value = useMemo(() => ({
    alerts,
    unreadCount: alerts.filter((alert) => !alert.isRead).length,
    getAlert: (id: string) => alerts.find((alert) => alert.id === id),
    markAsRead: (id: string) => setReadIds((current) => current.includes(id) ? current : [...current, id]),
  }), [alerts]);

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
  const status = String(data.status ?? '').toLowerCase();

  return {
    id,
    category: categoryFromData(data),
    priority: priorityFromData(data),
    title,
    description: message,
    message,
    date: status === 'draft' ? 'Draft' : timestampText(data.publishedAt ?? data.createdAt, 'Recently'),
    timeAgo: timestampText(data.createdAt ?? data.updatedAt, 'Recently'),
    issuedBy: String(data.source ?? data.issuedBy ?? (String(data.createdBy ?? '').includes('lgu') ? 'LGU' : 'MDRRMO')),
    isRead,
  };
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

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

export type OfficialAlertPriority = 'Critical' | 'High' | 'Normal';
export type OfficialAlertCategory = 'Flood Warning' | 'Evacuation Notice' | 'Road Advisory' | 'Weather Advisory' | 'General Announcement' | 'Operations';
export type OfficialAlert = { id: string; category: OfficialAlertCategory; priority: OfficialAlertPriority; title: string; description: string; message: string; date: string; timeAgo: string; issuedBy: string; isRead: boolean };

const initialAlerts: OfficialAlert[] = [
  { id: 'evacuation-notice', category: 'Evacuation Notice', priority: 'Critical', title: 'Evacuation notice for riverbank areas', description: 'Residents near the riverbanks are advised to evacuate.', message: 'Residents in flood-prone areas near the riverbanks are advised to proceed to the nearest designated evacuation center and follow instructions from barangay officials.', date: 'August 27, 2026 · 5:00 AM', timeAgo: '5 hours ago', issuedBy: 'MDRRMO', isRead: false },
  { id: 'flood-warning', category: 'Flood Warning', priority: 'High', title: 'Flooding possible in low-lying areas', description: 'Heavy rainfall may cause flooding in low-lying areas.', message: 'Heavy rainfall may cause flooding in low-lying areas. Monitor local conditions, share verified updates, and assist residents who may need evacuation support.', date: 'August 27, 2026 · 8:00 AM', timeAgo: '2 hours ago', issuedBy: 'MDRRMO', isRead: false },
  { id: 'road-advisory', category: 'Road Advisory', priority: 'Normal', title: 'San Vicente Road temporarily closed', description: 'Temporary road closure reported along San Vicente Road.', message: 'A temporary road closure has been reported along San Vicente Road while clearing operations are underway. Use alternate routes until a further advisory is issued.', date: 'August 26, 2026 · 4:30 PM', timeAgo: 'Yesterday', issuedBy: 'LGU', isRead: true },
  { id: 'weather-advisory', category: 'Weather Advisory', priority: 'High', title: 'Moderate to heavy rainfall expected', description: 'Moderate to heavy rainfall is expected.', message: 'Moderate to heavy rainfall is expected in the area. Barangay officials are advised to monitor local conditions and coordinate with emergency responders when needed.', date: 'August 26, 2026 · 2:00 PM', timeAgo: 'Yesterday', issuedBy: 'PAGASA', isRead: true },
  { id: 'general-announcement', category: 'General Announcement', priority: 'Normal', title: 'Continue monitoring local conditions', description: 'Officials are reminded to report significant changes.', message: 'Barangay officials are reminded to monitor local conditions and report significant changes through the established reporting channels.', date: 'August 25, 2026 · 9:00 AM', timeAgo: '2 days ago', issuedBy: 'LGU', isRead: true },
];

type Value = { alerts: OfficialAlert[]; unreadCount: number; getAlert: (id: string) => OfficialAlert | undefined; markAsRead: (id: string) => void };
const Context = createContext<Value | undefined>(undefined);

export function OfficialAlertsProvider({ children }: { children: ReactNode }) {
  const [alerts, setAlerts] = useState(initialAlerts);
  const value = useMemo(() => ({ alerts, unreadCount: alerts.filter((alert) => !alert.isRead).length, getAlert: (id: string) => alerts.find((alert) => alert.id === id), markAsRead: (id: string) => setAlerts((current) => current.map((alert) => alert.id === id ? { ...alert, isRead: true } : alert)) }), [alerts]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useOfficialAlerts() { const context = useContext(Context); if (!context) throw new Error('useOfficialAlerts must be used within OfficialAlertsProvider'); return context; }

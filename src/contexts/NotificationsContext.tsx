import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

export type NotificationKind = 'evacuation' | 'report' | 'household' | 'system';

export type AppNotification = {
  id: string;
  kind: NotificationKind;
  title: string;
  message: string;
  timestamp: string;
  group: 'Today' | 'Earlier';
  read: boolean;
};

const initialNotifications: AppNotification[] = [
  { id: 'evacuation-san-roque', kind: 'evacuation', title: 'Evacuation Update', message: 'Evacuation order issued for Barangay San Roque.', timestamp: '10:30 AM', group: 'Today', read: false },
  { id: 'report-verified', kind: 'report', title: 'Report Update', message: 'Your flood report has been verified.', timestamp: '9:42 AM', group: 'Today', read: false },
  { id: 'household-registered', kind: 'household', title: 'Household Update', message: 'Your household registration was successful.', timestamp: 'Yesterday', group: 'Earlier', read: true },
  { id: 'account-updated', kind: 'system', title: 'System Update', message: 'Your account information was updated.', timestamp: 'Aug 7', group: 'Earlier', read: false },
];

type NotificationsContextValue = {
  notifications: AppNotification[];
  unreadCount: number;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
};

const NotificationsContext = createContext<NotificationsContextValue | undefined>(undefined);

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const [notifications, setNotifications] = useState(initialNotifications);

  const value = useMemo(() => ({
    notifications,
    unreadCount: notifications.filter((notification) => !notification.read).length,
    markAsRead: (id: string) => setNotifications((current) => current.map((notification) => notification.id === id ? { ...notification, read: true } : notification)),
    markAllAsRead: () => setNotifications((current) => current.map((notification) => ({ ...notification, read: true }))),
  }), [notifications]);

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications() {
  const context = useContext(NotificationsContext);
  if (!context) throw new Error('useNotifications must be used within NotificationsProvider');
  return context;
}

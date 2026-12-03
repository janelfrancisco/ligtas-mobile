import AsyncStorage from '@react-native-async-storage/async-storage';
import { collection, doc, onSnapshot, query, where, updateDoc, arrayUnion, serverTimestamp, type Timestamp, type Unsubscribe } from 'firebase/firestore';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { useEmergencyMode } from '@/contexts/EmergencyModeContext';
import { db } from '@/services/firebase';
import { isPublished } from '@/services/validation';
import { timestampText } from '@/services/firestoreMappers';
import type { User } from '@/services/api';
import type { EmergencyModeState } from '@/services/emergencyModeState';

export type NotificationKind = 'alert' | 'evacuation' | 'report' | 'household' | 'system' | 'emergency';
export type NotificationPreference = 'Flood Alerts' | 'Evacuation Updates' | 'Report Updates' | 'Household Updates';

export type AppNotification = {
  id: string;
  kind: NotificationKind;
  title: string;
  message: string;
  timestamp: string;
  group: 'Today' | 'Earlier';
  read: boolean;
  targetId?: string;
  sortAt?: number;
};

type NotificationsContextValue = {
  notifications: AppNotification[];
  unreadCount: number;
  preferences: Record<NotificationPreference, boolean>;
  setPreference: (preference: NotificationPreference, value: boolean) => void;
  markAsRead: (id: string) => void;
  isRead: (id: string) => boolean;
  markAllAsRead: () => void;
};

const NotificationsContext = createContext<NotificationsContextValue | undefined>(undefined);
const defaultPreferences: Record<NotificationPreference, boolean> = {
  'Flood Alerts': true,
  'Evacuation Updates': true,
  'Report Updates': true,
  'Household Updates': true,
};

function readStorageKey(userId?: string | null) {
  return `ligtas:read-notifications:${userId ?? 'guest'}`;
}

function preferenceStorageKey(userId?: string | null) {
  return `ligtas:notification-preferences:${userId ?? 'guest'}`;
}

function toDate(value: unknown) {
  if (value && typeof value === 'object' && 'toDate' in value) {
    return (value as Timestamp).toDate();
  }

  if (typeof value === 'string' || typeof value === 'number' || value instanceof Date) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  return null;
}

function groupForDate(value: unknown): AppNotification['group'] {
  const date = toDate(value);
  if (!date) return 'Earlier';

  const today = new Date();
  return date.getFullYear() === today.getFullYear()
    && date.getMonth() === today.getMonth()
    && date.getDate() === today.getDate()
    ? 'Today'
    : 'Earlier';
}

function sortDate(value: unknown) {
  return toDate(value)?.getTime() ?? 0;
}

function isPublishedAlert(data: any) {
  return isPublished(data);
}

function alertKind(data: any): NotificationKind {
  const text = `${data.alertType ?? ''} ${data.type ?? ''} ${data.title ?? ''}`.toLowerCase();
  return text.includes('evac') ? 'evacuation' : 'alert';
}

function normalizeBarangay(value?: string | null) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/^barangay[_\s-]*/, '')
    .replace(/[_\s-]+/g, '')
    .replace(/1st/g, 'first')
    .replace(/2nd/g, 'second');
}

function alertBarangayValues(data: any) {
  const scope = data.locationScope;
  const values = [
    data.barangayId,
    data.barangay,
    data.barangayName,
    ...(Array.isArray(data.barangayIds) ? data.barangayIds : []),
    ...(Array.isArray(data.affectedAreas) ? data.affectedAreas : []),
    ...(Array.isArray(scope?.barangayIds) ? scope.barangayIds : []),
  ];

  return values.map((value) => normalizeBarangay(String(value ?? ''))).filter(Boolean);
}

type NotificationRecipient = Pick<User, 'id' | 'role' | 'barangayId'>;
function isAlertRelevantToUser(data: any, user: NotificationRecipient | null) {
  if (!user) return false;
  if (user.role === 'LGU_ADMIN') return true;

  if (data.coverageArea === 'municipality' || data.locationScope?.type === 'municipality') return true;
  const scopedBarangays = alertBarangayValues(data);
  if (!scopedBarangays.length) return true;

  const userBarangay = normalizeBarangay(user.barangayId);
  if (!userBarangay) return user.role === 'BARANGAY_OFFICIAL';

  return scopedBarangays.includes(userBarangay);
}

function alertTitle(data: any) {
  return String(data.title ?? data.alertType ?? 'New safety alert');
}

function alertMessage(data: any) {
  const title = alertTitle(data);
  const message = String(data.message ?? data.description ?? '');
  return !message || message === title ? 'New LGU advisory posted.' : message;
}

function notificationFromAlert(id: string, data: any, readIds: string[], user: NotificationRecipient | null): AppNotification | null {
  if (!isPublishedAlert(data)) return null;
  if (!isAlertRelevantToUser(data, user)) return null;

  const createdAt = data.publishedAt ?? data.createdAt ?? data.updatedAt;
  const notificationId = `alert:${id}`;
  const kind = alertKind(data);

  return {
    id: notificationId,
    kind,
    title: alertTitle(data),
    message: alertMessage(data),
    timestamp: timestampText(createdAt, 'Recently'),
    group: groupForDate(createdAt),
    read: readIds.includes(notificationId),
    targetId: id,
    sortAt: sortDate(createdAt),
  };
}

function datedNotification(notification: AppNotification, dateSource: unknown) {
  return { notification, dateValue: sortDate(dateSource) };
}

function normalizeStatus(value: unknown) {
  return String(value ?? '').toLowerCase();
}

function isOwnReport(data: any, userId?: string | null) {
  if (!userId) return false;
  return data.reporterId === userId || data.createdBy === userId || data.userId === userId;
}

function notificationFromReport(id: string, data: any, readIds: string[], userId?: string | null): AppNotification | null {
  if (!isOwnReport(data, userId)) return null;

  const status = normalizeStatus(data.verification ?? data.status);
  if (!status.includes('verified') && !status.includes('rejected') && !status.includes('resolved')) return null;

  const updatedAt = data.verifiedAt ?? data.updatedAt ?? data.createdAt;
  const displayStatus = status.includes('reject') ? 'rejected' : status.includes('resolve') ? 'resolved' : 'verified';
  const notificationId = `report:${id}:${displayStatus}`;

  return {
    id: notificationId,
    kind: 'report',
    title: 'Report Update',
    message: `Your report at ${String(data.location ?? 'your selected location')} was ${displayStatus}.`,
    timestamp: timestampText(updatedAt, 'Recently'),
    group: groupForDate(updatedAt),
    read: readIds.includes(notificationId),
    targetId: id,
    sortAt: sortDate(updatedAt),
  };
}

function householdNotification(user: User | null, readIds: string[]): AppNotification | null {
  if (!user?.householdId) return null;
  const id = `household:${user.householdId}`;

  return {
    id,
    kind: 'household',
    title: 'Household Membership Approved',
    message: `Household ${user.householdId} is connected to your profile.`,
    timestamp: 'Recently',
    group: 'Earlier',
    read: readIds.includes(id),
    targetId: user.householdId,
    sortAt: 0,
  };
}

function isEnabledByPreference(notification: AppNotification, preferences: Record<NotificationPreference, boolean>) {
  if (notification.kind === 'emergency') return preferences['Flood Alerts'];
  if (notification.kind === 'alert') return preferences['Flood Alerts'];
  if (notification.kind === 'evacuation') return preferences['Evacuation Updates'];
  if (notification.kind === 'report') return preferences['Report Updates'];
  if (notification.kind === 'household') return preferences['Household Updates'];
  return true;
}

function emergencyNotification(mode: EmergencyModeState | null, readIds: string[], user: User | null): AppNotification | null {
  if (user?.role !== 'RESIDENT' || !mode?.active) return null;
  const id = `emergency:${mode.revision}:${mode.changedAtMillis ?? ''}`;
  const date = mode.changedAtMillis === null ? null : new Date(mode.changedAtMillis);
  return {
    id, kind: 'emergency', title: 'Emergency mode activated',
    message: 'LGU or MDRRMO personnel activated emergency mode. Your resident interface is now in emergency mode.',
    timestamp: date ? timestampText(date, 'Recently') : 'Recently', group: groupForDate(date),
    read: readIds.includes(id), targetId: 'emergencyMode', sortAt: mode.changedAtMillis ?? 0,
  };
}

function membershipDecisionNotification(id: string, data: any, readIds: string[], uid: string): AppNotification | null {
  if (data.userId !== uid || !['Approved', 'Rejected'].includes(data.status)) return null;
  const key = `household-request:${id}`;
  const approved = data.status === 'Approved';
  const date = data.decidedAt ?? data.updatedAt ?? data.createdAt;
  return {
    id: key, kind: 'household', title: approved ? 'Household Request Approved' : 'Household Request Rejected',
    message: approved ? 'Your request to join the household has been approved.'
      : String(data.decisionReason ?? 'The household head rejected your request.'),
    timestamp: timestampText(date, 'Recently'), group: groupForDate(date), read: readIds.includes(key), targetId: data.householdId, sortAt: sortDate(date),
  };
}

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return <AccountNotificationsProvider key={user?.id ?? 'guest'}>{children}</AccountNotificationsProvider>;
}

function AccountNotificationsProvider({ children }: { children: ReactNode }) {
  const { user, initializing } = useAuth();
  const userId = user?.id;
  const role = user?.role;
  const barangayId = user?.barangayId;
  const recipient = useMemo(() => userId && role ? { id: userId, role, barangayId } : null, [userId, role, barangayId]);
  const { mode } = useEmergencyMode();
  const [readIds, setReadIds] = useState<string[]>([]);
  const [preferences, setPreferences] = useState<Record<NotificationPreference, boolean>>(defaultPreferences);
  const [alertNotifications, setAlertNotifications] = useState<AppNotification[]>([]);
  const [reportNotifications, setReportNotifications] = useState<AppNotification[]>([]);
  const [membershipNotifications, setMembershipNotifications] = useState<{ uid: string; items: AppNotification[] } | null>(null);

  useEffect(() => {
    let active = true;
    let remote = false;
    const uid = user?.id;
    void Promise.all([AsyncStorage.getItem(readStorageKey(uid)), AsyncStorage.getItem(preferenceStorageKey(uid))])
      .then(([reads, prefs]) => {
        if (!active || remote) return;
        setReadIds(reads ? JSON.parse(reads) : []);
        setPreferences(prefs ? { ...defaultPreferences, ...JSON.parse(prefs) } : defaultPreferences);
      }).catch(() => undefined);
    const stop = uid ? onSnapshot(doc(db, 'users', uid), (snapshot) => {
      if (!active) return;
      const data = snapshot.data();
      if (!data) return;
      remote = true;
      const reads = Array.isArray(data.readNotifications) ? data.readNotifications : [];
      const prefs = { ...defaultPreferences, ...data.notificationPreferences };
      setReadIds(reads); setPreferences(prefs);
      void AsyncStorage.multiSet([
        [readStorageKey(uid), JSON.stringify(reads)], [preferenceStorageKey(uid), JSON.stringify(prefs)],
      ]).catch(() => undefined);
    }, () => undefined) : undefined;
    return () => { active = false; stop?.(); };
  }, [user?.id]);

  useEffect(() => {
    if (initializing) return undefined;

    const unsubscribes: Unsubscribe[] = [];

    unsubscribes.push(onSnapshot(query(collection(db, 'alerts'), where('status', 'in', ['active', 'published', 'monitoring', 'Active', 'Published', 'Monitoring'])),  (snapshot) => {
      const next = snapshot.docs
        .map((item) => {
          const data = item.data();
          const notification = notificationFromAlert(item.id, data, [], recipient);
          return notification ? datedNotification(notification, data.publishedAt ?? data.createdAt ?? data.updatedAt) : null;
        })
        .filter((item): item is { notification: AppNotification; dateValue: number } => Boolean(item))
        .sort((a, b) => b.dateValue - a.dateValue)
        .map((item) => item.notification);
      setAlertNotifications(next);
    }, (error) => {
      console.error('Notification alerts sync failed:', error);
      setAlertNotifications([]);
    }));

    if (recipient?.id) {
      const uid = recipient.id;
      unsubscribes.push(onSnapshot(query(collection(db, 'householdRequests'), where('userId', '==', uid)), snapshot => {
        const items = snapshot.docs.map(item => membershipDecisionNotification(item.id, item.data(), [], uid))
          .filter((item): item is AppNotification => item !== null);
        setMembershipNotifications({ uid, items });
      }, () => undefined));
      unsubscribes.push(onSnapshot(query(collection(db, 'reports'), where('reporterId', '==', uid)),  (snapshot) => {
        const next = snapshot.docs
          .map((item) => {
            const data = item.data();
            const notification = notificationFromReport(item.id, data, [], uid);
            return notification ? datedNotification(notification, data.verifiedAt ?? data.updatedAt ?? data.createdAt) : null;
          })
          .filter((item): item is { notification: AppNotification; dateValue: number } => Boolean(item))
          .sort((a, b) => b.dateValue - a.dateValue)
          .map((item) => item.notification);
        setReportNotifications(next);
      }, (error) => {
        console.error('Notification reports sync failed:', error);
        setReportNotifications([]);
      }));
    }

    return () => unsubscribes.forEach((unsubscribe) => unsubscribe());
  }, [initializing, recipient]);

  const notifications = useMemo(() => {
    const household = householdNotification(user, readIds);
    const emergency = emergencyNotification(mode, readIds, user);
    return [
      ...(membershipNotifications?.uid === user?.id ? membershipNotifications?.items ?? [] : []),
      ...(emergency ? [emergency] : []),
      ...alertNotifications,
      ...reportNotifications,
      ...(household ? [household] : []),
    ].map((notification) => ({ ...notification, read: readIds.includes(notification.id) }))
      .filter((notification) => isEnabledByPreference(notification, preferences))
      .sort((a, b) => (b.sortAt ?? 0) - (a.sortAt ?? 0));
  }, [alertNotifications, preferences, readIds, reportNotifications, user, mode, membershipNotifications]);

  const persistReadIds = useCallback((nextIds: string[]) => {
    setReadIds(nextIds);
    if (userId) void updateDoc(doc(db, 'users', userId), { readNotifications: arrayUnion(...nextIds.slice(-1000)), updatedAt: serverTimestamp() }).catch(() => undefined);
    AsyncStorage.setItem(readStorageKey(userId), JSON.stringify(nextIds)).catch(() => undefined);
  }, [userId]);

  const persistPreferences = useCallback((nextPreferences: Record<NotificationPreference, boolean>) => {
    setPreferences(nextPreferences);
    if (userId) void updateDoc(doc(db, 'users', userId), { notificationPreferences: nextPreferences, updatedAt: serverTimestamp() }).catch(() => undefined);
    AsyncStorage.setItem(preferenceStorageKey(userId), JSON.stringify(nextPreferences)).catch(() => undefined);
  }, [userId]);

  const value = useMemo(() => ({
    notifications,
    isRead: (id: string) => readIds.includes(id),
    unreadCount: notifications.filter((notification) => !notification.read).length,
    preferences,
    setPreference: (preference: NotificationPreference, enabled: boolean) => {
      persistPreferences({ ...preferences, [preference]: enabled });
    },
    markAsRead: (id: string) => {
      if (readIds.includes(id)) return;
      persistReadIds([...readIds, id]);
    },
    markAllAsRead: () => persistReadIds(Array.from(new Set([...readIds, ...notifications.map((notification) => notification.id)]))),
  }), [notifications, preferences, readIds, persistPreferences, persistReadIds]);

  return <NotificationsContext.Provider value={value}>{children}</NotificationsContext.Provider>;
}

export function useNotifications() {
  const context = useContext(NotificationsContext);
  if (!context) throw new Error('useNotifications must be used within NotificationsProvider');
  return context;
}

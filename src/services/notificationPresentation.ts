export const NOTIFICATION_CHANNEL_VERSION = 1;
export const STANDARD_ALERT_CHANNEL = 'ligtas-alerts-standard-v1';
export const URGENT_ALERT_CHANNEL = 'ligtas-alerts-urgent-v1';

type NotificationData = Record<string, unknown>;
export function isUrgentAlert(data: NotificationData) {
  return ['alert', 'evacuation'].includes(String(data.kind)) &&
    ['high', 'critical'].includes(String(data.alertPriority ?? '').trim().toLowerCase());
}

/** Channel settings belong to the user after creation; never reset their choices. */
export async function prepareAndroidNotificationChannels(notifications: Pick<typeof import('expo-notifications'), 'getNotificationChannelAsync' | 'setNotificationChannelAsync' | 'AndroidImportance'>) {
  const channels = [
    { id: 'default', name: 'LigTAS Notifications', importance: notifications.AndroidImportance.MAX, sound: 'default', enableVibrate: true, vibrationPattern: [0, 250, 250, 250], lightColor: '#2563EB' },
    { id: STANDARD_ALERT_CHANNEL, name: 'Standard Alerts', importance: notifications.AndroidImportance.DEFAULT, sound: 'default', enableVibrate: false, lightColor: '#2563EB' },
    { id: URGENT_ALERT_CHANNEL, name: 'High and Critical Alerts', importance: notifications.AndroidImportance.HIGH, sound: 'default', enableVibrate: true, vibrationPattern: [0, 250, 250, 250], lightColor: '#DC2626' },
  ];
  for (const { id, ...settings } of channels) {
    if (!await notifications.getNotificationChannelAsync(id)) await notifications.setNotificationChannelAsync(id, settings);
  }
}

export function notificationIdentity(data: NotificationData, fallback: string) {
  return `${String(data.userId ?? '')}:${typeof data.notificationId === 'string' ? data.notificationId : fallback}`;
}

/** Do not generate a second local notification for a received remote push. */
export function createForegroundPresentation(currentUid: () => string | undefined, android = true) {
  const seen = new Set<string>();
  return (data: NotificationData, identifier: string) => {
    const hidden = { shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false };
    if (!currentUid() || data.userId !== currentUid()) return hidden;
    const key = notificationIdentity(data, identifier);
    if (seen.has(key)) return hidden;
    seen.add(key);
    if (seen.size > 500) seen.delete(seen.values().next().value!);
    const alert = ['alert', 'evacuation'].includes(String(data.kind));
    const urgent = isUrgentAlert(data);
    return { shouldShowBanner: !android || !alert || urgent, shouldShowList: true, shouldPlaySound: !android || !alert || urgent, shouldSetBadge: true };
  };
}

export function notificationDestination(data: NotificationData, uid: string, role?: string, emergencyActive?: boolean) {
  if (data.userId !== uid || typeof data.targetId !== 'string' || !data.targetId || data.targetId.includes('/')) return null;
  if (data.kind === 'alert' || data.kind === 'evacuation') return {pathname: '/alert-details' as const, params: {alertId: data.targetId}};
  if (data.kind === 'report') return {pathname: '/report-details' as const, params: {reportId: data.targetId}};
  if (data.kind === 'household') return {pathname: '/household' as const};
  if (data.kind === 'emergency' && role === 'RESIDENT' && emergencyActive) return {pathname: '/emergency/evacuation' as const};
  return null;
}

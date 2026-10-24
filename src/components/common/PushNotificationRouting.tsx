import { useEffect } from 'react';
import { router, useRootNavigationState } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { notificationModule } from '@/services/pushNotifications';

const handled = new Set<string>();
export function PushNotificationRouting() {
  const { user, initializing, hasSessionLogin } = useAuth();
  const uid = user?.id;
  const navigation = useRootNavigationState();
  useEffect(() => {
    if (!uid || initializing || !hasSessionLogin || !navigation?.key) return;
    let active = true;
    let stop: (() => void) | undefined;
    void notificationModule().then(async (notifications) => {
      if (!notifications || !active) return;
      const open = (response: import('expo-notifications').NotificationResponse | null) => {
        if (!active || !response) return;
        const request = response.notification.request;
        const data = request.content.data;
        if (!data || data.userId !== uid || handled.has(request.identifier)) return;
        const id = typeof data.targetId === 'string' ? data.targetId : '';
        if (!id || id.includes('/')) return;
        handled.add(request.identifier);
        if (data.kind === 'report') router.push({ pathname: '/report-details', params: { reportId: id } });
        else if (data.kind === 'household') router.push('/household');
        else if (data.kind === 'alert' || data.kind === 'evacuation') router.push({ pathname: '/alert-details', params: { alertId: id } });
        void notifications.clearLastNotificationResponseAsync().catch(() => undefined);
      };
      const listener = notifications.addNotificationResponseReceivedListener(open);
      stop = () => listener.remove();
      open(await notifications.getLastNotificationResponseAsync());
    }).catch(() => console.warn('Unable to open notification. You can still use the notification inbox.'));
    return () => { active = false; stop?.(); };
  }, [uid, initializing, hasSessionLogin, navigation?.key]);
  return null;
}

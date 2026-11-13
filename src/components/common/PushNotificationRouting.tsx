import { useEffect } from 'react';
import { router, useRootNavigationState } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { useEmergencyMode } from '@/contexts/EmergencyModeContext';
import { notificationModule, refreshRegisteredPushToken } from '@/services/pushNotifications';
import { pushErrorDiagnostic } from '@/services/pushNotificationRegistration';

const handled = new Set<string>();
export function PushNotificationRouting() {
  const { user, initializing, hasSessionLogin } = useAuth();
  const { loading: modeLoading, active: officialEmergencyActive } = useEmergencyMode();
  const uid = user?.id;
  const navigation = useRootNavigationState();
  useEffect(() => {
    if (!uid || initializing || !hasSessionLogin || !navigation?.key || (user?.role === 'RESIDENT' && modeLoading)) return;
    let active = true;
    let responseSubscription: { remove: () => void } | undefined;
    let tokenSubscription: { remove: () => void } | undefined;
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
        if (data.kind === 'emergency') {
          if (user?.role === 'RESIDENT' && officialEmergencyActive === true) router.replace('/emergency/evacuation');
        } else if (data.kind === 'report') router.push({ pathname: '/report-details', params: { reportId: id } });
        else if (data.kind === 'household') router.push('/household');
        else if (data.kind === 'alert' || data.kind === 'evacuation') router.push({ pathname: '/alert-details', params: { alertId: id } });
        void notifications.clearLastNotificationResponseAsync().catch(() => undefined);
      };
      responseSubscription = notifications.addNotificationResponseReceivedListener(open);
      tokenSubscription = notifications.addPushTokenListener((devicePushToken) => {
        void refreshRegisteredPushToken(devicePushToken).catch((error) => {
          console.warn('Unable to refresh the registered push token.', pushErrorDiagnostic(error));
        });
      });
      open(await notifications.getLastNotificationResponseAsync());
    }).catch(() => console.warn('Unable to open notification. You can still use the notification inbox.'));
    return () => { active = false; responseSubscription?.remove(); tokenSubscription?.remove(); };
  }, [uid, initializing, hasSessionLogin, navigation?.key, modeLoading, officialEmergencyActive, user?.role]);
  return null;
}

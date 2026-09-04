import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { arrayUnion, doc, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore';

import { auth, db } from '@/services/firebase';

export type PushRegistrationState = {
  enabled: boolean;
  token?: string | null;
  message?: string;
};

type NotificationsModule = typeof import('expo-notifications');

function isAndroidExpoGo() {
  return Platform.OS === 'android' && Constants.executionEnvironment === 'storeClient';
}

async function notificationModule(): Promise<NotificationsModule | null> {
  if (isAndroidExpoGo()) return null;

  const Notifications = await import('expo-notifications');
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });

  return Notifications;
}

function currentProjectId() {
  return Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
}

async function ensureAndroidChannel(Notifications: NotificationsModule) {
  if (Platform.OS !== 'android') return;

  await Notifications.setNotificationChannelAsync('default', {
    name: 'LigTAS Alerts',
    importance: Notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#2563EB',
  });
}

export async function getPushRegistrationState(): Promise<PushRegistrationState> {
  const currentUser = auth.currentUser;
  if (!currentUser) return { enabled: false, message: 'Please log in first.' };

  const snapshot = await getDoc(doc(db, 'users', currentUser.uid));
  const data = snapshot.exists() ? snapshot.data() : {};

  return {
    enabled: data.pushNotificationsEnabled === true,
    token: typeof data.expoPushToken === 'string' ? data.expoPushToken : null,
  };
}

export async function registerForPushNotifications(): Promise<PushRegistrationState> {
  const currentUser = auth.currentUser;
  if (!currentUser) return { enabled: false, message: 'Please log in first.' };

  const Notifications = await notificationModule();
  if (!Notifications) {
    await updateDoc(doc(db, 'users', currentUser.uid), {
      pushNotificationsEnabled: false,
      pushNotificationPermission: 'expo-go-android-unavailable',
      pushNotificationUpdatedAt: serverTimestamp(),
    }).catch(() => undefined);

    return {
      enabled: false,
      message: 'Android push notifications need a development build. Expo Go cannot create push tokens on SDK 54.',
    };
  }

  await ensureAndroidChannel(Notifications);

  if (!Device.isDevice) {
    return {
      enabled: false,
      message: 'Push notifications need a real phone or a development build device.',
    };
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const permission = await Notifications.requestPermissionsAsync();
    finalStatus = permission.status;
  }

  if (finalStatus !== 'granted') {
    await updateDoc(doc(db, 'users', currentUser.uid), {
      pushNotificationsEnabled: false,
      pushNotificationPermission: finalStatus,
      pushNotificationUpdatedAt: serverTimestamp(),
    });

    return {
      enabled: false,
      message: 'Notification permission was not granted.',
    };
  }

  const projectId = currentProjectId();
  if (!projectId) {
    await updateDoc(doc(db, 'users', currentUser.uid), {
      pushNotificationsEnabled: false,
      pushNotificationPermission: finalStatus,
      pushNotificationUpdatedAt: serverTimestamp(),
    });

    return {
      enabled: false,
      message: 'Expo project ID is missing. Push tokens need an EAS project/development build.',
    };
  }

  try {
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;

    await updateDoc(doc(db, 'users', currentUser.uid), {
      expoPushToken: token,
      pushTokens: arrayUnion(token),
      pushNotificationsEnabled: true,
      pushNotificationPermission: finalStatus,
      pushNotificationPlatform: Platform.OS,
      pushNotificationProjectId: projectId,
      pushNotificationUpdatedAt: serverTimestamp(),
    });

    return { enabled: true, token };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to generate Expo push token.';
    console.error('Push notification registration failed:', error);

    await updateDoc(doc(db, 'users', currentUser.uid), {
      pushNotificationsEnabled: false,
      pushNotificationPermission: finalStatus,
      pushNotificationError: message,
      pushNotificationUpdatedAt: serverTimestamp(),
    }).catch(() => undefined);

    return { enabled: false, message };
  }
}

export async function disablePushNotifications(): Promise<PushRegistrationState> {
  const currentUser = auth.currentUser;
  if (!currentUser) return { enabled: false, message: 'Please log in first.' };

  await updateDoc(doc(db, 'users', currentUser.uid), {
    pushNotificationsEnabled: false,
    pushNotificationUpdatedAt: serverTimestamp(),
  });

  return { enabled: false };
}

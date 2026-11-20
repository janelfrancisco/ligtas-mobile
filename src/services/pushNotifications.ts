import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { doc, getDoc, serverTimestamp, setDoc, deleteDoc } from 'firebase/firestore';
import { auth, db } from '@/services/firebase';
import { createForegroundPresentation, isUrgentAlert, prepareAndroidNotificationChannels, NOTIFICATION_CHANNEL_VERSION } from './notificationPresentation';
import {
  atPushStage,
  pushError,
  registerPushDevice,
  type PushRegistrationOperations,
} from '@/services/pushNotificationRegistration';

export type PushRegistrationState = { enabled: boolean };
type NotificationsModule = typeof import('expo-notifications');
type DevicePushToken = NonNullable<Parameters<NotificationsModule['getExpoPushTokenAsync']>[0]>['devicePushToken'];

const ownerKey = 'ligtas:push-owner';
const foregroundPresentation = createForegroundPresentation(() => auth.currentUser?.uid, Platform.OS === 'android');

export async function notificationModule(): Promise<NotificationsModule | null> {
  if (Platform.OS === 'web' || (Platform.OS === 'android' && Constants.executionEnvironment === 'storeClient')) return null;
  const notifications = await import('expo-notifications');
  notifications.setNotificationHandler({
    handleNotification: async notification => ({
      ...foregroundPresentation(notification.request.content.data ?? {}, notification.request.identifier),
      priority: isUrgentAlert(notification.request.content.data ?? {}) ? notifications.AndroidNotificationPriority.HIGH : notifications.AndroidNotificationPriority.DEFAULT,
    }),
  });
  if (Platform.OS === 'android') await prepareAndroidNotificationChannels(notifications);
  return notifications;
}

async function installationId() {
  const key = 'ligtas:notification-installation';
  const saved = await AsyncStorage.getItem(key);
  if (saved) return saved;
  const id = Crypto.randomUUID();
  await AsyncStorage.setItem(key, id);
  return id;
}

async function deviceRef(uid: string) {
  return doc(db, 'users', uid, 'devices', await installationId());
}

function configuredProjectId(): string {
  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  return typeof projectId === 'string' ? projectId.trim() : '';
}

export async function getPushRegistrationState(): Promise<PushRegistrationState> {
  const uid = auth.currentUser?.uid;
  if (!uid) return { enabled: false };
  const ref = await atPushStage('owner-storage', () => deviceRef(uid));
  const snapshot = await atPushStage('firestore-read', () => getDoc(ref));
  return { enabled: snapshot.data()?.enabled === true };
}

export async function registerForPushNotifications(): Promise<PushRegistrationState> {
  if (!auth.currentUser?.uid) throw pushError('authentication', 'no-auth');
  if (Platform.OS === 'web' || (Platform.OS === 'android' && Constants.executionEnvironment === 'storeClient')) {
    throw pushError('environment', Platform.OS === 'web' ? 'web' : 'expo-go');
  }
  if (!Device.isDevice) throw pushError('device', 'not-physical-device');

  const projectId = configuredProjectId();
  if (!projectId) throw pushError('configuration', 'missing-project-id');

  const notifications = await atPushStage('notification-module', notificationModule);
  if (!notifications) throw pushError('environment', 'expo-go');

  const operations: PushRegistrationOperations<DevicePushToken> = {
    currentUid: () => auth.currentUser?.uid ?? null,
    getPreviousOwner: () => AsyncStorage.getItem(ownerKey),
    prepareChannel: async () => {
      if (Platform.OS === 'android') {
        await prepareAndroidNotificationChannels(notifications);
      }
    },
    requestPermission: async () => {
      let permission = await notifications.getPermissionsAsync();
      if (permission.status !== 'granted' && permission.canAskAgain !== false) permission = await notifications.requestPermissionsAsync();
      return permission.status === 'granted';
    },
    getDevicePushToken: () => notifications.getDevicePushTokenAsync(),
    getExpoPushToken: async (id, devicePushToken) =>
      (await notifications.getExpoPushTokenAsync({ projectId: id, devicePushToken })).data,
    writeDeviceRegistration: async (uid, token) => {
      const ref = await deviceRef(uid);
      await setDoc(ref, { token, enabled: true, platform: Platform.OS, ...(Platform.OS === 'android' ? {notificationChannelVersion: NOTIFICATION_CHANNEL_VERSION} : {}), updatedAt: serverTimestamp() });
    },
    saveOwner: (uid) => AsyncStorage.setItem(ownerKey, uid),
  };

  await registerPushDevice(projectId, operations);
  return { enabled: true };
}

/** Upgrade channels for an existing opt-in without prompting or registering a new device. */
export async function syncRegisteredNotificationChannels(): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid || Platform.OS !== 'android') return;
  const owner = await AsyncStorage.getItem(ownerKey);
  if (owner && owner !== uid) return;
  const ref = await deviceRef(uid);
  const snapshot = await getDoc(ref);
  if (auth.currentUser?.uid !== uid || snapshot.data()?.enabled !== true || snapshot.data()?.notificationChannelVersion === NOTIFICATION_CHANNEL_VERSION) return;
  await setDoc(ref, {notificationChannelVersion: NOTIFICATION_CHANNEL_VERSION, updatedAt: serverTimestamp()}, {merge: true});
}

/** Keep an opted-in installation's Expo token current when its native token rotates. */
export async function refreshRegisteredPushToken(devicePushToken: DevicePushToken): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;

  const owner = await atPushStage('owner-storage', () => AsyncStorage.getItem(ownerKey));
  if (owner && owner !== uid) return;

  const ref = await atPushStage('owner-storage', () => deviceRef(uid));
  const snapshot = await atPushStage('firestore-read', () => getDoc(ref));
  const registration = snapshot.data();
  if (registration?.enabled !== true) return;

  const projectId = configuredProjectId();
  if (!projectId) throw pushError('configuration', 'missing-project-id');
  const notifications = await atPushStage('notification-module', notificationModule);
  if (!notifications) throw pushError('environment', 'expo-go');

  const token = await atPushStage('expo-token', async () =>
    (await notifications.getExpoPushTokenAsync({ projectId, devicePushToken })).data,
  );
  if (typeof token !== 'string' || !token.trim()) throw pushError('expo-token', 'missing-expo-token');
  if (auth.currentUser?.uid !== uid || registration.token === token) return;

  await atPushStage('firestore-write', () =>
    setDoc(ref, { token, platform: Platform.OS, updatedAt: serverTimestamp() }, { merge: true }),
  );
  await atPushStage('owner-storage', () => AsyncStorage.setItem(ownerKey, uid));
}

export async function disablePushNotifications(): Promise<PushRegistrationState> {
  const uid = auth.currentUser?.uid;
  if (!uid) return { enabled: false };

  const owner = await atPushStage('owner-storage', () => AsyncStorage.getItem(ownerKey));
  if (owner && owner !== uid) throw pushError('account-ownership', 'previous-account-registration');

  const ref = await atPushStage('owner-storage', () => deviceRef(uid));
  await atPushStage('firestore-delete', () => deleteDoc(ref));
  await atPushStage('owner-storage', () => AsyncStorage.removeItem(ownerKey));
  return { enabled: false };
}

export async function unregisterPushBeforeLogout() {
  const owner = await atPushStage('owner-storage', () => AsyncStorage.getItem(ownerKey));
  if (owner === auth.currentUser?.uid) await disablePushNotifications();
}

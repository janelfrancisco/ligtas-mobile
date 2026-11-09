import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { doc, getDoc, serverTimestamp, setDoc, deleteDoc } from 'firebase/firestore';
import { auth, db } from '@/services/firebase';

export type PushRegistrationState = { enabled: boolean; token?: string | null; message?: string };
type NotificationsModule = typeof import('expo-notifications');
type DevicePushToken = NonNullable<Parameters<NotificationsModule['getExpoPushTokenAsync']>[0]>['devicePushToken'];

export async function notificationModule(): Promise<NotificationsModule | null> {
  if (Platform.OS === 'web' || (Platform.OS === 'android' && Constants.executionEnvironment === 'storeClient')) return null;
  const notifications = await import('expo-notifications');
  notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: true,
    }),
  });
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
async function deviceRef(uid: string) { return doc(db, 'users', uid, 'devices', await installationId()); }

export async function getPushRegistrationState(): Promise<PushRegistrationState> {
  const uid = auth.currentUser?.uid;
  if (!uid) return { enabled: false };
  const data = (await getDoc(await deviceRef(uid))).data();
  return { enabled: data?.enabled === true, token: data?.token ?? null };
}
export async function registerForPushNotifications(): Promise<PushRegistrationState> {
  const uid = auth.currentUser?.uid;
  if (!uid) return { enabled: false, message: 'Please log in first.' };
  const notifications = await notificationModule();
  if (!notifications) return { enabled: false, message: 'Push alerts require the installed LigTAS development or production app. The notification inbox still works in Expo Go.' };
  if (!Device.isDevice) return { enabled: false, message: 'Use a physical phone for push alerts.' };
  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) return { enabled: false, message: 'Push alerts are not configured in this build yet. The notification inbox remains available.' };
  if (Platform.OS === 'android') await notifications.setNotificationChannelAsync('default', {
    name: 'LigTAS Alerts', importance: notifications.AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250], lightColor: '#2563EB',
  });
  let permission = await notifications.getPermissionsAsync();
  if (permission.status !== 'granted') permission = await notifications.requestPermissionsAsync();
  if (permission.status !== 'granted') return { enabled: false, message: 'Notification permission was not granted.' };
  const token = (await notifications.getExpoPushTokenAsync({ projectId })).data;
  if (auth.currentUser?.uid !== uid) throw new Error('Your account changed. Please try again.');
  // Each installation has one owner. Retire its previous account registration first.
  const previous = await AsyncStorage.getItem('ligtas:push-owner');
  if (previous && previous !== uid) throw new Error('This device still has a previous account registration. Sign in to that account and turn push alerts off first.');
  await setDoc(await deviceRef(uid), { token, enabled: true, platform: Platform.OS, updatedAt: serverTimestamp() });
  await AsyncStorage.setItem('ligtas:push-owner', uid);
  return { enabled: true, token };
}

/** Keep an opted-in installation's Expo token current when the OS rotates its native token. */
export async function refreshRegisteredPushToken(devicePushToken: DevicePushToken): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const owner = await AsyncStorage.getItem('ligtas:push-owner');
  if (owner && owner !== uid) return;

  const ref = await deviceRef(uid);
  const registration = (await getDoc(ref)).data();
  if (registration?.enabled !== true) return;

  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!projectId) return;
  const notifications = await notificationModule();
  if (!notifications) return;
  const token = (await notifications.getExpoPushTokenAsync({ projectId, devicePushToken })).data;
  if (auth.currentUser?.uid !== uid || registration.token === token) return;
  await setDoc(ref, { token, platform: Platform.OS, updatedAt: serverTimestamp() }, { merge: true });
  await AsyncStorage.setItem('ligtas:push-owner', uid);
}

export async function disablePushNotifications(): Promise<PushRegistrationState> {
  const uid = auth.currentUser?.uid;
  if (uid) {
    await deleteDoc(await deviceRef(uid));
    await AsyncStorage.removeItem('ligtas:push-owner');
  }
  return { enabled: false };
}
export async function unregisterPushBeforeLogout() {
  if (await AsyncStorage.getItem('ligtas:push-owner') === auth.currentUser?.uid) {
    await disablePushNotifications();
  }
}

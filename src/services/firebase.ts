import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, initializeAuth, inMemoryPersistence, browserLocalPersistence, setPersistence } from 'firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? 'AIzaSyC8WxjVYOLxs2qvSVsGDuKydjdXcvmFUNA',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? 'ligtas-d7a4c.firebaseapp.com',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? 'ligtas-d7a4c',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? 'ligtas-d7a4c.firebasestorage.app',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '778494737546',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '1:778494737546:web:7f818c3b97617a48d60173',
};

export const firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
// Metro resolves the React Native entry; TypeScript resolves the web declarations.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const nativePersistence = () => (require('firebase/auth') as {
  getReactNativePersistence: (storage: typeof AsyncStorage) => typeof browserLocalPersistence;
}).getReactNativePersistence(AsyncStorage);
export const auth = (() => {
  try {
    return initializeAuth(firebaseApp, { persistence: Platform.OS === 'web' ? browserLocalPersistence : nativePersistence() });
  } catch (error) {
    if ((error as { code?: string }).code === 'auth/already-initialized') return getAuth(firebaseApp);
    throw error;
  }
})();
export async function rememberSession(remember: boolean) {
  const persistence = remember
    ? (Platform.OS === 'web' ? browserLocalPersistence : nativePersistence())
    : inMemoryPersistence;
  await setPersistence(auth, persistence);
}
export const db = getFirestore(firebaseApp);
export const storage = getStorage(firebaseApp);

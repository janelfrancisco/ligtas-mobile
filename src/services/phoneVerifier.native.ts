import Constants from 'expo-constants';
import { firebaseApp } from './firebase';
export async function requestNativePhoneCode(phone: string, resend = false): Promise<{ verificationId: string; autoCode?: string }> {
  if (Constants.executionEnvironment === 'storeClient') throw new Error('SMS sign-in needs the installed LigTAS app. Email registration is available in Expo Go.');
  let sdk: typeof import('@react-native-firebase/auth');
  try {
    // Load only for SMS so email and existing sessions continue working in Expo Go.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    sdk = require('@react-native-firebase/auth');
    const nativeAuth = sdk.getAuth();
    if (nativeAuth.app.options.projectId !== firebaseApp.options.projectId) throw new Error('Firebase project mismatch.');
  } catch { throw new Error('SMS sign-in is not set up in this app build. Use email or install the updated LigTAS app.'); }
  const result = await sdk.verifyPhoneNumber(sdk.getAuth(), phone, 20, resend);
  if (!result.verificationId) throw new Error('Unable to start SMS verification. Please request another code.');
  return { verificationId: result.verificationId, autoCode: result.code || undefined };
}

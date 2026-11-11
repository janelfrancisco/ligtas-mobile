import { CryptoDigestAlgorithm, digestStringAsync } from 'expo-crypto';
import { getApps, initializeApp } from 'firebase/app';
import { deleteUser, getAdditionalUserInfo, getAuth, initializeAuth, inMemoryPersistence, PhoneAuthProvider, signInWithCredential, signOut } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import { firebaseApp } from './firebase';
import { requestNativePhoneCode } from './phoneVerifier';
import { phoneE164, phoneAuthError, validateSmsCode } from './phoneRegistration';
import { validatePassword } from './validation';
import { residentAuthRequest } from './residentAuthRequest';
import { readWithTimeout } from './readTimeout';

export async function requestResidentSms(phone: string, resend = false) {
  try {
    const number = phoneE164(phone);
    await residentAuthRequest<{ eligible: boolean }>('recover/check', { phone: number });
    return await requestNativePhoneCode(number, resend);
  }
  catch (error) { throw new Error(phoneAuthError(error)); }
}

export async function addPasswordToSmsAccount(input: { phone: string; verificationId: string; code: string; password: string }) {
  validatePassword(input.password);
  const phone = phoneE164(input.phone);
  const credential = PhoneAuthProvider.credential(input.verificationId, validateSmsCode(input.code));
  // Keep recovery credentials separate from the main app's authenticated session.
  const app = getApps().find(item => item.name === 'resident-recovery');
  const recoveryApp = app ?? initializeApp(firebaseApp.options, 'resident-recovery');
  const recoveryAuth = app ? getAuth(app) : initializeAuth(recoveryApp, { persistence: inMemoryPersistence });
  try {
    const result = await signInWithCredential(recoveryAuth, credential);
    const { user } = result;
    if (getAdditionalUserInfo(result)?.isNewUser) {
      await deleteUser(user);
      throw new Error('No existing resident account could be recovered for this number.');
    }
    const profile = await readWithTimeout(getDocFromServer(doc(getFirestore(recoveryApp), 'users', user.uid)));
    if (user.phoneNumber !== phone || !profile.exists() || (String(profile.data().role).trim().toLowerCase() !== 'resident' || profile.data().disabled === true)) {
      throw new Error('No existing resident account could be recovered for this number.');
    }
    if (user.email || user.providerData.some(provider => provider.providerId === 'password')) {
      throw new Error('This account already has a password. Sign in or use Forgot Password.');
    }
    // Linking via signUp with the verified ID token also works when Firebase
    // Email Enumeration Protection is enabled.
    const apiKey = recoveryApp.options.apiKey;
    const idToken = await user.getIdToken();
    const accountDigest = await digestStringAsync(CryptoDigestAlgorithm.SHA256, user.uid);
    const alias = `recovered-${accountDigest.slice(0, 32)}@ligtas.local`;
    const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(apiKey ?? '')}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken, email: alias, password: input.password, returnSecureToken: true }),
    });
    const linked = await response.json() as { localId?: string; error?: { message?: string } };
    if (linked.error?.message === 'EMAIL_EXISTS') {
      throw new Error('More than one account uses this number. Contact LigTAS support.');
    }
    if (!response.ok || linked.localId !== user.uid) throw new Error('Unable to set a password for this account. Please try again.');
    return { uid: user.uid, alias };
  } catch (error) {
    if ((error as { code?: string }).code === 'auth/email-already-in-use') {
      throw new Error('More than one account uses this number. Contact LigTAS support.');
    }
    throw new Error(phoneAuthError(error));
  } finally {
    await signOut(recoveryAuth).catch(() => undefined);
  }
}

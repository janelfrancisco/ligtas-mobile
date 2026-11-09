import { PhoneAuthProvider, signInWithCredential, signOut } from 'firebase/auth';
import { doc, getDoc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { auth, db, rememberSession } from './firebase';
import { userFromFirebaseUser } from './api';
import { requestNativePhoneCode } from './phoneVerifier';
import { finishPhoneResident, phoneE164, phoneAuthError, validatePhoneResident, validateSmsCode, type PhoneResidentInput } from './phoneRegistration';
import { readWithTimeout } from './readTimeout';

let verifiedChallenge: { id: string; uid: string } | null = null;

export async function requestResidentSms(phone: string, resend = false) {
  try {
    const result = await requestNativePhoneCode(phoneE164(phone), resend);
    verifiedChallenge = null;
    return result;
  }
  catch (error) { throw new Error(phoneAuthError(error)); }
}

export async function confirmResidentSms(input: { phone: string; verificationId: string; code: string; registration?: PhoneResidentInput; remember?: boolean }) {
  try {
    const phone = phoneE164(input.phone);
    if (input.registration) validatePhoneResident(input.registration);
    const code = validateSmsCode(input.code);
    if (!input.verificationId) throw new Error('Request an SMS code first.');
    await rememberSession(input.remember ?? true);
    const account = auth.currentUser?.phoneNumber === phone && verifiedChallenge?.uid === auth.currentUser.uid && verifiedChallenge.id === input.verificationId ? auth.currentUser
      : (await signInWithCredential(auth, PhoneAuthProvider.credential(input.verificationId, code))).user;
    verifiedChallenge = { id: input.verificationId, uid: account.uid };
    const userRef = doc(db, 'users', account.uid);
    return await finishPhoneResident(account, phone, input.registration, {
      load: async () => {
        const snapshot = await readWithTimeout(getDoc(userRef));
        return snapshot.exists() ? { role: String(snapshot.data().role) } : null;
      },
      create: async (registration) => {
        await runTransaction(db, async transaction => {
          const existing = await transaction.get(userRef);
          if (existing.exists()) {
            if (!['RESIDENT', 'resident'].includes(String(existing.data().role))) throw new Error('Choose Official to use this account.');
            return;
          }
          transaction.set(userRef, { name: registration.name, displayName: registration.name, phone: registration.phone,
            email: '', role: 'RESIDENT', barangayId: registration.barangayId, householdId: null,
            createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
        });
      },
      response: () => userFromFirebaseUser(account),
    });
  } catch (error) {
    if (error instanceof Error && error.message === 'Choose Official to use this account.') await signOut(auth);
    throw new Error(phoneAuthError(error));
  }
}

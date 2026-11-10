import {
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  verifyBeforeUpdateEmail,
  sendEmailVerification,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

import { auth, db, rememberSession } from '@/services/firebase';
import { normalizePhone, validEmail, validatePassword, normalizeUserRole } from '@/services/validation';
import { unregisterPushBeforeLogout } from '@/services/pushNotifications';
import { completeResidentRegistration, type ResidentRegistrationInput } from '@/services/residentRegistration';
import { readWithTimeout } from '@/services/readTimeout';
import { ensureAccountId, isReadableAccountId } from '@/services/accountId';

export type UserRole = 'RESIDENT' | 'BARANGAY_OFFICIAL' | 'LGU_ADMIN';

export type User = {
  id: string;
  accountId?: string | null;
  name: string;
  email: string;
  emailVerified?: boolean;
  photoURL?: string | null;
  phone?: string | null;
  role: UserRole;
  barangayId?: string | null;
  householdId?: string | null;
  address?: string | null;
};

export type AuthResponse = {
  user: User;
  token: string;
};

export function setAuthToken(_token: string | null) {
  // Kept for older callers. Firebase Auth manages tokens internally.
}

function residentEmailFromPhone(phone: string) {
  const digits = normalizePhone(phone);
  return `${digits}@ligtas.local`;
}

export function emailFromResidentPhone(phone: string) {
  return residentEmailFromPhone(phone);
}

function roleFromData(value: unknown): UserRole {
  return normalizeUserRole(value);
}

function friendlyAuthError(error: unknown) {
  const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
  if (code === 'auth/invalid-email') return 'Enter a valid email address.';
  if (code === 'auth/weak-password' || code === 'auth/password-does-not-meet-requirements') return 'Choose a stronger password that meets the account requirements.';
  if (code === 'auth/email-already-in-use') return 'That email address is already registered. Log in or use Forgot Password.';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid login details.';
  }
  if (code === 'auth/network-request-failed') return 'Cannot connect. Check your internet connection.';
  if (code === 'permission-denied') return 'Your account does not have permission to do that.';
  if (code === 'auth/too-many-requests') return 'Too many attempts. Please wait and try again.';
  if (code === 'auth/user-disabled') return 'This account is disabled. Contact your administrator.';
  if (code === 'auth/configuration-not-found' || code === 'auth/operation-not-allowed') return 'Account sign-in is not configured. Please contact your administrator.';
  return error instanceof Error ? error.message : 'Request failed.';
}

async function userFromAuth(uid: string, email: string | null, photoURL?: string | null): Promise<User> {
  const userRef = doc(db, 'users', uid);
  const snapshot = await readWithTimeout(getDoc(userRef));
  if (!snapshot.exists()) throw new Error('Your account profile is missing. Please contact your administrator.');
  const data = snapshot.exists() ? snapshot.data() : {};

  return {
    id: uid,
    accountId: isReadableAccountId(data.accountId) ? data.accountId : isReadableAccountId(data.displayId) ? data.displayId : null,
    name: String(data.name ?? data.displayName ?? email?.split('@')[0] ?? 'User'),
    email: String(email ?? data.email ?? ''),
    photoURL: typeof data.photoURL === 'string' && data.photoURL
      ? data.photoURL
      : typeof data.photoUrl === 'string' && data.photoUrl ? data.photoUrl : photoURL ?? null,
    phone: typeof data.phone === 'string' ? data.phone : null,
    role: roleFromData(data.role),
    barangayId: typeof data.barangayId === 'string' ? data.barangayId : null,
    householdId: typeof data.householdId === 'string' ? data.householdId : null,
    address: typeof data.address === 'string' ? data.address : null,
  };
}

export async function userFromFirebaseUser(firebaseUser: FirebaseUser): Promise<AuthResponse> {
  const user = await userFromAuth(firebaseUser.uid, firebaseUser.email, firebaseUser.photoURL);
  if (!user.accountId) void ensureAccountId(firebaseUser);
  return {
    user: { ...user, emailVerified: firebaseUser.emailVerified },
    token: await firebaseUser.getIdToken(),
  };
}

export function watchCurrentAuthUser(
  onUser: (response: AuthResponse | null) => void,
  onError?: (message: string) => void,
) {
  let stopProfile: (() => void) | undefined;
  let generation = 0;
  let profileTimer: ReturnType<typeof setTimeout> | undefined;
  const stopAuth = onAuthStateChanged(auth, (firebaseUser) => {
    stopProfile?.();
    clearTimeout(profileTimer);
    const current = ++generation;
    if (!firebaseUser) { onUser(null); return; }
    profileTimer = setTimeout(() => {
      if (generation !== current) return;
      onUser(null);
      onError?.('Unable to load your account. Check your connection and try signing in again.');
    }, 15000);
    stopProfile = onSnapshot(doc(db, 'users', firebaseUser.uid), async (snapshot) => {
      try {
        if (!snapshot.exists()) return;
        const token = await firebaseUser.getIdToken();
        if (generation !== current) return;
        clearTimeout(profileTimer);
        const data = snapshot.data();
        const accountId = isReadableAccountId(data.accountId) ? data.accountId : isReadableAccountId(data.displayId) ? data.displayId : null;
        if (!accountId) void ensureAccountId(firebaseUser);
        onUser({ token, user: { id: firebaseUser.uid, name: String(data.name ?? data.displayName ?? ''),
          accountId,
          email: firebaseUser.email ?? '', emailVerified: firebaseUser.emailVerified,
          photoURL: typeof data.photoURL === 'string' && data.photoURL
            ? data.photoURL
            : typeof data.photoUrl === 'string' && data.photoUrl ? data.photoUrl : firebaseUser.photoURL ?? null,
          phone: data.phone ?? null, role: roleFromData(data.role),
          barangayId: data.barangayId ?? null, householdId: data.householdId ?? null, address: data.address ?? null } });
      } catch (error) { onError?.(friendlyAuthError(error)); }
    }, (error) => { clearTimeout(profileTimer); onUser(null); onError?.(friendlyAuthError(error)); });
  });
  return () => { generation++; clearTimeout(profileTimer); stopProfile?.(); stopAuth(); };
}

async function authResponseForCurrentUser(): Promise<AuthResponse> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('No signed-in user.');
  const user = await userFromAuth(currentUser.uid, currentUser.email, currentUser.photoURL);
  if (!user.accountId) void ensureAccountId(currentUser);

  return {
    user: { ...user, emailVerified: currentUser.emailVerified },
    token: await currentUser.getIdToken(),
  };
}

export async function loginWithEmail(email: string, password: string, remember = true) {
  try {
    await rememberSession(remember);
    await signInWithEmailAndPassword(auth, email.trim(), password);
    return await authResponseForCurrentUser();
  } catch (error) {
    throw new Error(friendlyAuthError(error));
  }
}

export async function loginOfficial(email: string, password: string, remember = true) {
  const response = await loginWithEmail(email, password, remember);
  if (response.user.role !== 'BARANGAY_OFFICIAL' && response.user.role !== 'LGU_ADMIN') {
    await logout().catch(() => undefined);
    throw new Error('This account is not authorized for the Official side.');
  }

  return response;
}

export async function loginResident(phone: string, password: string, remember = true) {
  const response = await loginWithEmail(phone.includes('@') ? phone : residentEmailFromPhone(phone), password, remember);
  if (response.user.role !== 'RESIDENT') { await logout(); throw new Error('Choose Official to use this account.'); }
  return response;
}

export async function registerResident(input: ResidentRegistrationInput) {
  try {
    return await completeResidentRegistration(input, {
      create: async (normalized) => {
        await rememberSession(true);
        return (await createUserWithEmailAndPassword(auth, normalized.email, normalized.password)).user;
      },
      saveProfile: async (account, normalized) => {
        await updateProfile(account, { displayName: normalized.name });
        await setDoc(doc(db, 'users', account.uid), {
          name: normalized.name, displayName: normalized.name, email: normalized.email,
          phone: normalized.phone, role: 'RESIDENT', barangayId: normalized.barangayId,
          householdId: null, createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
        });
      },
      removeNewAccount: (account) => deleteUser(account),
      sendVerification: (account) => sendEmailVerification(account),
      response: async (account) => {
        void ensureAccountId(account);
        return {
          user: { id: account.uid, accountId: null, name: input.name.trim(), email: account.email || input.email.trim().toLowerCase(),
            phone: normalizePhone(input.phone), role: 'RESIDENT' as const, barangayId: input.barangayId,
            emailVerified: account.emailVerified },
          token: await account.getIdToken(),
        };
      },
      errorMessage: friendlyAuthError,
    });
  } catch (error) { throw new Error(friendlyAuthError(error)); }
}

export async function resendResidentVerification() {
  const user = auth.currentUser;
  if (!user || !user.email || !validEmail(user.email)) throw new Error('Sign in with your registered email first.');
  try {
    await user.reload();
    if (user.emailVerified) return false;
    await sendEmailVerification(user);
    return true;
  } catch (error) { throw new Error(friendlyAuthError(error)); }
}

export async function refreshEmailVerification() {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in again.');
  try {
    await user.reload();
    await user.getIdToken(true);
    return await authResponseForCurrentUser();
  } catch (error) { throw new Error(friendlyAuthError(error)); }
}

export async function updateUserProfile(input: {
  name: string;
  phone?: string;
  barangayId?: string | null;
  address?: string;
}) {
  try {
    const currentUser = auth.currentUser;
    if (!currentUser) throw new Error('Please log in first.');

    const nextName = input.name.trim();
    if (nextName) await updateProfile(currentUser, { displayName: nextName });

    await updateDoc(doc(db, 'users', currentUser.uid), {
      name: nextName,
      displayName: nextName,
      phone: input.phone?.trim() ?? null,
      barangayId: input.barangayId ?? null,
      address: input.address?.trim() ?? '',
      updatedAt: serverTimestamp(),
    });

    return await authResponseForCurrentUser();
  } catch (error) {
    throw new Error(friendlyAuthError(error));
  }
}

export async function logout() {
  // A network failure while retiring the server-side device token must not
  // trap the user in an authenticated session they explicitly logged out of.
  try { await unregisterPushBeforeLogout(); }
  catch (error) { console.warn('Unable to unregister push notifications before logout.', error); }
  await firebaseSignOut(auth);
}

export async function sendResetLink(emailOrPhone: string) {
  try {
    const trimmed = emailOrPhone.trim();
    if (!validEmail(trimmed)) throw new Error('Enter your registered email. For an older mobile-only account, sign in and connect an email under Change Password, or contact your administrator.');
    await sendPasswordResetEmail(auth, trimmed);
  } catch (error) {
    throw new Error(friendlyAuthError(error));
  }
}

export async function changePassword(currentPassword: string, password: string) {
  const user = auth.currentUser;
  if (!user?.email) throw new Error('Please log in first.');
  validatePassword(password);
  try {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword));
    await updatePassword(user, password);
  } catch (error) { throw new Error(friendlyAuthError(error)); }
}

export async function connectAccountEmail(email: string, currentPassword: string) {
  const user = auth.currentUser;
  if (!user?.email) throw new Error('Please log in first.');
  if (!validEmail(email.trim())) throw new Error('Enter an email address you can access.');
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword));
  await verifyBeforeUpdateEmail(user, email.trim());
}

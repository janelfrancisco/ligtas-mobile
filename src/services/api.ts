import {backendOperation} from './backendOperation';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithCustomToken,
  signOut as firebaseSignOut,
  updateProfile,
  EmailAuthProvider,
  reauthenticateWithCredential,
  verifyBeforeUpdateEmail,
  sendEmailVerification,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore';

import { auth, db, rememberSession } from '@/services/firebase';
import { normalizePhone, validEmail, validatePassword, normalizeUserRole } from '@/services/validation';
import { unregisterPushBeforeLogout } from '@/services/pushNotifications';
import { validateResidentRegistration, type ResidentRegistrationInput, type VerificationDelivery } from '@/services/residentRegistration';
import { ResidentAuthRequestError, residentAuthRequest } from '@/services/residentAuthRequest';
import { loginSession } from '@/services/loginSession';
import { readWithTimeout } from '@/services/readTimeout';
import { ensureAccountId, isReadableAccountId } from '@/services/accountId';

export type UserRole = 'RESIDENT' | 'BARANGAY_OFFICIAL' | 'LGU_ADMIN';

export type User = {
  id: string;
  accountId?: string | null;
  name: string;
  email: string;
  emailVerified?: boolean;
  emailVerificationRequired?: boolean;
  photoURL?: string | null;
  phone?: string | null;
  role: UserRole;
  barangayId?: string | null;
  householdId?: string | null;
  address?: string | null;
};

export type AuthResponse = {
  user: User;
  token: string | null;
};

export function setAuthToken(_token: string | null) {
  // Kept for older callers. Firebase Auth manages tokens internally.
}

function residentEmailFromPhone(phone: string) {
  const digits = normalizePhone(phone);
  return `${digits}@ligtas.local`;
}

function roleFromData(value: unknown): UserRole {
  return normalizeUserRole(value);
}

function friendlyAuthError(error: unknown) {
  const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
  if (code === 'auth/missing-password') return 'Please enter your password.';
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
  if (code.startsWith('auth/') || (error instanceof Error && /^Firebase:/i.test(error.message))) return 'Unable to complete this request. Please try again.';
  return error instanceof Error ? error.message : 'Request failed.';
}

async function userFromAuth(uid: string, email: string | null, photoURL?: string | null): Promise<User> {
  const userRef = doc(db, 'users', uid);
  const snapshot = await readWithTimeout(getDoc(userRef));
  if (!snapshot.exists()) throw new Error('Your account profile is missing. Please contact your administrator.');
  const data = snapshot.data();
  if (data.disabled === true) throw new Error('This account is disabled. Contact your administrator.');

  return {
    id: uid,
    accountId: isReadableAccountId(data.accountId) ? data.accountId : isReadableAccountId(data.displayId) ? data.displayId : null,
    name: String(data.name ?? data.displayName ?? email?.split('@')[0] ?? 'User'),
    email: visibleEmail(email),
    emailVerificationRequired: data.emailVerificationRequired === true,
    photoURL: typeof data.photoURL === 'string' && data.photoURL
      ? data.photoURL
      : typeof data.photoUrl === 'string' && data.photoUrl ? data.photoUrl : photoURL ?? null,
    phone: profilePhone(data.phone, data.phoneNumber),
    role: roleFromData(data.role),
    barangayId: typeof data.barangayId === 'string' ? data.barangayId : null,
    householdId: typeof data.householdId === 'string' ? data.householdId : null,
    address: typeof data.address === 'string' ? data.address : null,
  };
}

function visibleEmail(email: string | null) {
  return email && validEmail(email) ? email : '';
}

function profilePhone(primary: unknown, fallback: unknown) {
  for (const value of [primary, fallback]) {
    if ((typeof value === 'string' && value.trim()) || typeof value === 'number') return String(value);
  }
  return null;
}

export function requiresEmailVerification(user: User) {
  return user.role === 'RESIDENT' && user.emailVerificationRequired === true && Boolean(user.email) && user.emailVerified !== true;
}

const isOfficialRole = (role: UserRole) => role === 'BARANGAY_OFFICIAL' || role === 'LGU_ADMIN';

export function watchCurrentAuthUser(
  onUser: (response: AuthResponse | null) => void,
  onError?: (message: string) => void,
) {
  let stopProfile: (() => void) | undefined;
  let generation = 0;
  let lastUid: string | undefined;
  let profileTimer: ReturnType<typeof setTimeout> | undefined;
  const stopAuth = onAuthStateChanged(auth, firebaseUser => {
    stopProfile?.();
    clearTimeout(profileTimer);
    const current = ++generation;
    if (lastUid && firebaseUser && lastUid !== firebaseUser.uid) onUser(null);
    lastUid = firebaseUser?.uid;
    if (!firebaseUser) { onUser(null); return; }
    let resolved = false;
    let profileRevision = 0;
    const isCurrent = () => current === generation && auth.currentUser?.uid === firebaseUser.uid;
    void loginSession.readProfile(firebaseUser.uid).then(cached => {
      if (!cached || resolved || !isCurrent()) return;
      resolved = true;
      clearTimeout(profileTimer);
      const email = visibleEmail(firebaseUser.email);
      onUser({ user: { ...cached, email, emailVerified: firebaseUser.emailVerified }, token: null });
    }).catch(() => undefined);

    profileTimer = setTimeout(() => {
      if (!isCurrent() || resolved) return;
      onError?.('Unable to load your account. Check your connection and try again.');
    }, 15_000);

    stopProfile = onSnapshot(doc(db, 'users', firebaseUser.uid), { includeMetadataChanges: true }, snapshot => {
      if (!isCurrent()) return;
      const revision = ++profileRevision;
      if (!snapshot.exists() || snapshot.data()?.disabled === true) {
        if (!snapshot.metadata.fromCache) {
          resolved = true;
          clearTimeout(profileTimer);
          void loginSession.clearProfile(firebaseUser.uid).catch(() => undefined);
          onUser(null);
          onError?.(snapshot.exists()
            ? 'This account is disabled. Contact your administrator.'
            : 'Your account profile is missing. Please contact your administrator.');
        }
        return;
      }
      resolved = true;
      clearTimeout(profileTimer);
      const data = snapshot.data();
      const accountId = isReadableAccountId(data.accountId) ? data.accountId : isReadableAccountId(data.displayId) ? data.displayId : null;
      if (!accountId && !snapshot.metadata.fromCache) void ensureAccountId(firebaseUser);
      const user: User = {
        id: firebaseUser.uid, name: String(data.name ?? data.displayName ?? ''), accountId,
        email: visibleEmail(firebaseUser.email), emailVerified: firebaseUser.emailVerified,
        emailVerificationRequired: data.emailVerificationRequired === true,
        photoURL: typeof data.photoURL === 'string' && data.photoURL
          ? data.photoURL : typeof data.photoUrl === 'string' && data.photoUrl ? data.photoUrl : firebaseUser.photoURL ?? null,
        phone: profilePhone(data.phone, data.phoneNumber), role: roleFromData(data.role),
        barangayId: data.barangayId ?? null, householdId: data.householdId ?? null, address: data.address ?? null,
      };
      onUser({ user, token: null });
      if (!snapshot.metadata.fromCache) {
        const identifier = user.email || (user.phone ?? '');
        const legacyLogin = identifier ? { identifier, role: isOfficialRole(user.role) ? 'official' as const : 'resident' as const } : undefined;
        void loginSession.updateProfile(user, legacyLogin).catch(() => undefined);
      }
      void firebaseUser.getIdToken().then(token => {
        if (isCurrent() && revision === profileRevision) onUser({ user, token });
      }).catch(() => undefined);
    }, error => {
      if (!isCurrent()) return;
      clearTimeout(profileTimer);
      if (error.code === 'permission-denied') {
        profileRevision++;
        resolved = true;
        void loginSession.clearProfile(firebaseUser.uid).catch(() => undefined);
        onUser(null);
      }
      if (!resolved || error.code === 'permission-denied') onError?.(friendlyAuthError(error));
    });
  });
  return () => { generation++; clearTimeout(profileTimer); stopProfile?.(); stopAuth(); };
}

async function authResponseForCurrentUser(): Promise<AuthResponse> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('No signed-in user.');
  const user = await userFromAuth(currentUser.uid, currentUser.email, currentUser.photoURL);
  if (!user.accountId) void ensureAccountId(currentUser);
  return { user: { ...user, emailVerified: currentUser.emailVerified }, token: await currentUser.getIdToken() };
}

async function finishLogin(
  identifier: string, remember: boolean, role: 'resident' | 'official', authenticate: () => Promise<unknown>,
) {
  try {
    await rememberSession(remember);
    await authenticate();
    const response = await authResponseForCurrentUser();
    if (isOfficialRole(response.user.role) !== (role === 'official')) {
      await firebaseSignOut(auth);
      throw new Error(isOfficialRole(response.user.role) ? 'Choose Official to use this account.' : 'This account is not authorized for the Official side.');
    }
    const update = remember
      ? loginSession.remember({ uid: response.user.id, identifier, role }, response.user)
      : loginSession.setPreference(false);
    await update.catch(() => undefined);
    return response;
  } catch (error) {
    throw new Error(friendlyAuthError(error));
  }
}

export async function loginOfficial(email: string, password: string, remember = false) {
  if (!password) throw new Error('Please enter your password.');
  const identifier = email.trim();
  return finishLogin(identifier, remember, 'official', async () => { const session=await backendOperation<{token:string}>('auth/mobile-login',{email:identifier,password},'POST',false);return signInWithCustomToken(auth,session.token); });
}

export async function loginResident(identifier: string, password: string, remember = false) {
  if (!password) throw new Error('Please enter your password.');
  if (identifier.includes('@')) {
    const email = identifier.trim();
    return finishLogin(email, remember, 'resident', () => signInWithEmailAndPassword(auth, email, password));
  }
  const phone = normalizePhone(identifier);
  return finishLogin(`0${phone}`, remember, 'resident', async () => {
    try {
      const { token } = await residentAuthRequest<{ token: string }>('login', { phone, password });
      await signInWithCustomToken(auth, token);
    } catch (error) {
      if (error instanceof ResidentAuthRequestError && error.status === 401) {
        throw new Error('Invalid mobile number or password. Try your registered email or contact LigTAS support.');
      }
      // Keep the old Firebase alias available when Render is down, but only
      // when the device can confirm which UID this number previously opened.
      if (!(error instanceof ResidentAuthRequestError) || ![0, 404, 502, 503, 504].includes(error.status)) throw error;
      const remembered = (await loginSession.readPreference().catch(() => null))?.login;
      if (remembered?.role !== 'resident' || remembered.identifier !== `0${phone}`) throw error;
      try {
        const result = await signInWithEmailAndPassword(auth, residentEmailFromPhone(phone), password);
        if (result.user.uid !== remembered.uid) {
          await firebaseSignOut(auth);
          throw error;
        }
      } catch { throw error; }
    }
  });
}

export async function registerResident(input: ResidentRegistrationInput, remember = false): Promise<AuthResponse & VerificationDelivery> {
  const normalized = validateResidentRegistration(input);
  const { uid } = await residentAuthRequest<{ uid: string }>('register', normalized);
  let response: AuthResponse;
  try {
    const email = normalized.email || residentEmailFromPhone(normalized.phone);
    response = await finishLogin(normalized.email || `0${normalized.phone}`, remember, 'resident', async () => {
      const credential = await signInWithEmailAndPassword(auth, email, normalized.password);
      if (credential.user.uid !== uid) {
        await firebaseSignOut(auth);
        throw new Error('Registration returned an unexpected account.');
      }
    });
  } catch {
    throw new Error('Your account was created. Return to login to sign in.');
  }
  if (!normalized.email) return { ...response, verificationSent: false, verificationRequired: false };
  try {
    await resendResidentVerification();
    return { ...response, verificationSent: true, verificationRequired: true };
  } catch (error) {
    return { ...response, verificationSent: false, verificationRequired: true, verificationError: friendlyAuthError(error) };
  }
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
  const uid = auth.currentUser?.uid;
  try { if(uid) await backendOperation('auth/logout'); } catch { /* Local sign-out must remain possible offline. */ }
  await firebaseSignOut(auth);
  if (uid) await loginSession.clearProfile(uid).catch(() => undefined);
}

export async function sendResetLink(emailOrPhone: string) {
  if (!validEmail(emailOrPhone)) throw new Error('Enter a valid email address.');
  try {
    await backendOperation('auth/forgot-password', { email: emailOrPhone.trim() }, 'POST', false);
  } catch (error) {
    if ((error as { code?: string }).code === 'auth/user-not-found') return;
    throw new Error(friendlyAuthError(error));
  }
}

export async function changePassword(currentPassword: string, password: string) {
  const user = auth.currentUser;
  if (!user?.email) throw new Error('Please log in first.');
  validatePassword(password);
  try {
    await backendOperation('profile/password',{currentPassword,newPassword:password},'PATCH');
    await user.getIdToken(true);
  } catch (error) { throw new Error(friendlyAuthError(error)); }
}

export async function connectAccountEmail(email: string, currentPassword: string) {
  const user = auth.currentUser;
  if (!user?.email) throw new Error('Please log in first.');
  if (!validEmail(email.trim())) throw new Error('Enter an email address you can access.');
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, currentPassword));
  await verifyBeforeUpdateEmail(user, email.trim());
}

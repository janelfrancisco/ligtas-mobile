import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

import { auth, db } from '@/services/firebase';

export type UserRole = 'RESIDENT' | 'BARANGAY_OFFICIAL' | 'LGU_ADMIN';

export type User = {
  id: string;
  name: string;
  email: string;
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
  const digits = phone.replace(/\D/g, '');
  return `${digits}@ligtas.local`;
}

export function emailFromResidentPhone(phone: string) {
  return residentEmailFromPhone(phone);
}

function roleFromFirestore(value: unknown): UserRole {
  if (value === 'BARANGAY_OFFICIAL' || value === 'barangayOfficial') return 'BARANGAY_OFFICIAL';
  if (value === 'LGU_ADMIN' || value === 'lguAdmin' || value === 'mdrrmo') return 'LGU_ADMIN';
  return 'RESIDENT';
}

function friendlyAuthError(error: unknown) {
  const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
  if (code === 'auth/email-already-in-use') return 'That mobile number is already registered.';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid login details.';
  }
  if (code === 'auth/network-request-failed') return 'Cannot connect. Check your internet connection.';
  if (code === 'permission-denied') return 'Your account does not have permission to do that.';
  return error instanceof Error ? error.message : 'Request failed.';
}

async function userFromAuth(uid: string, email: string | null): Promise<User> {
  const userRef = doc(db, 'users', uid);
  const snapshot = await getDoc(userRef);
  const data = snapshot.exists() ? snapshot.data() : {};

  return {
    id: uid,
    name: String(data.name ?? data.displayName ?? email?.split('@')[0] ?? 'User'),
    email: String(data.email ?? email ?? ''),
    phone: typeof data.phone === 'string' ? data.phone : null,
    role: roleFromFirestore(data.role),
    barangayId: typeof data.barangayId === 'string' ? data.barangayId : null,
    householdId: typeof data.householdId === 'string' ? data.householdId : null,
    address: typeof data.address === 'string' ? data.address : null,
  };
}

export async function userFromFirebaseUser(firebaseUser: FirebaseUser): Promise<AuthResponse> {
  return {
    user: await userFromAuth(firebaseUser.uid, firebaseUser.email),
    token: await firebaseUser.getIdToken(),
  };
}

export function watchCurrentAuthUser(
  onUser: (response: AuthResponse | null) => void,
  onError?: (message: string) => void,
) {
  return onAuthStateChanged(auth, async (firebaseUser) => {
    try {
      onUser(firebaseUser ? await userFromFirebaseUser(firebaseUser) : null);
    } catch (error) {
      onError?.(friendlyAuthError(error));
    }
  });
}

async function authResponseForCurrentUser(): Promise<AuthResponse> {
  const currentUser = auth.currentUser;
  if (!currentUser) throw new Error('No signed-in user.');

  return {
    user: await userFromAuth(currentUser.uid, currentUser.email),
    token: await currentUser.getIdToken(),
  };
}

export async function loginWithEmail(email: string, password: string) {
  try {
    await signInWithEmailAndPassword(auth, email.trim(), password);
    return authResponseForCurrentUser();
  } catch (error) {
    throw new Error(friendlyAuthError(error));
  }
}

export async function loginOfficial(email: string, password: string) {
  const response = await loginWithEmail(email, password);
  if (response.user.role !== 'BARANGAY_OFFICIAL' && response.user.role !== 'LGU_ADMIN') {
    await logout().catch(() => undefined);
    throw new Error('This account is not authorized for the Official side.');
  }

  return response;
}

export async function loginResident(phone: string, password: string) {
  return loginWithEmail(residentEmailFromPhone(phone), password);
}

export async function registerResident(input: {
  name: string;
  phone: string;
  password: string;
  barangayId?: string;
}) {
  try {
    const email = residentEmailFromPhone(input.phone);
    const credential = await createUserWithEmailAndPassword(auth, email, input.password);
    await updateProfile(credential.user, { displayName: input.name.trim() });
    const userRef = doc(db, 'users', credential.user.uid);

    await setDoc(userRef, {
      name: input.name.trim(),
      displayName: input.name.trim(),
      email,
      phone: input.phone.trim(),
      role: 'RESIDENT',
      barangayId: input.barangayId || null,
      householdId: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return authResponseForCurrentUser();
  } catch (error) {
    throw new Error(friendlyAuthError(error));
  }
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

    return authResponseForCurrentUser();
  } catch (error) {
    throw new Error(friendlyAuthError(error));
  }
}

export async function logout() {
  await firebaseSignOut(auth);
}

export async function sendResetLink(emailOrPhone: string) {
  try {
    const trimmed = emailOrPhone.trim();
    const email = trimmed.includes('@') ? trimmed : residentEmailFromPhone(trimmed);
    await sendPasswordResetEmail(auth, email);
  } catch (error) {
    throw new Error(friendlyAuthError(error));
  }
}

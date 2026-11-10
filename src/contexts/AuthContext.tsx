import { createContext, ReactNode, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { loginOfficial, loginResident, logout, registerResident, refreshEmailVerification, setAuthToken, updateUserProfile, watchCurrentAuthUser, type User } from '@/services/api';
import { auth } from '@/services/firebase';
import { isForegroundTransition, recordAuthenticatedActivity, recordAuthenticatedLogin } from '@/services/accountActivity';

import { confirmResidentSms } from '@/services/phoneAuth';
import type { PhoneResidentInput } from '@/services/phoneRegistration';
import type { VerificationDelivery } from '@/services/residentRegistration';

type AuthContextValue = {
  user: User | null;
  token: string | null;
  initializing: boolean;
  isSignedIn: boolean;
  hasSessionLogin: boolean;
  signInResident: (phone: string, password: string, remember?: boolean) => Promise<boolean>;
  signInOfficial: (email: string, password: string, remember?: boolean) => Promise<void>;
  signUpResident: (input: { name: string; phone: string; email: string; password: string; barangayId?: string }) => Promise<VerificationDelivery>;
  refreshVerification: () => Promise<boolean>;
  confirmSms: (input: { phone: string; verificationId: string; code: string; registration?: PhoneResidentInput; remember?: boolean }) => Promise<void>;
  updateProfile: (input: { name: string; phone?: string; barangayId?: string | null; address?: string }) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function reportInteractiveLogin(expectedUid: string) {
  const current = auth.currentUser;
  if (current?.uid === expectedUid) void recordAuthenticatedLogin(current);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [hasSessionLogin, setHasSessionLogin] = useState(false);
  const appState = useRef<AppStateStatus>(AppState.currentState);

  const applyAuth = (nextUser: User, nextToken: string) => {
    setUser(nextUser);
    setToken(nextToken);
    setAuthToken(nextToken);
  };

  useEffect(() => watchCurrentAuthUser((response) => {
    if (response) {
      // A Firebase-persisted user restored after a cold launch is a real
      // authenticated session, including for notification deep links.
      setHasSessionLogin(true);
      applyAuth(response.user, response.token);
    } else {
      setHasSessionLogin(false);
      setUser(null);
      setToken(null);
      setAuthToken(null);
    }
    setInitializing(false);
  }, () => setInitializing(false)), []);

  useEffect(() => {
    if (initializing || !user?.id) return;
    const current = auth.currentUser;
    if (current?.uid === user.id) void recordAuthenticatedActivity(current);
  }, [initializing, user?.id]);

  useEffect(() => {
    appState.current = AppState.currentState;
    const subscription = AppState.addEventListener('change', nextState => {
      const shouldRecord = isForegroundTransition(appState.current, nextState);
      appState.current = nextState;
      if (!shouldRecord || !user?.id) return;
      const current = auth.currentUser;
      if (current?.uid === user.id) void recordAuthenticatedActivity(current);
    });
    return () => subscription.remove();
  }, [user?.id]);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    token,
    initializing,
    isSignedIn: Boolean(user && token),
    hasSessionLogin,
    signInResident: async (phone, password, remember) => {
      const result = await loginResident(phone, password, remember);
      reportInteractiveLogin(result.user.id);
      setHasSessionLogin(true);
      applyAuth(result.user, result.token);
      return result.user.emailVerified === true;
    },
    signInOfficial: async (email, password, remember) => {
      const result = await loginOfficial(email, password, remember);
      reportInteractiveLogin(result.user.id);
      setHasSessionLogin(true);
      applyAuth(result.user, result.token);
    },
    signUpResident: async (input) => {
      const result = await registerResident(input);
      reportInteractiveLogin(result.user.id);
      setHasSessionLogin(true);
      applyAuth(result.user, result.token);
      return { verificationSent: result.verificationSent, verificationError: result.verificationError };
    },
    confirmSms: async (input) => {
      const result = await confirmResidentSms(input);
      reportInteractiveLogin(result.user.id);
      setHasSessionLogin(true);
      applyAuth(result.user, result.token);
    },
    refreshVerification: async () => {
      const result = await refreshEmailVerification();
      applyAuth(result.user, result.token);
      return result.user.emailVerified === true;
    },
    updateProfile: async (input) => {
      const result = await updateUserProfile(input);
      applyAuth(result.user, result.token);
    },
    signOut: async () => {
      await logout();
      setHasSessionLogin(false);
      setUser(null);
      setToken(null);
      setAuthToken(null);
    },
  }), [user, token, initializing, hasSessionLogin]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

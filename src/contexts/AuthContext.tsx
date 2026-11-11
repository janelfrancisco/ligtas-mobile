import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { loginOfficial, loginRecoveredResident, loginResident, logout, registerResident, refreshEmailVerification, requiresEmailVerification, setAuthToken, updateUserProfile, watchCurrentAuthUser, type User } from '@/services/api';
import { auth } from '@/services/firebase';
import { isForegroundTransition, recordAuthenticatedActivity, recordAuthenticatedLogin } from '@/services/accountActivity';

import { addPasswordToSmsAccount } from '@/services/phoneAuth';
import { loginSession } from '@/services/loginSession';
import type { ResidentRegistrationInput, VerificationDelivery } from '@/services/residentRegistration';

type AuthContextValue = {
  user: User | null;
  token: string | null;
  initializing: boolean;
  sessionError: string | null;
  restoringProfile: boolean;
  retrySession: () => void;
  isSignedIn: boolean;
  hasSessionLogin: boolean;
  signInResident: (phone: string, password: string, remember?: boolean) => Promise<boolean>;
  signInOfficial: (email: string, password: string, remember?: boolean) => Promise<void>;
  signUpResident: (input: ResidentRegistrationInput) => Promise<VerificationDelivery>;
  completeMobileRecovery: (input: Parameters<typeof addPasswordToSmsAccount>[0]) => Promise<void>;
  refreshVerification: () => Promise<boolean>;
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
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [restoringProfile, setRestoringProfile] = useState(false);
  const [sessionAttempt, setSessionAttempt] = useState(0);
  const interactive = useRef(false);
  const retrySession = useCallback(() => {
    setSessionError(null);
    setInitializing(true);
    setSessionAttempt(attempt => attempt + 1);
  }, []);
  const [hasSessionLogin, setHasSessionLogin] = useState(false);
  const appState = useRef<AppStateStatus>(AppState.currentState);

  const applyAuth = (nextUser: User, nextToken: string | null) => {
    setSessionError(null);
    setUser(nextUser);
    setToken(nextToken);
    setAuthToken(nextToken);
  };

  useEffect(() => watchCurrentAuthUser((response) => {
    if (interactive.current) return;
    setRestoringProfile(false);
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
  }, message => {
    if (!interactive.current) {
      setRestoringProfile(Boolean(auth.currentUser));
      setSessionError(message);
      setInitializing(false);
    }
  }), [sessionAttempt]);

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

  const runInteractive = async <T,>(action: () => Promise<T>) => {
    if (interactive.current) throw new Error('Another sign-in is in progress.');
    interactive.current = true;
    try { return await action(); }
    catch (error) {
      if (auth.currentUser && auth.currentUser.uid !== user?.id) retrySession();
      throw error;
    }
    finally { interactive.current = false; }
  };

  const value = useMemo<AuthContextValue>(() => ({
    user,
    token,
    initializing,
    sessionError,
    restoringProfile,
    retrySession,
    isSignedIn: hasSessionLogin && Boolean(user),
    hasSessionLogin,
    signInResident: (phone, password, remember) => runInteractive(async () => {
      const result = await loginResident(phone, password, remember);
      reportInteractiveLogin(result.user.id);
      setHasSessionLogin(true);
      applyAuth(result.user, result.token);
      return !requiresEmailVerification(result.user);
    }),
    signInOfficial: (email, password, remember) => runInteractive(async () => {
      const result = await loginOfficial(email, password, remember);
      reportInteractiveLogin(result.user.id);
      setHasSessionLogin(true);
      applyAuth(result.user, result.token);
    }),
    signUpResident: input => runInteractive(async () => {
      const preference = await loginSession.readPreference().catch(() => null);
      const result = await registerResident(input, preference?.enabled ?? false);
      reportInteractiveLogin(result.user.id);
      setHasSessionLogin(true);
      applyAuth(result.user, result.token);
      return { verificationRequired: result.verificationRequired, verificationSent: result.verificationSent, verificationError: result.verificationError };
    }),
    completeMobileRecovery: input => runInteractive(async () => {
      const preference = await loginSession.readPreference().catch(() => null);
      const recovered = await addPasswordToSmsAccount(input);
      try {
        const result = await loginRecoveredResident(input.phone, input.password, recovered, preference?.enabled ?? false);
        reportInteractiveLogin(result.user.id);
        setHasSessionLogin(true);
        applyAuth(result.user, result.token);
      } catch {
        throw new Error('Your password was set. Return to mobile number sign-in and use your new password.');
      }
    }),
    refreshVerification: async () => {
      const result = await refreshEmailVerification();
      applyAuth(result.user, result.token);
      void loginSession.updateProfile(result.user).catch(() => undefined);
      return result.user.emailVerified === true;
    },
    updateProfile: async (input) => {
      const result = await updateUserProfile(input);
      applyAuth(result.user, result.token);
    },
    signOut: async () => {
      await logout();
      setSessionError(null);
      setRestoringProfile(false);
      setHasSessionLogin(false);
      setUser(null);
      setToken(null);
      setAuthToken(null);
    },
  }), [user, token, initializing, hasSessionLogin, sessionError, restoringProfile, retrySession]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

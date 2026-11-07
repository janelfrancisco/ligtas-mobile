import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';

import { cacheAuthProfile, loginOfficial, loginResident, logout, registerResident, refreshEmailVerification, setAuthToken, updateUserProfile, watchCurrentAuthUser, type User } from '@/services/api';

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
  confirmSms: (input: { phone: string; verificationId: string; code: string; registration?: PhoneResidentInput }) => Promise<void>;
  updateProfile: (input: { name: string; phone?: string; barangayId?: string | null; address?: string }) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [hasSessionLogin, setHasSessionLogin] = useState(false);

  const applyAuth = (nextUser: User, nextToken: string) => {
    setUser(nextUser);
    setToken(nextToken);
    setAuthToken(nextToken);
    void cacheAuthProfile(nextUser);
  };

  useEffect(() => watchCurrentAuthUser((response) => {
    // Restore the signed-in route guard from Firebase's persisted auth state.
    // Without this, remembered Firebase sessions load but protected screens stay locked.
    setHasSessionLogin(Boolean(response));
    if (response) {
      applyAuth(response.user, response.token);
    } else {
      setHasSessionLogin(false);
      setUser(null);
      setToken(null);
      setAuthToken(null);
    }
    setInitializing(false);
  }, () => setInitializing(false)), []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    token,
    initializing,
    isSignedIn: Boolean(user && hasSessionLogin),
    hasSessionLogin,
    signInResident: async (phone, password, remember) => {
      const result = await loginResident(phone, password, remember);
      setHasSessionLogin(true);
      applyAuth(result.user, result.token);
      return result.user.emailVerified === true;
    },
    signInOfficial: async (email, password, remember) => {
      const result = await loginOfficial(email, password, remember);
      setHasSessionLogin(true);
      applyAuth(result.user, result.token);
    },
    signUpResident: async (input) => {
      const result = await registerResident(input);
      setHasSessionLogin(true);
      applyAuth(result.user, result.token);
      return { verificationSent: result.verificationSent, verificationError: result.verificationError };
    },
    confirmSms: async (input) => {
      const result = await confirmResidentSms(input);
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

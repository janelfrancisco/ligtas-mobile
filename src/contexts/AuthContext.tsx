import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';

import { loginResident, loginWithEmail, logout, registerResident, setAuthToken, updateUserProfile, watchCurrentAuthUser, type User } from '@/services/api';

type AuthContextValue = {
  user: User | null;
  token: string | null;
  initializing: boolean;
  isSignedIn: boolean;
  signInResident: (phone: string, password: string) => Promise<void>;
  signInOfficial: (email: string, password: string) => Promise<void>;
  signUpResident: (input: { name: string; phone: string; password: string; barangayId?: string }) => Promise<void>;
  updateProfile: (input: { name: string; phone?: string; barangayId?: string | null; address?: string }) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [initializing, setInitializing] = useState(true);

  const applyAuth = (nextUser: User, nextToken: string) => {
    setUser(nextUser);
    setToken(nextToken);
    setAuthToken(nextToken);
  };

  useEffect(() => watchCurrentAuthUser((response) => {
    if (response) {
      applyAuth(response.user, response.token);
    } else {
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
    isSignedIn: Boolean(user && token),
    signInResident: async (phone, password) => {
      const result = await loginResident(phone, password);
      applyAuth(result.user, result.token);
    },
    signInOfficial: async (email, password) => {
      const result = await loginWithEmail(email, password);
      applyAuth(result.user, result.token);
    },
    signUpResident: async (input) => {
      const result = await registerResident(input);
      applyAuth(result.user, result.token);
    },
    updateProfile: async (input) => {
      const result = await updateUserProfile(input);
      applyAuth(result.user, result.token);
    },
    signOut: async () => {
      await logout();
      setUser(null);
      setToken(null);
      setAuthToken(null);
    },
  }), [user, token, initializing]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

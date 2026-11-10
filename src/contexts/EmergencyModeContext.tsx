import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, getDocFromServer, onSnapshot } from 'firebase/firestore';
import { AppState, type AppStateStatus } from 'react-native';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/services/firebase';
import { normalizeEmergencyMode, shouldApplyEmergencyMode, shouldRefreshEmergencyModeOnForeground, type EmergencyModeState } from '@/services/emergencyModeState';

type EmergencyModeValue = {
  active: boolean | null;
  loading: boolean;
};

const EmergencyModeContext = createContext<EmergencyModeValue | undefined>(undefined);
const CACHE_KEY = 'ligtas:system-settings:emergency-mode:v1';
const FOREGROUND_REFRESH_INTERVAL_MS = 60_000;
type EmergencyModeSyncState = { uid: string | null; mode: EmergencyModeState | null; loading: boolean };

export function EmergencyModeProvider({ children }: { children: ReactNode }) {
  const { user, initializing } = useAuth();
  const [syncState, setSyncState] = useState<EmergencyModeSyncState>({ uid: null, mode: null, loading: true });
  const modeRef = useRef<EmergencyModeState | null>(null);
  const lastModeCheckAt = useRef(0);
  const appState = useRef<AppStateStatus>(AppState.currentState);

  useEffect(() => {
    if (initializing) return undefined;
    const uid = user?.id;
    let active = true;
    modeRef.current = null;

    if (!uid) {
      return () => { active = false; };
    }

    const markLoaded = () => {
      if (!active) return;
      setSyncState(current => current.uid === uid
        ? { ...current, loading: false }
        : { uid, mode: modeRef.current, loading: false });
    };

    const apply = (next: EmergencyModeState, fromCache: boolean) => {
      if (!active || !shouldApplyEmergencyMode(next, modeRef.current, fromCache)) return;
      modeRef.current = next;
      setSyncState({ uid, mode: next, loading: false });
      void AsyncStorage.setItem(CACHE_KEY, JSON.stringify(next)).catch(() => undefined);
    };
    const settingRef = doc(db, 'systemSettings', 'emergencyMode');

    void AsyncStorage.getItem(CACHE_KEY).then((cached) => {
      if (!active || !cached) return;
      try { apply(normalizeEmergencyMode(JSON.parse(cached)), true); } catch { /* Ignore a corrupt local cache. */ }
    }).catch(() => undefined);

    const unsubscribe = onSnapshot(settingRef, { includeMetadataChanges: true }, (snapshot) => {
      const fromCache = snapshot.metadata.fromCache;
      if (fromCache && !snapshot.exists()) {
        markLoaded();
        return;
      }
      const next = normalizeEmergencyMode(snapshot.exists() ? snapshot.data() : { active: false, revision: 0 });
      apply(next, fromCache);
      if (!fromCache) lastModeCheckAt.current = Date.now();
      markLoaded();
    }, () => {
      // Keep the last confirmed or cached setting while offline or if rules deny the read.
      markLoaded();
    });

    appState.current = AppState.currentState;
    const stateSubscription = AppState.addEventListener('change', (nextState) => {
      const previousState = appState.current;
      appState.current = nextState;
      const now = Date.now();
      if (!shouldRefreshEmergencyModeOnForeground(previousState, nextState, lastModeCheckAt.current, now, FOREGROUND_REFRESH_INTERVAL_MS)) return;
      // Throttle failed offline attempts too; the listener will reconcile when connectivity returns.
      lastModeCheckAt.current = now;
      void getDocFromServer(settingRef).then((snapshot) => {
        if (!active) return;
        const next = normalizeEmergencyMode(snapshot.exists() ? snapshot.data() : { active: false, revision: 0 });
        apply(next, false);
        lastModeCheckAt.current = Date.now();
        markLoaded();
      }).catch(() => undefined);
    });

    return () => {
      active = false;
      unsubscribe();
      stateSubscription.remove();
    };
  }, [initializing, user?.id]);

  const currentSync = user?.id === syncState.uid ? syncState : null;
  const loading = initializing || (Boolean(user?.id) && (!currentSync || currentSync.loading));
  return <EmergencyModeContext.Provider value={{ active: currentSync?.mode?.active ?? null, loading }}>{children}</EmergencyModeContext.Provider>;
}
export function useEmergencyMode() { const context = useContext(EmergencyModeContext); if (!context) throw new Error('useEmergencyMode must be used within EmergencyModeProvider'); return context; }

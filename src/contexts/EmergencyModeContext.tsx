import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, getDocFromServer, onSnapshot, type Unsubscribe } from 'firebase/firestore';
import { AppState, type AppStateStatus } from 'react-native';
import { createContext, useCallback, useContext, useEffect, useReducer, useRef, useState, type ReactNode } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/services/firebase';
import {
  emergencyViewActive,
  INITIAL_EMERGENCY_VIEW_STATE,
  normalizeEmergencyMode,
  reduceEmergencyViewState,
  shouldApplyEmergencyMode,
  shouldRefreshEmergencyModeOnForeground,
  type EmergencyModeState,
  type EmergencyViewMode,
} from '@/services/emergencyModeState';

type EmergencyModeValue = {
  active: boolean | null;
  viewActive: boolean;
  setViewMode: (active: boolean) => void;
  loading: boolean;
  freshness: 'unknown' | 'cached' | 'verified';
  selectedMode: EmergencyViewMode;
  selectMode: (mode: EmergencyViewMode) => boolean;
};

const EmergencyModeContext = createContext<EmergencyModeValue | undefined>(undefined);
const CACHE_KEY = 'ligtas:system-settings:emergency-mode:v1';
const VIEW_MODE_KEY = 'ligtas:emergency-view:v1:';
const FOREGROUND_REFRESH_INTERVAL_MS = 60_000;
type EmergencyModeSyncState = { uid: string | null; mode: EmergencyModeState | null; loading: boolean; freshness: 'unknown' | 'cached' | 'verified' };

export function EmergencyModeProvider({ children }: { children: ReactNode }) {
  const { user, initializing } = useAuth();
  const [syncState, setSyncState] = useState<EmergencyModeSyncState>({ uid: null, mode: null, loading: true, freshness: 'unknown' });
  const [viewState, dispatchView] = useReducer(reduceEmergencyViewState, INITIAL_EMERGENCY_VIEW_STATE);
  const viewPreferenceGeneration = useRef(0);
  const modeRef = useRef<EmergencyModeState | null>(null);
  const freshnessRef = useRef<'unknown' | 'cached' | 'verified'>('unknown');
  const lastModeCheckAt = useRef(0);
  const appState = useRef<AppStateStatus>(AppState.currentState);

  useEffect(() => {
    if (initializing) return undefined;
    const uid = user?.id ?? null;
    const generation = ++viewPreferenceGeneration.current;
    let active = true;
    dispatchView({ type: 'reset', uid });
    if (!uid) return () => { active = false; };

    void AsyncStorage.getItem(`${VIEW_MODE_KEY}${uid}`).then((saved) => {
      if (!active || generation !== viewPreferenceGeneration.current) return;
      if (saved === 'regular' || saved === 'emergency') dispatchView({ type: 'select', mode: saved, uid });
    }).catch(() => undefined);

    return () => { active = false; };
  }, [initializing, user?.id]);

  useEffect(() => {
    if (initializing) return undefined;
    const uid = user?.id;
    let active = true;
    let stopListening: Unsubscribe;
    let listenerFailed = false;
    lastModeCheckAt.current = 0;
    modeRef.current = null;
    freshnessRef.current = 'unknown';
    if (!uid) {
      return () => { active = false; };
    }

    const markLoaded = () => {
      if (!active) return;
      setSyncState(current => current.uid === uid
        ? { ...current, loading: false }
        : { uid, mode: modeRef.current, loading: false, freshness: freshnessRef.current });
    };

    const apply = (next: EmergencyModeState, source: 'persistent-cache' | 'firestore-cache' | 'server') => {
      if (!active) return;
      if (source === 'persistent-cache' && freshnessRef.current === 'verified') return;
      const fromCache = source !== 'server';
      if (!shouldApplyEmergencyMode(next, modeRef.current, fromCache)) {
        if (source === 'firestore-cache') {
          freshnessRef.current = 'cached';
          setSyncState(current => current.uid === uid ? { ...current, freshness: 'cached', loading: false } : current);
        }
        return;
      }
      modeRef.current = next;
      freshnessRef.current = fromCache ? 'cached' : 'verified';
      dispatchView({ type: 'official-status', active: next.active });
      setSyncState({ uid, mode: next, loading: false, freshness: freshnessRef.current });
      void AsyncStorage.setItem(CACHE_KEY, JSON.stringify(next)).catch(() => undefined);
    };
    const settingRef = doc(db, 'systemSettings', 'emergencyMode');

    void AsyncStorage.getItem(CACHE_KEY).then((cached) => {
      if (!active || !cached) return;
      try { apply(normalizeEmergencyMode(JSON.parse(cached)), 'persistent-cache'); } catch { /* Ignore a corrupt local cache. */ }
    }).catch(() => undefined);

    const listen = () => {
      listenerFailed = false;
      stopListening = onSnapshot(settingRef, { includeMetadataChanges: true }, snapshot => {
        if (snapshot.metadata.hasPendingWrites) return;
        const fromCache = snapshot.metadata.fromCache;
        if (fromCache && !snapshot.exists()) {
          markLoaded();
          return;
        }
        const next = normalizeEmergencyMode(snapshot.data());
        apply(next, fromCache ? 'firestore-cache' : 'server');
        if (!fromCache) lastModeCheckAt.current = Date.now();
        markLoaded();
      }, () => {
        if (!active) return;
        listenerFailed = true;
        freshnessRef.current = modeRef.current ? 'cached' : 'unknown';
        setSyncState({ uid, mode: modeRef.current, loading: false, freshness: freshnessRef.current });
      });
    };
    listen();

    appState.current = AppState.currentState;
    const stateSubscription = AppState.addEventListener('change', (nextState) => {
      const previousState = appState.current;
      appState.current = nextState;
      if (listenerFailed && previousState !== 'active' && nextState === 'active') {
        stopListening();
        listen();
        return;
      }
      const now = Date.now();
      if (!shouldRefreshEmergencyModeOnForeground(previousState, nextState, lastModeCheckAt.current, now, FOREGROUND_REFRESH_INTERVAL_MS)) return;
      // Throttle failed offline attempts too; the listener will reconcile when connectivity returns.
      lastModeCheckAt.current = now;
      void getDocFromServer(settingRef).then((snapshot) => {
        if (!active) return;
        const next = normalizeEmergencyMode(snapshot.exists() ? snapshot.data() : { active: false, revision: 0 });
        apply(next, 'server');
        lastModeCheckAt.current = Date.now();
        markLoaded();
      }).catch(() => undefined);
    });

    return () => {
      active = false;
      stopListening();
      stateSubscription.remove();
    };
  }, [initializing, user?.id]);

  const currentSync = user?.id === syncState.uid ? syncState : null;
  const loading = initializing || (Boolean(user?.id) && (!currentSync || currentSync.loading));
  const officialActive = currentSync?.mode?.active ?? null;
  const selectedMode = user?.id && viewState.uid === user.id ? viewState.selectedMode : 'regular';
  const personalChoice = user?.id && viewState.uid === user.id ? selectedMode === 'emergency' : null;
  const viewActive = emergencyViewActive(officialActive, personalChoice);
  const selectMode = useCallback((mode: EmergencyViewMode) => {
    const uid = user?.id;
    if (!uid) return false;
    viewPreferenceGeneration.current += 1;
    dispatchView({ type: 'select', mode, uid });
    void AsyncStorage.setItem(`${VIEW_MODE_KEY}${uid}`, mode).catch(() => undefined);
    return true;
  }, [user?.id]);
  const setViewMode = useCallback((active: boolean) => {
    void selectMode(active ? 'emergency' : 'regular');
  }, [selectMode]);
  return <EmergencyModeContext.Provider value={{
    active: officialActive, viewActive, setViewMode, loading,
    freshness: currentSync?.freshness ?? 'unknown', selectedMode, selectMode,
  }}>{children}</EmergencyModeContext.Provider>;
}
export function useEmergencyMode() { const context = useContext(EmergencyModeContext); if (!context) throw new Error('useEmergencyMode must be used within EmergencyModeProvider'); return context; }

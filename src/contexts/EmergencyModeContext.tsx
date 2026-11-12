import AsyncStorage from '@react-native-async-storage/async-storage';
import { doc, getDocFromServer, onSnapshot } from 'firebase/firestore';
import { Alert, AppState } from 'react-native';
import { createContext, useContext, useEffect, useReducer, useRef, type ReactNode } from 'react';

import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { isForegroundTransition } from '@/services/accountActivity';
import { db } from '@/services/firebase';
import {
  emergencyViewActive,
  INITIAL_EMERGENCY_VIEW_STATE,
  normalizeEmergencyMode,
  reduceEmergencyViewState,
  shouldApplyEmergencyMode,
  type EmergencyModeState,
} from '@/services/emergencyModeState';

type EmergencyModeValue = {
  mode: EmergencyModeState | null;
  active: boolean | null;
  viewActive: boolean;
  setViewMode: (active: boolean) => void;
  loading: boolean;
};

const Context = createContext<EmergencyModeValue | undefined>(undefined);
const CACHE_KEY = 'ligtas:system-settings:emergency-mode:v1';
const STARTUP_WAIT_MS = 4000;

export function EmergencyModeProvider({ children }: { children: ReactNode }) {
  const { user, initializing } = useAuth();
  const { t } = useLanguage();
  const translate = useRef(t);
  useEffect(() => { translate.current = t; }, [t]);
  const uid = user?.role === 'RESIDENT' ? user.id : null;
  const [state, dispatch] = useReducer(reduceEmergencyViewState, INITIAL_EMERGENCY_VIEW_STATE);

  useEffect(() => {
    if (initializing || !uid) return;
    const setting = doc(db, 'systemSettings', 'emergencyMode');
    let active = true;
    let mode: EmergencyModeState | null = null;
    let ready = false;
    let verified = false;
    let serverUpdates = 0;
    let listenerFailed = false;
    let previousAppState = AppState.currentState;
    const announced = new Set<string>();
    const announceActivation = (next: EmergencyModeState) => {
      if (!next.active) return;
      const revision = `${next.revision}:${next.changedAtMillis ?? ''}`;
      if (announced.has(revision)) return;
      announced.add(revision);
      const key = `ligtas:emergency-announcement:${uid}`;
      void AsyncStorage.getItem(key).catch(() => null).then(previous => {
        if (!active || previous === revision || !mode?.active
          || mode.revision !== next.revision || mode.changedAtMillis !== next.changedAtMillis) return;
        Alert.alert(translate.current('Emergency mode activated'), translate.current('LGU or MDRRMO personnel activated emergency mode. Your resident interface is now in emergency mode.'));
        void AsyncStorage.setItem(key, revision).catch(() => undefined);
      });
    };

    const publish = () => {
      if (active) dispatch({ type: 'sync', uid, mode, ready });
    };
    const settle = () => {
      ready = true;
      publish();
    };
    const startupTimer = setTimeout(settle, STARTUP_WAIT_MS);
    const apply = (next: EmergencyModeState, fromCache: boolean) => {
      if (!active || (fromCache && verified) || !shouldApplyEmergencyMode(next, mode, fromCache)) return;
      mode = next;
      if (fromCache) {
        publish();
      } else {
        verified = true;
        serverUpdates += 1;
        clearTimeout(startupTimer);
        settle();
        announceActivation(next);
        void AsyncStorage.setItem(CACHE_KEY, JSON.stringify(next)).catch(() => undefined);
      }
    };

    const restoreCache = AsyncStorage.getItem(CACHE_KEY).then((cached) => {
      if (cached) apply(normalizeEmergencyMode(JSON.parse(cached)), true);
    }).catch(() => undefined);

    const listen = () => {
      listenerFailed = false;
      return onSnapshot(setting, { includeMetadataChanges: true }, (snapshot) => {
        if (snapshot.metadata.hasPendingWrites) return;
        const fromCache = snapshot.metadata.fromCache;
        if (fromCache && !snapshot.exists()) return;
        apply(normalizeEmergencyMode(snapshot.data()), fromCache);
      }, () => {
        listenerFailed = true;
        void restoreCache.then(settle);
      });
    };
    let stopListening = listen();
    const refreshFromServer = () => {
      const latestUpdate = serverUpdates;
      void getDocFromServer(setting).then((snapshot) => {
        if (serverUpdates === latestUpdate) apply(normalizeEmergencyMode(snapshot.data()), false);
      }).catch(() => undefined);
    };
    refreshFromServer();
    const subscription = AppState.addEventListener('change', (next) => {
      const resumed = isForegroundTransition(previousAppState, next);
      previousAppState = next;
      if (!resumed) return;
      if (listenerFailed) {
        stopListening();
        stopListening = listen();
      }
      refreshFromServer();
    });

    return () => {
      active = false;
      clearTimeout(startupTimer);
      stopListening();
      subscription.remove();
      dispatch({ type: 'reset', uid });
    };
  }, [initializing, uid]);

  const current = uid && uid === state.uid ? state : INITIAL_EMERGENCY_VIEW_STATE;
  return <Context.Provider value={{
    mode: current.mode,
    active: current.mode?.active ?? null,
    viewActive: emergencyViewActive(current),
    loading: initializing || (Boolean(uid) && !current.ready),
    setViewMode: (active) => { if (uid) dispatch({ type: 'select', uid, active }); },
  }}>{children}</Context.Provider>;
}

export function useEmergencyMode() {
  const context = useContext(Context);
  if (!context) throw new Error('useEmergencyMode must be used within EmergencyModeProvider');
  return context;
}

import { createContext, useCallback, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Network from 'expo-network';
import { AppState } from 'react-native';

import { useAuth } from '@/contexts/AuthContext';
import { backendOperation } from '@/services/backendOperation';
import { watchUploadedAttendance } from '@/services/outbox';
import { watchAttendanceCenters } from '@/services/operationalCache';

import { queueAttendance, type AttendanceInput } from '@/services/attendance';
import type { AttendanceOutcome } from '@/services/outbox';
import { isForegroundTransition } from '@/services/accountActivity';
import { recentCheckins } from '@/services/recentCheckins';

export type EvacuationCheckin = {
  status?: string;
  manual?: boolean;
  contact?: string;
  id: string;
  householdId: string;
  householdName?: string;
  householdDisplayId?: string;
  evacuationCenterId?: string;
  evacuationCenter: string;
  memberIds: string[];
  memberNames?: string[];
  recordedAt: number | null;
  recordedBy?: string | null;
  householdRoster?: import('@/services/householdAttendance').HouseholdAttendance | null;
  originalMemberIds?: string[];
  originalMemberNames?: string[];
  memberCheckouts?: Record<string, { checkedOutAt: number | null }>;
  checkedOutAt?: number | null;
};

type Value = {
  loading: boolean;
  error: string;
  stale: boolean;
  retry: () => void;
  checkins: EvacuationCheckin[];
  recent: EvacuationCheckin[];
  checkinsToday: number;
  hasCheckin: (householdId: string, evacuationCenter: string) => boolean;
  recordCheckin: (checkin: AttendanceInput) => Promise<AttendanceOutcome | { status: 'queued' }>;
};

const Context = createContext<Value | undefined>(undefined);
const EMPTY_CHECKINS: EvacuationCheckin[] = [];

export function EvacuationCheckinsProvider({ children }: { children: ReactNode }) {
  const { initializing, user } = useAuth();
  const scope = user?.role === 'LGU_ADMIN' ? user.id
    : user?.role === 'BARANGAY_OFFICIAL' ? `${user.id}:${user.barangayId ?? ''}` : null;
  const [attempt, setAttempt] = useState(0);
  const [sync, setSync] = useState<{ scope: string | null; attempt: number; error: string; stale: boolean }>({ scope: null, attempt: -1, error: '', stale: false });
  const [snapshot, setSnapshot] = useState(() => ({ scope: null as string | null, records: EMPTY_CHECKINS, now: Date.now() }));
  const checkins = scope === snapshot.scope ? snapshot.records : EMPTY_CHECKINS;
  const { entries: recent, nextChangeAt } = useMemo(() => recentCheckins(checkins, snapshot.now), [checkins, snapshot.now]);

  useEffect(() => {
    if (initializing || !scope || !user?.id) return;
    let active = true, live = false, fetching = false, queued = false, catalog = '';
    const key = 'ligtas:attendance-records:' + scope;
    void AsyncStorage.getItem(key).then(cached => {
      if (active && !live && cached) {
        setSnapshot({ scope, records: JSON.parse(cached), now: Date.now() });
        setSync(current => ({ scope, attempt, error: current.scope === scope ? current.error : '', stale: true }));
      }
    }).catch(() => undefined);
    const refresh = () => {
      if (!active) return;
      if (fetching) { queued = true; return; }
      fetching = true; queued = false;
      void backendOperation<EvacuationCheckin[]>('evacuation-centers/attendance', undefined, 'GET').then(records => {
        if (!active) return;
        if (!Array.isArray(records)) throw new Error('Attendance response unavailable.');
        live = true;
        setSync({ scope, attempt, error: '', stale: false });
        setSnapshot({ scope, records, now: Date.now() });
        void AsyncStorage.setItem(key, JSON.stringify(records)).catch(() => undefined);
      }).catch(error => {
        if (active) setSync({ scope, attempt, error: 'Unable to refresh attendance. Check your connection and try again.', stale: true });
        if (active && [401, 403].includes(error?.status)) {
          live = true;
          setSnapshot({ scope, records: EMPTY_CHECKINS, now: Date.now() });
          void AsyncStorage.removeItem(key).catch(() => undefined);
        }
      }).finally(() => { fetching = false; if (active && queued) refresh(); });
    };
    refresh();
    const stopCenters = watchAttendanceCenters(centers => {
      const next = centers.map(center => [center.id, center.occupied, center.status, center.attendanceRevision].join(':')).join('|');
      if (catalog && next !== catalog) refresh();
      catalog = next;
    }, () => undefined);
    const stopOutbox = watchUploadedAttendance(refresh);
    let connected: boolean | null = null;
    const network = Network.addNetworkStateListener(value => {
      const next = value.isConnected === false || value.isInternetReachable === false ? false : value.isConnected === true ? true : null;
      if (next === true && connected !== true) refresh();
      if (next !== null) connected = next;
    });
    let previousState = AppState.currentState;
    const subscription = AppState.addEventListener('change', next => {
      if (isForegroundTransition(previousState, next)) refresh();
      previousState = next;
    });
    return () => { active = false; stopCenters(); stopOutbox(); subscription.remove(); network.remove(); };
  }, [initializing, scope, user?.id, attempt]);

  useEffect(() => {
    if (nextChangeAt === null) return;
    const timer = setTimeout(() => setSnapshot((previous) => ({ ...previous, now: Date.now() })), Math.max(1, Math.min(2_147_483_647, nextChangeAt - Date.now())));
    return () => clearTimeout(timer);
  }, [nextChangeAt, snapshot.now]);

  const hasCheckin = useCallback((householdId: string, evacuationCenter: string) => checkins.some((item) => (
    item.status !== 'checked_out' && item.householdId === householdId && item.evacuationCenter === evacuationCenter
  )), [checkins]);

  const recordCheckin = async (checkin: AttendanceInput) => {
    const result = await queueAttendance(checkin);
    return 'outcome' in result && result.outcome ? result.outcome : { status: 'queued' as const };
  };

  const loading = !!scope && (sync.scope !== scope || sync.attempt !== attempt);
  const error = sync.scope === scope ? sync.error : '';
  const stale = sync.scope === scope && sync.stale;
  const retry = useCallback(() => setAttempt(value => value + 1), []);
  const value = useMemo(() => ({
    loading, error, stale, retry,
    checkins,
    recent,
    checkinsToday: checkins.filter((item) => isToday(item.recordedAt, snapshot.now)).length,
    hasCheckin,
    recordCheckin,
  }), [checkins, hasCheckin, recent, snapshot.now, loading, error, stale, retry]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useEvacuationCheckins() {
  const context = useContext(Context);
  if (!context) throw new Error('useEvacuationCheckins must be used within EvacuationCheckinsProvider');
  return context;
}

function isToday(value: EvacuationCheckin['recordedAt'], now: number) {
  if (value === null || value > now) return false;
  const date = new Date(value);
  const today = new Date(now);
  return date.getFullYear() === today.getFullYear()
    && date.getMonth() === today.getMonth()
    && date.getDate() === today.getDate();
}

import { createContext, useCallback, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { AppState } from 'react-native';

import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/services/firebase';

import { queueAttendance, type AttendanceInput } from '@/services/attendance';
import { isForegroundTransition } from '@/services/accountActivity';
import { checkinEventTime, recentCheckins } from '@/services/recentCheckins';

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
};

type Value = {
  checkins: EvacuationCheckin[];
  recent: EvacuationCheckin[];
  checkinsToday: number;
  hasCheckin: (householdId: string, evacuationCenter: string) => boolean;
  recordCheckin: (checkin: Omit<EvacuationCheckin, 'id' | 'recordedAt' | 'recordedBy'>) => Promise<boolean>;
};

const Context = createContext<Value | undefined>(undefined);
const EMPTY_CHECKINS: EvacuationCheckin[] = [];

export function EvacuationCheckinsProvider({ children }: { children: ReactNode }) {
  const { initializing, user } = useAuth();
  const scope = user?.role === 'LGU_ADMIN' ? user.id
    : user?.role === 'BARANGAY_OFFICIAL' ? `${user.id}:${user.barangayId ?? ''}` : null;
  const [snapshot, setSnapshot] = useState(() => ({ scope: null as string | null, records: EMPTY_CHECKINS, now: Date.now() }));
  const checkins = scope === snapshot.scope ? snapshot.records : EMPTY_CHECKINS;
  const { entries: recent, nextChangeAt } = useMemo(() => recentCheckins(checkins, snapshot.now), [checkins, snapshot.now]);

  useEffect(() => {
    if (initializing || !scope) return;
    const records = query(collection(db, 'evacuationRecords'), ...(user?.role === 'LGU_ADMIN' ? [] : [where('barangayId', '==', user?.barangayId ?? '__unassigned__')]));
    const listen = () => onSnapshot(records, { includeMetadataChanges: true }, (result) => {
      const entries = result.docs.map((item) => {
        const data = item.data();
        return {
          id: item.id,
          status: data.status ?? 'checked_in',
          householdId: String(data.householdId ?? ''),
          householdName: typeof data.householdName === 'string' ? data.householdName : undefined,
          householdDisplayId: typeof data.householdDisplayId === 'string' ? data.householdDisplayId
            : typeof data.householdReference === 'string' ? data.householdReference : undefined,
          evacuationCenterId: typeof data.evacuationCenterId === 'string' ? data.evacuationCenterId : undefined,
          evacuationCenter: String(data.evacuationCenter ?? data.centerName ?? ''),
          memberIds: Array.isArray(data.memberIds) ? data.memberIds.map(String) : [],
          memberNames: Array.isArray(data.memberNames) ? data.memberNames.map(String) : undefined,
          recordedAt: checkinEventTime(data),
          recordedBy: typeof data.recordedBy === 'string' ? data.recordedBy : null,
        };
      });
      setSnapshot((previous) => ({ scope, now: Date.now(), records: result.metadata.fromCache && !entries.length && previous.scope === scope ? previous.records : entries }));
    }, (error) => {
      console.error('Evacuation check-in sync failed:', error);
      setSnapshot({ scope, records: EMPTY_CHECKINS, now: Date.now() });
    });
    let stop = listen();
    let previousState = AppState.currentState;
    const subscription = AppState.addEventListener('change', (next) => {
      if (isForegroundTransition(previousState, next)) {
        setSnapshot((previous) => ({ ...previous, now: Date.now() }));
        stop();
        stop = listen();
      }
      previousState = next;
    });
    return () => { stop(); subscription.remove(); };
  }, [initializing, scope, user?.role, user?.barangayId]);

  useEffect(() => {
    if (nextChangeAt === null) return;
    const timer = setTimeout(() => setSnapshot((previous) => ({ ...previous, now: Date.now() })), Math.max(1, Math.min(2_147_483_647, nextChangeAt - Date.now())));
    return () => clearTimeout(timer);
  }, [nextChangeAt, snapshot.now]);

  const hasCheckin = useCallback((householdId: string, evacuationCenter: string) => checkins.some((item) => (
    item.status !== 'checked_out' && item.householdId === householdId && item.evacuationCenter === evacuationCenter
  )), [checkins]);

  const recordCheckin = async (checkin: AttendanceInput) => {
    await queueAttendance(checkin);
    return true;
  };

  const value = useMemo(() => ({
    checkins,
    recent,
    checkinsToday: checkins.filter((item) => isToday(item.recordedAt, snapshot.now)).length,
    hasCheckin,
    recordCheckin,
  }), [checkins, hasCheckin, recent, snapshot.now]);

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

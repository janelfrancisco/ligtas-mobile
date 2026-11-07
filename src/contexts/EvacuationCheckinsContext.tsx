import { createContext, useCallback, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, where, type Timestamp } from 'firebase/firestore';

import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/services/firebase';

import { queueAttendance, type AttendanceInput } from '@/services/attendance';

export type EvacuationCheckin = {
  status?: string;
  manual?: boolean;
  contact?: string;
  id: string;
  householdId: string;
  householdName?: string;
  evacuationCenterId?: string;
  evacuationCenter: string;
  memberIds: string[];
  memberNames?: string[];
  memberRelationships?: string[];
  recordedAt: Timestamp | Date | string | null;
  recordedBy?: string | null;
};

type Value = {
  checkins: EvacuationCheckin[];
  checkinsToday: number;
  hasCheckin: (householdId: string, evacuationCenter: string) => boolean;
  recordCheckin: (checkin: Omit<EvacuationCheckin, 'id' | 'recordedAt' | 'recordedBy'>) => Promise<boolean>;
};

const Context = createContext<Value | undefined>(undefined);

export function EvacuationCheckinsProvider({ children }: { children: ReactNode }) {
  const { initializing, user } = useAuth();
  const [checkins, setCheckins] = useState<EvacuationCheckin[]>([]);

  useEffect(() => {
    if (initializing) return undefined;

    const canReadCheckins = user?.role === 'BARANGAY_OFFICIAL' || user?.role === 'LGU_ADMIN';
    if (!canReadCheckins) {
      setCheckins([]);
      return undefined;
    }

    return onSnapshot(query(collection(db, 'evacuationRecords'), ...(user?.role === 'LGU_ADMIN' ? [] : [where('barangayId', '==', user?.barangayId ?? '__unassigned__')])), (snapshot) => {
      setCheckins(snapshot.docs.map((item) => {
        const data = item.data();
        return {
          id: item.id,
          status: data.status ?? 'checked_in',
          householdId: String(data.householdId ?? ''),
          householdName: typeof data.householdName === 'string' ? data.householdName : undefined,
          evacuationCenterId: typeof data.evacuationCenterId === 'string' ? data.evacuationCenterId : undefined,
          evacuationCenter: String(data.evacuationCenter ?? data.centerName ?? ''),
          memberIds: Array.isArray(data.memberIds) ? data.memberIds.map(String) : [],
          memberNames: Array.isArray(data.memberNames) ? data.memberNames.map(String) : undefined,
          memberRelationships: Array.isArray(data.memberRelationships) ? data.memberRelationships.map(String) : undefined,
          recordedAt: data.recordedAt ?? data.createdAt ?? null,
          recordedBy: typeof data.recordedBy === 'string' ? data.recordedBy : null,
        };
      }).filter((item) => !isSampleHousehold(item)));
    }, (error) => {
      console.error('Evacuation check-in sync failed:', error);
      setCheckins([]);
    });
  }, [initializing, user?.id, user?.role, user?.barangayId]);

  const hasCheckin = useCallback((householdId: string, evacuationCenter: string) => checkins.some((item) => (
    item.status !== 'checked_out' && item.householdId === householdId && item.evacuationCenter === evacuationCenter
  )), [checkins]);

  const recordCheckin = async (checkin: AttendanceInput) => {
    await queueAttendance(checkin);
    return true;
  };

  const value = useMemo(() => ({
    checkins,
    checkinsToday: checkins.filter((item) => isToday(item.recordedAt)).length,
    hasCheckin,
    recordCheckin,
  }), [checkins, hasCheckin]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useEvacuationCheckins() {
  const context = useContext(Context);
  if (!context) throw new Error('useEvacuationCheckins must be used within EvacuationCheckinsProvider');
  return context;
}

function isSampleHousehold(checkin: Pick<EvacuationCheckin, 'householdId' | 'householdName'>) {
  return [checkin.householdId, checkin.householdName ?? ''].some((value) =>
    /^sample[_\s-]+household$/i.test(value.trim()),
  );
}

function isToday(value: EvacuationCheckin['recordedAt']) {
  const date = value && typeof value === 'object' && 'toDate' in value
    ? value.toDate()
    : value
      ? new Date(value)
      : null;
  if (!date || Number.isNaN(date.getTime())) return false;

  const today = new Date();
  return date.getFullYear() === today.getFullYear()
    && date.getMonth() === today.getMonth()
    && date.getDate() === today.getDate();
}

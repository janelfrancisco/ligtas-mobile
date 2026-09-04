import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { addDoc, collection, onSnapshot, serverTimestamp, type Timestamp } from 'firebase/firestore';

import { useAuth } from '@/contexts/AuthContext';
import { auth, db } from '@/services/firebase';

export type EvacuationCheckin = {
  id: string;
  householdId: string;
  householdName?: string;
  evacuationCenterId?: string;
  evacuationCenter: string;
  memberIds: string[];
  memberNames?: string[];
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

    return onSnapshot(collection(db, 'evacuationRecords'), (snapshot) => {
      setCheckins(snapshot.docs.map((item) => {
        const data = item.data();
        return {
          id: item.id,
          householdId: String(data.householdId ?? ''),
          householdName: typeof data.householdName === 'string' ? data.householdName : undefined,
          evacuationCenterId: typeof data.evacuationCenterId === 'string' ? data.evacuationCenterId : undefined,
          evacuationCenter: String(data.evacuationCenter ?? data.centerName ?? ''),
          memberIds: Array.isArray(data.memberIds) ? data.memberIds.map(String) : [],
          memberNames: Array.isArray(data.memberNames) ? data.memberNames.map(String) : undefined,
          recordedAt: data.recordedAt ?? data.createdAt ?? null,
          recordedBy: typeof data.recordedBy === 'string' ? data.recordedBy : null,
        };
      }));
    }, (error) => {
      console.error('Evacuation check-in sync failed:', error);
      setCheckins([]);
    });
  }, [initializing, user?.role]);

  const hasCheckin = (householdId: string, evacuationCenter: string) => checkins.some((item) => (
    item.householdId === householdId && item.evacuationCenter === evacuationCenter
  ));

  const recordCheckin = async (checkin: Omit<EvacuationCheckin, 'id' | 'recordedAt' | 'recordedBy'>) => {
    if (hasCheckin(checkin.householdId, checkin.evacuationCenter)) return false;

    await addDoc(collection(db, 'evacuationRecords'), {
      ...checkin,
      recordedBy: auth.currentUser?.uid ?? null,
      recordedByName: auth.currentUser?.displayName ?? auth.currentUser?.email ?? 'Barangay Official',
      recordedAt: serverTimestamp(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    return true;
  };

  const value = useMemo(() => ({
    checkins,
    checkinsToday: checkins.filter((item) => isToday(item.recordedAt)).length,
    hasCheckin,
    recordCheckin,
  }), [checkins]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useEvacuationCheckins() {
  const context = useContext(Context);
  if (!context) throw new Error('useEvacuationCheckins must be used within EvacuationCheckinsProvider');
  return context;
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

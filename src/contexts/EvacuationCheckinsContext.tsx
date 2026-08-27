import { createContext, ReactNode, useContext, useMemo, useState } from 'react';

export type EvacuationCheckin = { householdId: string; evacuationCenter: string; memberIds: string[]; recordedAt: string };
type Value = { checkins: EvacuationCheckin[]; checkinsToday: number; hasCheckin: (householdId: string, evacuationCenter: string) => boolean; recordCheckin: (checkin: Omit<EvacuationCheckin, 'recordedAt'>) => boolean };
const Context = createContext<Value | undefined>(undefined);

export function EvacuationCheckinsProvider({ children }: { children: ReactNode }) {
  const [checkins, setCheckins] = useState<EvacuationCheckin[]>([]);
  const hasCheckin = (householdId: string, evacuationCenter: string) => checkins.some((item) => item.householdId === householdId && item.evacuationCenter === evacuationCenter);
  const recordCheckin = (checkin: Omit<EvacuationCheckin, 'recordedAt'>) => {
    if (hasCheckin(checkin.householdId, checkin.evacuationCenter)) return false;
    setCheckins((current) => [...current, { ...checkin, recordedAt: new Date().toISOString() }]);
    return true;
  };
  const value = useMemo(() => ({ checkins, checkinsToday: checkins.length, hasCheckin, recordCheckin }), [checkins]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useEvacuationCheckins() {
  const context = useContext(Context);
  if (!context) throw new Error('useEvacuationCheckins must be used within EvacuationCheckinsProvider');
  return context;
}

import { createContext, useContext, useState, type ReactNode } from 'react';

type EmergencyModeValue = {
  active: boolean;
  enterEmergencyMode: () => void;
  exitEmergencyMode: () => void;
};

const EmergencyModeContext = createContext<EmergencyModeValue | undefined>(undefined);

export function EmergencyModeProvider({ children }: { children: ReactNode }) {
  // Emergency Mode always starts disabled and is changed only by the AppHeader toggle.
  const [active, setActive] = useState(false);
  return <EmergencyModeContext.Provider value={{ active, enterEmergencyMode: () => setActive(true), exitEmergencyMode: () => setActive(false) }}>{children}</EmergencyModeContext.Provider>;
}
export function useEmergencyMode() { const context = useContext(EmergencyModeContext); if (!context) throw new Error('useEmergencyMode must be used within EmergencyModeProvider'); return context; }

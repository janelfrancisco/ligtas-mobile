import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname, useRouter, type Href } from 'expo-router';
import { doc, onSnapshot } from 'firebase/firestore';

import { useAuth } from '@/contexts/AuthContext';
import { db } from '@/services/firebase';

type EmergencyModeValue = {
  active: boolean;
  forcedActive: boolean;
  enterEmergencyMode: () => void;
  exitEmergencyMode: () => void;
};

const EmergencyModeContext = createContext<EmergencyModeValue | undefined>(undefined);

export function EmergencyModeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [localActive, setLocalActive] = useState(false);
  const [forcedActive, setForcedActive] = useState(false);

  useEffect(() => {
    if (!user) {
      setForcedActive(false);
      setLocalActive(false);
      return undefined;
    }

    return onSnapshot(doc(db, 'systemSettings', 'emergencyMode'), (snapshot) => {
      const isActive = snapshot.exists() && snapshot.data().active === true;
      setForcedActive(isActive);
      if (!isActive) setLocalActive(false);
    }, (error) => {
      // Keep the last confirmed mode if the connection drops; the next Firestore
      // snapshot will bring this device back in sync when connectivity returns.
      console.warn('Unable to sync global emergency mode:', error.message);
    });
  }, [user?.id]);

  const value = {
    active: forcedActive || localActive,
    forcedActive,
    enterEmergencyMode: () => setLocalActive(true),
    exitEmergencyMode: () => { if (!forcedActive) setLocalActive(false); },
  };

  return <EmergencyModeContext.Provider value={value}>{children}</EmergencyModeContext.Provider>;
}

/** Forces every signed-in mobile session into emergency navigation while the
 * LGU-controlled Firestore flag is active, then returns it to the right home. */
export function EmergencyModeRouteGuard() {
  const { user } = useAuth();
  const { forcedActive } = useEmergencyMode();
  const pathname = usePathname();
  const router = useRouter();
  const wasForced = useRef(false);

  useEffect(() => {
    if (!user) { wasForced.current = false; return; }
    if (forcedActive) {
      wasForced.current = true;
      if (!pathname.startsWith('/emergency')) router.replace('/emergency/evacuation' as Href);
      return;
    }

    if (wasForced.current) {
      wasForced.current = false;
      if (pathname.startsWith('/emergency')) {
        router.replace((user.role === 'RESIDENT' ? '/(tabs)/home' : '/official/dashboard') as Href);
      }
    }
  }, [forcedActive, pathname, router, user]);

  return null;
}

export function useEmergencyMode() {
  const context = useContext(EmergencyModeContext);
  if (!context) throw new Error('useEmergencyMode must be used within EmergencyModeProvider');
  return context;
}

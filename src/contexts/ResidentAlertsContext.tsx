import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import type { AlertCardData } from '@/components/alerts/AlertCard';
import { useAuth } from '@/contexts/AuthContext';
import { watchAlerts } from '@/services/alerts';

type AlertFeedState = {
  alerts: AlertCardData[];
  loading: boolean;
  error: boolean;
  stale: boolean;
};
const initialFeed: AlertFeedState = { alerts: [], loading: true, error: false, stale: false };
const ResidentAlertsContext = createContext<(AlertFeedState & { retry: () => void }) | null>(null);

export function ResidentAlertsProvider({ children }: { children: ReactNode }) {
  const { user, hasSessionLogin, initializing } = useAuth();
  const uid = user?.role === 'RESIDENT' && hasSessionLogin && !initializing ? user.id : undefined;
  const scope = user?.barangayId;
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<(AlertFeedState & { uid: string; scope?: string | null; attempt: number }) | null>(null);
  const retry = useCallback(() => setAttempt(value => value + 1), []);

  useEffect(() => {
    if (!uid) return;
    const key = { uid, scope, attempt };
    const matches = (previous: typeof state) => previous?.uid === uid && previous.scope === scope && previous.attempt === attempt;
    return watchAlerts((alerts, info) => {
      setState(previous => ({
        ...key, alerts, loading: false, stale: info.stale,
        error: info.stale && matches(previous) && previous?.error === true,
      }));
    }, () => {
      setState(previous => ({
        ...key, alerts: matches(previous) ? previous?.alerts ?? [] : [],
        loading: false, stale: true, error: true,
      }));
    }, scope);
  }, [attempt, scope, uid]);

  const current = uid && state?.uid === uid && state.scope === scope && state.attempt === attempt ? state : initialFeed;
  return <ResidentAlertsContext.Provider value={{ ...current, retry }}>{children}</ResidentAlertsContext.Provider>;
}

export function useResidentAlerts() {
  const feed = useContext(ResidentAlertsContext);
  if (!feed) throw new Error('useResidentAlerts must be used within ResidentAlertsProvider');
  return feed;
}

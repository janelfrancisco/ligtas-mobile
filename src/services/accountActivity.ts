type AuthenticatedFirebaseUser = {
  uid: string;
  getIdToken: () => Promise<string>;
};

type ActivityFetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export const ACCOUNT_ACTIVITY_MIN_INTERVAL_MS = 15 * 60 * 1000;

export function isForegroundTransition(previous: string, next: string) {
  return (previous === 'background' || previous === 'inactive') && next === 'active';
}

export function createAccountActivityReporter(
  apiUrl: string | undefined,
  fetcher: ActivityFetch = fetch,
  clock: () => number = Date.now,
  intervalMs = ACCOUNT_ACTIVITY_MIN_INTERVAL_MS,
) {
  const baseUrl = String(apiUrl ?? '').trim().replace(/\/+$/, '');
  const lastSuccessfulWrite = new Map<string, number>();
  const pending = new Map<string, Promise<boolean>>();

  return async (user: AuthenticatedFirebaseUser | null | undefined): Promise<boolean> => {
    if (!baseUrl || !/^https?:\/\//i.test(baseUrl) || !user?.uid) return false;
    const now = clock();
    const lastSentAt = lastSuccessfulWrite.get(user.uid);
    if (lastSentAt !== undefined && now - lastSentAt < intervalMs) return false;
    const existing = pending.get(user.uid);
    if (existing) return existing;

    const request = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8_000);
      try {
        const token = await user.getIdToken();
        if (!token) return false;
        const response = await fetcher(`${baseUrl}/users/activity`, {
          method: 'POST',
          signal: controller.signal,
          headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
        });
        if (!response.ok) return false;
        lastSuccessfulWrite.set(user.uid, clock());
        return true;
      } catch {
        return false;
      } finally {
        clearTimeout(timer);
      }
    })();

    pending.set(user.uid, request);
    try { return await request; }
    finally { if (pending.get(user.uid) === request) pending.delete(user.uid); }
  };
}

export const recordAuthenticatedActivity = createAccountActivityReporter(process.env.EXPO_PUBLIC_API_URL);

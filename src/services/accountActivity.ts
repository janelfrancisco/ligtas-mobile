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
  const lastSuccessfulActivity = new Map<string, number>();
  const pendingActivity = new Map<string, Promise<boolean>>();
  const pendingLogin = new Map<string, Promise<boolean>>();

  const send = async (route: 'activity' | 'login', user: AuthenticatedFirebaseUser): Promise<boolean> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8_000);
    try {
      const token = await user.getIdToken();
      if (!token) return false;
      const response = await fetcher(`${baseUrl}/users/${route}`, {
        method: 'POST',
        signal: controller.signal,
        headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
      });
      return response.ok;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  };

  const isConfiguredFor = (user: AuthenticatedFirebaseUser | null | undefined): user is AuthenticatedFirebaseUser =>
    Boolean(baseUrl && /^https?:\/\//i.test(baseUrl) && user?.uid);

  const recordActivity = async (user: AuthenticatedFirebaseUser | null | undefined): Promise<boolean> => {
    if (!isConfiguredFor(user)) return false;

    const loginInFlight = pendingLogin.get(user.uid);
    if (loginInFlight && await loginInFlight) return false;

    const lastSentAt = lastSuccessfulActivity.get(user.uid);
    if (lastSentAt !== undefined && clock() - lastSentAt < intervalMs) return false;
    const existing = pendingActivity.get(user.uid);
    if (existing) return existing;

    const request = send('activity', user).then(success => {
      if (success) lastSuccessfulActivity.set(user.uid, clock());
      return success;
    });
    pendingActivity.set(user.uid, request);
    try { return await request; }
    finally { if (pendingActivity.get(user.uid) === request) pendingActivity.delete(user.uid); }
  };

  const recordLogin = async (user: AuthenticatedFirebaseUser | null | undefined): Promise<boolean> => {
    if (!isConfiguredFor(user)) return false;
    const existing = pendingLogin.get(user.uid);
    if (existing) return existing;

    const request = send('login', user).then(success => {
      if (success) lastSuccessfulActivity.set(user.uid, clock());
      return success;
    });
    pendingLogin.set(user.uid, request);
    try { return await request; }
    finally { if (pendingLogin.get(user.uid) === request) pendingLogin.delete(user.uid); }
  };

  return { recordActivity, recordLogin };
}

const reporter = createAccountActivityReporter(process.env.EXPO_PUBLIC_API_URL);
export const recordAuthenticatedActivity = reporter.recordActivity;
export const recordAuthenticatedLogin = reporter.recordLogin;

type AuthenticatedUser = { uid: string; getIdToken: () => Promise<string> };
type AccountIdFetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
const accountIdPattern = /^ACC-\d{5,}$/;

export function isReadableAccountId(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const normalized = value.trim();
  if (!accountIdPattern.test(normalized)) return false;
  const sequence = Number(normalized.slice('ACC-'.length));
  return Number.isSafeInteger(sequence) && sequence > 0;
}

export function createAccountIdAssigner(apiUrl: string | undefined, fetcher: AccountIdFetch = fetch) {
  const baseUrl = String(apiUrl ?? '').trim().replace(/\/+$/, '');
  const pending = new Map<string, Promise<string | null>>();

  const ensure = (user: AuthenticatedUser | null | undefined): Promise<string | null> => {
    if (!baseUrl || !/^https?:\/\//i.test(baseUrl) || !user?.uid) return Promise.resolve(null);
    const existing = pending.get(user.uid);
    if (existing) return existing;

    const request = (async () => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8_000);
      try {
        const token = await user.getIdToken();
        if (!token) return null;
        const response = await fetcher(`${baseUrl}/users/account-id`, {
          method: 'POST', signal: controller.signal,
          headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
        });
        if (!response.ok) return null;
        const payload = await response.json() as { data?: { accountId?: unknown } };
        return isReadableAccountId(payload?.data?.accountId) ? payload.data.accountId.trim() : null;
      } catch { return null; }
      finally { clearTimeout(timer); }
    })();
    pending.set(user.uid, request);
    void request.finally(() => { if (pending.get(user.uid) === request) pending.delete(user.uid); });
    return request;
  };

  return ensure;
}

export const ensureAccountId = createAccountIdAssigner(process.env.EXPO_PUBLIC_API_URL);

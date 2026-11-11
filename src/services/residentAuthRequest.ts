export class ResidentAuthRequestError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

export async function residentAuthRequest<T>(path: 'register' | 'login' | 'recover/check', body: object): Promise<T> {
  const baseUrl = String(process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');
  if (!baseUrl || (!baseUrl.startsWith('https://') && !(__DEV__ && baseUrl.startsWith('http://')))) {
    throw new Error('Resident authentication is unavailable in this app configuration.');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  let response: Response;
  try {
    response = await fetch(`${baseUrl}/auth/resident/${path}`, {
      method: 'POST', signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ResidentAuthRequestError('Unable to connect. Check your connection and try again.', 0);
  } finally {
    clearTimeout(timer);
  }
  const payload = await response.json().catch(() => null) as { data?: T; error?: string } | null;
  if (!response.ok || !payload?.data) throw new ResidentAuthRequestError(payload?.error || 'Resident authentication is temporarily unavailable.', response.status);
  return payload.data;
}

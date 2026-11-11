export async function residentAuthRequest<T>(path: 'register' | 'login', body: object): Promise<T> {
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
    throw new Error('Unable to connect. Check your connection and try again.');
  } finally {
    clearTimeout(timer);
  }
  const payload = await response.json().catch(() => null) as { data?: T; error?: string } | null;
  if (!response.ok || !payload?.data) throw new Error(payload?.error || 'Resident authentication is temporarily unavailable.');
  return payload.data;
}

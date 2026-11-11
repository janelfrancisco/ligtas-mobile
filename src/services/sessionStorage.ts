import type { User } from './api';

type Store = Pick<typeof import('@react-native-async-storage/async-storage').default, 'getItem' | 'setItem' | 'removeItem'>;
type RememberedLogin = { uid: string; identifier: string; role: 'resident' | 'official' };

const preferenceKey = 'ligtas:remember-me:v1';
const loginKey = 'ligtas:remembered-login:v1';
const profileKey = (uid: string) => `ligtas:session-profile:v1:${uid}`;

export function createSessionStorage(storage: Store) {
  let pending: Promise<unknown> = Promise.resolve();
  function write<T>(action: () => Promise<T>) {
    const result = pending.then(action);
    pending = result.catch(() => undefined);
    return result;
  }
  async function readLogin(): Promise<RememberedLogin | null> {
    try {
      const raw = await storage.getItem(loginKey);
      if (!raw) return null;
      const login = JSON.parse(raw) as RememberedLogin;
      if (typeof login.uid === 'string' && typeof login.identifier === 'string'
        && (login.role === 'resident' || login.role === 'official')) return login;
    } catch { /* Corrupt storage can be ignored. */ }
    return null;
  }

  async function isRemembered(uid: string) {
    return await storage.getItem(preferenceKey) === 'true' && (await readLogin())?.uid === uid;
  }

  return {
    async readPreference() {
      await pending;
      const enabled = await storage.getItem(preferenceKey) === 'true';
      return { enabled, login: enabled ? await readLogin() : null };
    },
    setPreference: (enabled: boolean) => write(async () => {
      await storage.setItem(preferenceKey, String(enabled));
      if (!enabled) {
        const previous = await readLogin();
        await storage.removeItem(loginKey);
        if (previous) await storage.removeItem(profileKey(previous.uid));
      }
    }),
    remember: (login: RememberedLogin, user: User) => write(async () => {
      if (user.id !== login.uid) return;
      const previous = await readLogin();
      if (previous && previous.uid !== login.uid) await storage.removeItem(profileKey(previous.uid));
      await storage.setItem(preferenceKey, 'true');
      await storage.setItem(loginKey, JSON.stringify(login));
      await storage.setItem(profileKey(user.id), JSON.stringify(user));
    }),
    async readProfile(uid: string): Promise<User | null> {
      await pending;
      if (!await isRemembered(uid)) return null;
      try {
        const raw = await storage.getItem(profileKey(uid));
        const user = raw ? JSON.parse(raw) as User : null;
        return user?.id === uid ? user : null;
      } catch { return null; }
    },
    updateProfile: (user: User, legacyLogin?: Omit<RememberedLogin, 'uid'>) => write(async () => {
      if (await storage.getItem(preferenceKey) !== 'true') return;
      const existing = await readLogin();
      if (existing && existing.uid !== user.id) return;
      if (!existing) {
        if (!legacyLogin) return;
        await storage.setItem(loginKey, JSON.stringify({ uid: user.id, ...legacyLogin }));
      }
      await storage.setItem(profileKey(user.id), JSON.stringify(user));
    }),
    clearProfile: (uid: string) => write(() => storage.removeItem(profileKey(uid))),
  };
}

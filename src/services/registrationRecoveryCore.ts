import { runGuarded, serialExecutor, type OperationGuard } from './pendingOperations';

export type RegistrationDraft = {
  version: 1; email: string; name: string; phone: string; barangayId: string; startedAt: number; uid?: string;
};
export type RegistrationIdentity = { uid: string; email: string | null; createdAt: number };
type Storage = { getItem: (key: string) => Promise<string | null>; setItem: (key: string, value: string) => Promise<void>; removeItem: (key: string) => Promise<void> };
const key = (email: string) => `ligtas:registration:${encodeURIComponent(email.trim().toLowerCase())}`;
const week = 7 * 24 * 3600000;

export function createRegistrationRecovery(options: {
  storage: Storage; now?: () => number; timeoutMs?: number;
  ensureProfile: (identity: RegistrationIdentity, draft: RegistrationDraft, guard: OperationGuard) => Promise<void>;
}) {
  const now = options.now ?? Date.now;
  const serial = serialExecutor();
  const running = new Map<string, Promise<boolean>>();
  async function read(email: string): Promise<RegistrationDraft | null> {
    const value = await options.storage.getItem(key(email));
    if (!value) return null;
    try {
      const data = JSON.parse(value);
      if (data.version !== 1 || data.email !== email.trim().toLowerCase() || !data.name || !/^9\d{9}$/.test(data.phone)
        || typeof data.barangayId !== 'string' || !data.barangayId || !Number.isFinite(data.startedAt)
        || (data.uid !== undefined && typeof data.uid !== 'string')) return null;
      return { version: 1, email: data.email, name: String(data.name), phone: data.phone, barangayId: data.barangayId,
        startedAt: data.startedAt, ...(data.uid ? { uid: data.uid } : {}) };
    } catch { return null; }
  }
  return {
    prepare: (input: Pick<RegistrationDraft, 'email' | 'name' | 'phone' | 'barangayId'>) => serial(async () => {
      const previous = await read(input.email);
      if (previous && (previous.uid || now() - previous.startedAt < week)) return { draft: previous, resuming: true };
      // Explicit fields only: never persist a password, token, or caller-supplied role.
      const draft: RegistrationDraft = { version: 1, email: input.email.trim().toLowerCase(), name: input.name.trim(),
        phone: input.phone, barangayId: input.barangayId, startedAt: now() };
      await options.storage.setItem(key(draft.email), JSON.stringify(draft));
      return { draft, resuming: false };
    }),
    bind: (draft: RegistrationDraft, identity: RegistrationIdentity) => serial(async () => {
      if (identity.email?.toLowerCase() !== draft.email) throw new Error('This registration belongs to another account.');
      const current = await read(draft.email);
      // Recovery may already have completed through the sign-in listener.
      if (!current || current.startedAt !== draft.startedAt) return;
      if (current.uid && current.uid !== identity.uid) throw new Error('This registration belongs to another account.');
      await options.storage.setItem(key(draft.email), JSON.stringify({ ...current, uid: identity.uid }));
    }),
    resume(identity: RegistrationIdentity, isCurrent: () => boolean): Promise<boolean> {
      const previous = running.get(identity.uid);
      if (previous) return previous;
      const task = runGuarded(isCurrent, async (guard) => {
        const draft = identity.email ? await serial(() => read(identity.email!)) : null;
        guard.assertActive();
        if (!draft) return false;
        if (draft.uid ? draft.uid !== identity.uid : (!Number.isFinite(identity.createdAt)
          || identity.createdAt < draft.startedAt - 5000 || now() - draft.startedAt > week)) return false;
        await options.ensureProfile(identity, draft, guard);
        guard.assertActive();
        await serial(async () => {
          guard.assertActive();
          const current = await read(draft.email);
          if (current?.startedAt === draft.startedAt) await options.storage.removeItem(key(draft.email));
        });
        return true;
      }, options.timeoutMs ?? 20000).finally(() => { if (running.get(identity.uid) === task) running.delete(identity.uid); });
      running.set(identity.uid, task);
      return task;
    },
  };
}

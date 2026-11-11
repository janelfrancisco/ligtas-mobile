import assert from 'node:assert/strict';
import test from 'node:test';
import { createSessionStorage } from '../src/services/sessionStorage';
import type { User } from '../src/services/api';

const resident = (id: string): User => ({ id, name: id, email: '', role: 'RESIDENT', phone: '9123456789' });

test('Remember Me retains the last identifier and restores only the matching Firebase account profile', async () => {
  const data = new Map<string, string>();
  const storage = {
    getItem: async (key: string) => data.get(key) ?? null,
    setItem: async (key: string, value: string) => { data.set(key, value); },
    removeItem: async (key: string) => { data.delete(key); },
  };
  const initial = createSessionStorage(storage);
  const first = { uid: 'first', identifier: '09123456789', role: 'resident' } as const;
  await initial.remember(first, resident(first.uid));

  const restarted = createSessionStorage(storage);
  assert.deepEqual(await restarted.readPreference(), { enabled: true, login: first });
  assert.deepEqual(await restarted.readProfile(first.uid), resident(first.uid));
  assert.equal(await restarted.readProfile('other'), null);

  await restarted.clearProfile(first.uid);
  assert.equal(await restarted.readProfile(first.uid), null);
  assert.deepEqual((await restarted.readPreference()).login, first);

  const second = { uid: 'second', identifier: 'other@example.org', role: 'official' } as const;
  await restarted.remember(second, { ...resident(second.uid), role: 'LGU_ADMIN' });
  assert.equal(await restarted.readProfile(first.uid), null);
  assert.deepEqual((await restarted.readPreference()).login, second);

  await restarted.setPreference(false);
  assert.deepEqual(await restarted.readPreference(), { enabled: false, login: null });
  assert.equal(await restarted.readProfile(second.uid), null);
  assert.equal(data.size, 1);
});

test('Build 13 remembered sessions seed only their own profile after upgrade', async () => {
  const data = new Map<string, string>([['ligtas:remember-me:v1', 'true']]);
  const storage = {
    getItem: async (key: string) => data.get(key) ?? null,
    setItem: async (key: string, value: string) => { data.set(key, value); },
    removeItem: async (key: string) => { data.delete(key); },
  };
  const session = createSessionStorage(storage);
  const older = resident('legacy-firebase-uid');
  assert.equal(await session.readProfile(older.id), null);
  await session.updateProfile(older, { identifier: '09123456789', role: 'resident' });
  assert.deepEqual(await session.readProfile(older.id), older);
  await session.updateProfile(resident('other'), { identifier: 'other@example.test', role: 'resident' });
  assert.equal(await session.readProfile('other'), null);
  assert.equal((await session.readPreference()).login?.uid, older.id);
  await session.clearProfile(older.id);
  assert.equal(await session.readProfile(older.id), null);
});

import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Network from 'expo-network';
import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { auth } from '@/services/firebase';

export type AttendanceOutcome = { status: 'checked_in' | 'already_checked_in' | 'already_processed'; addedCount: number; duplicateCount: number; centerId: string };
export type OutboxJob = { id: string; ownerId: string; kind: 'report' | 'checkin'; payload: any; createdAt: string; error?: string; failed?: boolean; duplicateReviewOnly?: boolean; resolved?: 'already_checked_in' | 'already_processed' };
type Handler = (job: OutboxJob) => Promise<void | AttendanceOutcome>;
const handlers = new Map<string, Handler>();
const listeners = new Set<() => void>();
const attendanceListeners = new Set<() => void>();
export function watchUploadedAttendance(listener: () => void) { attendanceListeners.add(listener); return () => { attendanceListeners.delete(listener); }; }
const completed = new Map<string, AttendanceOutcome>();
let running: Promise<void> | null = null;
const prefix = (uid: string) => `ligtas:outbox:${uid}:`;
const key = (job: OutboxJob) => `${prefix(job.ownerId)}${job.id}`;
const emit = () => listeners.forEach((listener) => listener());
export function registerOutboxHandler(kind: OutboxJob['kind'], handler: Handler) { handlers.set(kind, handler); }
export function watchOutbox(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
export async function listOutbox(uid = auth.currentUser?.uid) {
  if (!uid) return [];
  const keys = (await AsyncStorage.getAllKeys()).filter((item) => item.startsWith(prefix(uid)));
  const entries = await AsyncStorage.multiGet(keys);
  return entries.flatMap(([, value]) => value ? [JSON.parse(value) as OutboxJob] : []).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
export async function saveOutboxJob(job: OutboxJob) {
  await AsyncStorage.setItem(key(job), JSON.stringify(job)); emit();
}
export async function enqueue(kind: OutboxJob['kind'], payload: any, waitForUpload = false) {
  const ownerId = auth.currentUser?.uid;
  if (!ownerId) throw new Error('Please log in before saving a record.');
  const id = Crypto.randomUUID();
  let photoUri = payload.input?.photoUri;
  if (photoUri && Platform.OS !== 'web' && !photoUri.startsWith('https://')) {
    const directory = `${FileSystem.documentDirectory}pending-photos/`;
    await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
    const extension = photoUri.split('?')[0].match(/\.[a-z0-9]+$/i)?.[0] ?? '.jpg';
    const saved = `${directory}${id}${extension}`;
    await FileSystem.copyAsync({ from: photoUri, to: saved });
    photoUri = saved;
  }
  const job: OutboxJob = { id, ownerId, kind, payload: { ...payload, ...(payload.input ? { input: { ...payload.input, photoUri: photoUri ?? null } } : {}) }, createdAt: new Date().toISOString() };
  await saveOutboxJob(job);
  if (!waitForUpload) { void flushOutbox().catch(() => undefined); return { queued: true as const, id }; }
  await flushOutbox();
  const outcome = completed.get(key(job)); completed.delete(key(job));
  if (auth.currentUser?.uid !== ownerId) throw new Error('Sign in to the account that saved this attendance.');
  const remaining = (await listOutbox(ownerId)).find(item => item.id === id);
  if (remaining?.failed) throw new Error(remaining.error || 'Unable to synchronize attendance. Your saved item can be retried.');
  return { queued: !outcome, id, outcome };
}
export async function discardOutbox(job: OutboxJob) {
  if (auth.currentUser?.uid !== job.ownerId) throw new Error('Please sign in to the account that saved this item.');
  if (running) throw new Error('Wait for the current upload to finish before removing an item.');
  await removeJob(job);
}
async function removeJob(job: OutboxJob) {
  await AsyncStorage.removeItem(key(job));
  const uri = job.payload.input?.photoUri;
  if (uri?.startsWith(`${FileSystem.documentDirectory}pending-photos/`)) await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
  emit();
}
export async function retryOutbox(job: OutboxJob) {
  if (auth.currentUser?.uid !== job.ownerId) return;
  await saveOutboxJob({ ...job, failed: false, error: undefined });
  await flushOutbox();
}
export async function flushOutbox() {
  if (running) return running;
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  running = (async () => {
    const network = await Network.getNetworkStateAsync();
    if (network.isConnected === false || network.isInternetReachable === false) return;
    for (const job of await listOutbox(uid)) {
      if (auth.currentUser?.uid !== uid) break;
      if (job.resolved) continue;
      // Older builds incorrectly stored confirmed duplicates as failed uploads.
      // Recheck these with the authoritative attendance transaction, never infer success from the old text.
      if (job.failed && !(job.kind === 'checkin' && /already checked in/i.test(job.error ?? ''))) continue;
      const handler = handlers.get(job.kind);
      if (!handler) continue;
      try {
        if (job.kind === 'checkin' && job.failed && /already checked in/i.test(job.error ?? '')) {
          // Preserve this intent through network failures and future manual retries.
          job.duplicateReviewOnly = true;
          await saveOutboxJob(job);
        }
        const result = await handler(job);
        if (auth.currentUser?.uid !== uid) break;
        if (result) {
          attendanceListeners.forEach(listener => listener());
          completed.set(key(job), result);
          if (completed.size > 100) completed.delete(completed.keys().next().value!);
        }
        if (result && result.status !== 'checked_in') {
          await saveOutboxJob({ ...job, failed: false, resolved: result.status,
            error: result.status === 'already_checked_in' ? 'These residents are already registered at an evacuation center. No additional people were counted.' : 'This attendance was already processed. No additional people were counted.' });
        } else await removeJob(job);
      } catch (error) {
        const code = (error as { code?: string }).code;
        const temporary = ['unavailable', 'deadline-exceeded', 'auth/network-request-failed', 'aborted', 'resource-exhausted'].includes(code ?? '') || (error as Error).name === 'AbortError' || /network|offline|timed out|fetch/i.test(String(error));
        await saveOutboxJob({ ...job, error: temporary ? 'Waiting for a connection. Your record is saved on this device.' : (error instanceof Error ? error.message : 'Unable to upload. Please review and retry.'), failed: !temporary });
        if (temporary) break;
      }
    }
  })().finally(() => { running = null; emit(); });
  return running;
}

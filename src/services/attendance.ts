import { doc, getDoc, getDocFromServer, runTransaction, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '@/services/firebase';
import { enqueue, registerOutboxHandler, type AttendanceOutcome, type OutboxJob } from '@/services/outbox';
import { readWithTimeout } from '@/services/readTimeout';
import { normalizeUserRole, parseHouseholdQr } from '@/services/validation';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { backendOperation } from '@/services/backendOperation';
import type { HouseholdRecord } from '@/services/households';

export type AttendanceInput = {
  householdId: string; householdName?: string; evacuationCenterId?: string; evacuationCenter: string;
  memberIds: string[]; memberNames?: string[]; manual?: boolean; contact?: string;
};
async function officialProfile() {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please log in first.');
  const data = (await readWithTimeout(getDoc(doc(db, 'users', uid)))).data();
  const role = normalizeUserRole(data?.role);
  if (!data || !['BARANGAY_OFFICIAL', 'LGU_ADMIN'].includes(role)) throw new Error('Only authorized officials can record attendance.');
  return { uid, role, barangayId: String(data.barangayId ?? ''), name: String(data.name ?? 'Official') };
}
export function queueAttendance(input: AttendanceInput) {
  if (!input.evacuationCenterId || !input.memberIds.length) throw new Error('Choose a center and at least one present member.');
  return enqueue('checkin', input, true);
}
async function saveAttendance(job: OutboxJob) {
  if (auth.currentUser?.uid !== job.ownerId) throw new Error('Sign in to the account that saved this attendance.');
  const input = job.payload as AttendanceInput;
  const result = await backendOperation<AttendanceOutcome>('evacuation-centers/' + encodeURIComponent(input.evacuationCenterId!) + '/attendance',
    { ...input, id: job.id, observedAt: job.createdAt, ...(job.duplicateReviewOnly ? { duplicateReviewOnly: true } : {}) });
  if (!result || !['checked_in', 'already_checked_in', 'already_processed'].includes(result.status)
    || !Number.isSafeInteger(result.addedCount) || result.addedCount < 0) throw new Error('The server did not confirm attendance. Your saved item can be retried.');
  return result;
}
export async function checkoutAttendance(id: string, centerId?: string, memberIds?: string[]) {
  if (centerId) {
    await backendOperation('evacuation-centers/' + encodeURIComponent(centerId) + '/attendance/' + encodeURIComponent(id) + '/checkout', memberIds ? { memberIds } : undefined);
    return;
  }
  if (memberIds) throw new Error('Refresh this attendance record to confirm its evacuation center.');
  const official = await officialProfile();
  const ref = doc(db, 'evacuationRecords', id);
  await runTransaction(db, async (transaction) => {
    const record = (await transaction.get(ref)).data();
    if (!record || record.status === 'checked_out') return;
    if (official.role !== 'LGU_ADMIN' && record.barangayId !== official.barangayId) throw new Error('This record belongs to another barangay.');
    const centerRef = doc(db, 'evacuationCenters', record.evacuationCenterId);
    const activeRef = doc(db, 'activeEvacuations', record.householdId);
    const center = (await transaction.get(centerRef)).data();
    const active = (await transaction.get(activeRef)).data();
    if (!center || !active || active.evacuationCenterId !== record.evacuationCenterId) throw new Error('This older attendance record needs an administrator to reconcile its occupancy.');
    const before: string[] = active.memberIds ?? [];
    const after = before.filter((member) => !record.memberIds.includes(member));
    const currentOccupancy = Number(center.occupied ?? center.currentOccupancy ?? center.occupancyCount ?? 0);
    const removed = before.length - after.length;
    if (record.status !== 'checked_in' || !Number.isSafeInteger(currentOccupancy) || currentOccupancy < removed
      || removed !== record.peopleCount || removed < 1 || new Set(before).size !== before.length) {
      throw new Error('Attendance totals need reconciliation by an administrator. No changes were made.');
    }
    const occupied = currentOccupancy - removed;
    transaction.update(ref, { status: 'checked_out', checkedOutAt: serverTimestamp(), checkedOutBy: official.uid, updatedAt: serverTimestamp() });
    transaction.update(activeRef, { memberIds: after, lastAttendanceId: id, updatedAt: serverTimestamp() });
    transaction.update(centerRef, { occupied, currentOccupancy: occupied, occupancyCount: occupied, lastAttendanceId: id, updatedAt: serverTimestamp() });
  }).catch(async (error: unknown) => {
    if ((error as { code?: string }).code === 'permission-denied' && auth.currentUser?.uid === official.uid) {
      const current = (await getDocFromServer(ref).catch(() => null))?.data();
      if (current?.status === 'checked_out' && (official.role === 'LGU_ADMIN' || current.barangayId === official.barangayId)) return;
    }
    throw error;
  });
}

export type HouseholdCheckoutPreview = {
  householdId: string;
  confirmation: string;
  members: { memberId: string; name: string; centerId: string; centerName: string }[];
};

function householdCheckoutPath(centerId: string, householdId: string) {
  return 'evacuation-centers/' + encodeURIComponent(centerId) + '/attendance/households/' + encodeURIComponent(householdId) + '/checkout';
}

export async function previewHouseholdCheckout(centerId: string, householdId: string) {
  const preview = await backendOperation<HouseholdCheckoutPreview>(householdCheckoutPath(centerId, householdId), undefined, 'GET');
  if (preview?.householdId !== householdId || typeof preview.confirmation !== 'string' || !preview.confirmation
    || !Array.isArray(preview.members) || preview.members.some(member => !member?.memberId || !member.name || !member.centerId || !member.centerName)) {
    throw new Error('The server could not confirm the household attendance. Please refresh and try again.');
  }
  return preview;
}

export async function checkoutHousehold(centerId: string, householdId: string, confirmation: string) {
  const result = await backendOperation<{ status: 'checked_out' | 'already_processed'; checkedOutCount: number }>(
    householdCheckoutPath(centerId, householdId), { confirmation },
  );
  if (!result || (result.status !== 'checked_out' && result.status !== 'already_processed')
    || !Number.isSafeInteger(result.checkedOutCount) || result.checkedOutCount < 0) {
    throw new Error('The server did not confirm the checkout. Please try again.');
  }
  return result;
}

export async function getAttendanceHousehold(value: string, centerId: string): Promise<HouseholdRecord | null> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Please log in first.');
  const reference = parseHouseholdQr(value), key = 'ligtas:attendance-household:' + uid + ':' + centerId + ':' + reference;
  try {
    const result = await backendOperation<any>('evacuation-centers/' + encodeURIComponent(centerId) + '/household', { reference });
    if (auth.currentUser?.uid !== uid) throw new Error('Please sign in again.');
    if (!result?.id || !Array.isArray(result.members)) throw new Error('The server did not confirm this household.');
    const household: HouseholdRecord = { ...result, street: '', contact: '', head: typeof result.head === 'string' ? result.head : '', barangay: result.barangayId ?? '' };
    await AsyncStorage.setItem(key, JSON.stringify(household)).catch(() => undefined);
    return household;
  } catch (error) {
    if (auth.currentUser?.uid !== uid) throw new Error('Please sign in again.');
    if ((error as { code?: string }).code !== 'unavailable' && (error as Error).name !== 'AbortError' && !/network|offline|fetch|timed out/i.test(String(error))) throw error;
    const cached = await AsyncStorage.getItem(key) ?? await AsyncStorage.getItem('ligtas:household:' + uid + ':' + reference);
    if (auth.currentUser?.uid !== uid) throw new Error('Please sign in again.');
    if (!cached) throw new Error('This household is not available offline. Use manual registration.');
    return JSON.parse(cached);
  }
}
registerOutboxHandler('checkin', saveAttendance);

export type CenterClearPreview = {
  centerId: string; centerName: string; householdCount: number; memberCount: number; confirmation: string;
};
export async function previewClearEvacuationCenter(centerId: string) {
  const preview = await backendOperation<CenterClearPreview>('evacuation-centers/' + encodeURIComponent(centerId) + '/attendance/clear', undefined, 'GET');
  if (preview?.centerId !== centerId || typeof preview.centerName !== 'string'
    || !Number.isSafeInteger(preview.householdCount) || preview.householdCount < 0
    || !Number.isSafeInteger(preview.memberCount) || preview.memberCount < 0
    || typeof preview.confirmation !== 'string' || !/^[0-9a-f]{64}$/.test(preview.confirmation)) {
    throw new Error('The server could not confirm center attendance. Please refresh and try again.');
  }
  return preview;
}
export async function clearEvacuationCenter(preview: CenterClearPreview) {
  const result = await backendOperation<{ status: string; checkedOutCount: number; householdCount: number }>(
    'evacuation-centers/' + encodeURIComponent(preview.centerId) + '/attendance/clear', { confirmation: preview.confirmation });
  if (!result || !['checked_out', 'already_processed'].includes(result.status)
    || !Number.isSafeInteger(result.checkedOutCount) || result.checkedOutCount < 0) {
    throw new Error('The server did not confirm the center checkout. Please retry.');
  }
  return result;
}

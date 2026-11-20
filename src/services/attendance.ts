import { evacuationCenterStatus } from '@/services/evacuationCenterMetrics';
import { doc, getDoc, getDocFromServer, runTransaction, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '@/services/firebase';
import { enqueue, registerOutboxHandler, type OutboxJob } from '@/services/outbox';
import { planAttendance } from '@/services/attendanceValidation';
import { readWithTimeout } from '@/services/readTimeout';
import { normalizeUserRole } from '@/services/validation';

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
  return enqueue('checkin', input);
}
async function saveAttendance(job: OutboxJob) {
  const official = await officialProfile();
  if (official.uid !== job.ownerId) throw new Error('Sign in to the account that saved this attendance.');
  const input = job.payload as AttendanceInput;
  const recordRef = doc(db, 'evacuationRecords', job.id);
  const centerRef = doc(db, 'evacuationCenters', input.evacuationCenterId!);
  const activeRef = doc(db, 'activeEvacuations', input.householdId);
  await runTransaction(db, async (transaction) => {
    const record = await transaction.get(recordRef);
    if (record.exists()) return;
    const center = (await transaction.get(centerRef)).data();
    const active = (await transaction.get(activeRef)).data();
    const household = input.manual ? null : (await transaction.get(doc(db, 'households', input.householdId))).data();
    if (!center) throw new Error('Evacuation center no longer exists.');
    if (!input.manual && !household) throw new Error('Household not found.');
    const barangayId = household?.barangayId ?? official.barangayId;
    if (!barangayId || (official.role !== 'LGU_ADMIN' && barangayId !== official.barangayId)) throw new Error('This household belongs to another barangay.');
    const existing: string[] = active?.memberIds ?? [];
    const occupied = Number(center.occupied ?? center.currentOccupancy ?? center.occupancyCount ?? 0);
    const capacity = Number(center.capacity ?? center.maxCapacity ?? 0);
    const plan = planAttendance({ selected: input.memberIds, existing, centerId: input.evacuationCenterId!,
      activeCenterId: active?.evacuationCenterId, occupied, capacity, closed: ['CLOSED', 'UNAVAILABLE'].includes(evacuationCenterStatus(center)),
      validMembers: household?.members?.map((member: any) => String(member.id)) });
    const memberIds = plan.added;
    const absentMemberIds = household ? household.members.map((member: any) => String(member.id)).filter((id: string) => !input.memberIds.includes(id) && !existing.includes(id)) : [];
    transaction.set(recordRef, { ...input, memberIds, absentMemberIds, barangayId,
      memberNames: memberIds.map((id) => input.memberNames?.[input.memberIds.indexOf(id)] ?? id),
      peopleCount: memberIds.length, status: 'checked_in', recordedBy: official.uid, recordedByName: official.name ?? 'Official',
      recordedAt: serverTimestamp(), observedAt: job.createdAt, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    transaction.set(activeRef, { householdId: input.householdId, evacuationCenterId: input.evacuationCenterId,
      memberIds: plan.active, barangayId, lastAttendanceId: job.id, updatedAt: serverTimestamp() });
    transaction.update(centerRef, { occupied: occupied + memberIds.length, currentOccupancy: occupied + memberIds.length,
      occupancyCount: occupied + memberIds.length, lastAttendanceId: job.id, updatedAt: serverTimestamp() });
  });
}
export async function checkoutAttendance(id: string) {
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
registerOutboxHandler('checkin', saveAttendance);

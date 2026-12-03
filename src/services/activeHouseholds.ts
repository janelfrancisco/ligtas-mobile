import type { EvacuationCheckin } from '@/contexts/EvacuationCheckinsContext';

export type ActiveHousehold = { id: string; displayId?: string; name: string; recordIds: string[];
  members: { id: string; name: string; recordId: string; centerId: string; recordedAt: number | null }[];
  roster?: EvacuationCheckin['householdRoster']; };

export function activeHouseholdsAtCenter(checkins: EvacuationCheckin[], centerId: string) {
  const households = new Map<string, ActiveHousehold>();
  for (const record of checkins) {
    if (record.evacuationCenterId !== centerId || record.status !== 'checked_in') continue;
    const id = record.householdId || record.id;
    const household = households.get(id) ?? { id, displayId: record.householdDisplayId, name: record.householdName?.trim() || record.householdDisplayId || id, recordIds: [], members: [], roster: record.householdRoster };
    if (!household.recordIds.includes(record.id)) household.recordIds.push(record.id);
    record.memberIds.forEach((memberId,index) => {
      if (!household.members.some(member => member.id === memberId)) household.members.push({id:memberId,name:record.memberNames?.[index] ?? memberId,recordId:record.id,centerId,recordedAt:record.recordedAt});
    });
    households.set(id, household);
  }
  return [...households.values()];
}

export function attendanceCheckoutHistory(checkins: EvacuationCheckin[]) {
  return checkins.flatMap(record => (record.originalMemberIds ?? record.memberIds).flatMap((id,index) => {
    const checkout = record.memberCheckouts?.[id];
    if (!checkout && record.status !== 'checked_out') return [];
    return [{recordId:record.id,memberId:id,name:(record.originalMemberNames ?? record.memberNames)?.[index] ?? id,
      household:record.householdName ?? record.householdId,center:record.evacuationCenter,
      checkedInAt:record.recordedAt,checkedOutAt:checkout?.checkedOutAt ?? record.checkedOutAt ?? null}];
  })).sort((a,b) => (b.checkedOutAt ?? 0) - (a.checkedOutAt ?? 0));
}

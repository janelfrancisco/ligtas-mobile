import type { MemberAttendance } from '@/services/householdAttendance';
import type { EvacuationCheckin } from '@/contexts/EvacuationCheckinsContext';

export type ActiveHousehold = { id: string; displayId?: string; name: string; recordIds: string[];
  members: { id: string; name: string; recordId: string; centerId: string; recordedAt: number | null }[];
  roster?: EvacuationCheckin['householdRoster']; };

export function activeHouseholdsAtCenter(checkins: EvacuationCheckin[], centerId: string) {
  const households = new Map<string, ActiveHousehold>();
  for (const record of checkins) {
    if (record.evacuationCenterId !== centerId) continue;
    const hasActiveRoster = record.householdRoster?.members.some(member => member.status === 'Checked In');
    if (record.status !== 'checked_in' && !hasActiveRoster) continue;
    const id = record.householdId || record.id;
    const household = households.get(id) ?? { id, displayId: record.householdDisplayId, name: record.householdName?.trim() || record.householdDisplayId || id, recordIds: [], members: [], roster: record.householdRoster };
    if (!household.recordIds.includes(record.id)) household.recordIds.push(record.id);
    if (record.status === 'checked_in') record.memberIds.forEach((memberId,index) => {
      if (record.memberCheckouts?.[memberId]) return;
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

export function householdAttendanceGroups(household: ActiveHousehold, centerId: string) {
  const current = new Map<string, MemberAttendance>();
  for (const member of household.members) {
    if (member.centerId !== centerId) continue;
    const row = household.roster?.members.find(item => item.id === member.id);
    if (row && (row.status !== 'Checked In' || row.centerId !== centerId)) continue;
    current.set(member.id, row ?? {
      id: member.id, name: member.name, relationship: 'Household member', status: 'Checked In',
      centerId, centerName: null, checkedInAt: member.recordedAt, checkedOutAt: null,
      history: [{ recordId: member.recordId, centerId, centerName: 'Center name not recorded', checkedInAt: member.recordedAt, checkedOutAt: null, active: true }],
    });
  }
  const other = new Map<string, MemberAttendance>();
  const inactive = new Map<string, MemberAttendance>();
  for (const member of household.roster?.members ?? []) {
    if (current.has(member.id)) continue;
    if (member.status === 'Checked In' && member.centerId && member.centerId !== centerId) other.set(member.id, member);
    else inactive.set(member.id, member);
  }
  return {
    current: [...current.values()], other: [...other.values()], inactive: [...inactive.values()],
    totalEvacuated: household.roster ? current.size + other.size : null,
    totalMembers: household.roster ? new Set([...household.roster.members.map(member => member.id), ...current.keys()]).size : null,
  };
}

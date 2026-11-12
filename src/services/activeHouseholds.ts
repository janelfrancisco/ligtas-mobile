import type { EvacuationCheckin } from '@/contexts/EvacuationCheckinsContext';

export type ActiveHousehold = { id: string; name: string; recordIds: string[] };

export function activeHouseholdsAtCenter(checkins: EvacuationCheckin[], centerId: string) {
  const households = new Map<string, ActiveHousehold>();
  for (const record of checkins) {
    if (record.evacuationCenterId !== centerId || record.status !== 'checked_in') continue;
    const id = record.householdId || record.id;
    const household = households.get(id) ?? { id, name: record.householdName?.trim() || record.householdDisplayId || id, recordIds: [] };
    if (!household.recordIds.includes(record.id)) household.recordIds.push(record.id);
    households.set(id, household);
  }
  return [...households.values()];
}

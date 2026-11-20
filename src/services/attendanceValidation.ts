export function planAttendance(input: {
  selected: string[]; existing: string[]; centerId: string; activeCenterId?: string;
  occupied: number; capacity: number; closed: boolean; validMembers?: string[];
}) {
  if (!Number.isSafeInteger(input.occupied) || input.occupied < 0 || !Number.isSafeInteger(input.capacity) || input.capacity < 0) {
    throw new Error('Center occupancy needs correction by an administrator.');
  }
  if (input.closed) throw new Error('This evacuation center is unavailable. Select an active center.');
  if (input.existing.length && input.activeCenterId !== input.centerId) throw new Error('This household is checked in at another center. Check out before transferring.');
  if (input.validMembers && input.selected.some((id) => !input.validMembers!.includes(id))) throw new Error('Household members changed. Look up the household again.');
  const added = [...new Set(input.selected)].filter((id) => !input.existing.includes(id));
  if (!added.length) throw new Error('These members are already checked in. No additional people were counted.');
  if (input.existing.length + added.length > 100) throw new Error('A household cannot exceed 100 members.');
  if (input.capacity > 0 && input.occupied + added.length > input.capacity) throw new Error('This center has insufficient capacity. Select another center.');
  return { added, active: [...input.existing, ...added], occupied: input.occupied + added.length };
}

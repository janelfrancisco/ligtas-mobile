import type { EmergencyContact } from '../../services/emergency';
export type HotlineCategory = 'response' | 'police' | 'medical' | 'coordination' | 'other';
export type HotlineGroup = { id: string; name: string; category: HotlineCategory; contacts: EmergencyContact[]; primaryContactId?: string };
export const hotlineCategories = {
  response: { label: 'Emergency Response', color: '#C62828', tint: '#FFF1F2', icon: 'flame-outline' },
  police: { label: 'Police Assistance', color: '#0755A4', tint: '#EFF6FF', icon: 'shield-checkmark-outline' },
  medical: { label: 'Medical Assistance', color: '#187349', tint: '#EDF9F1', icon: 'medical-outline' },
  coordination: { label: 'Disaster Coordination', color: '#AA570B', tint: '#FFF5E8', icon: 'people-outline' },
  other: { label: 'Other Services', color: '#526174', tint: '#F1F5F9', icon: 'business-outline' },
} as const;
const primaryAgencies: { id: string; name: string; category: HotlineCategory; matches: (name: string) => boolean }[] = [
  { id: 'balagtas-mdrrmo', name: 'Balagtas Rescue (MDRRMO)', category: 'response', matches: name => /\bbalagtas\b/.test(name) && /\b(mdrrmo|rescue)\b/.test(name) },
  { id: 'balagtas-bfp', name: 'BFP Balagtas', category: 'response', matches: name => /\bbalagtas\b/.test(name) && /\bbfp\b|bureau of fire|fire (station|protection)/.test(name) },
  { id: 'balagtas-pnp', name: 'PNP Balagtas', category: 'police', matches: name => /\bbalagtas\b/.test(name) && /\bpnp\b|\bpolice\b/.test(name) },
  { id: 'balagtas-health', name: 'Balagtas Municipal Health Office', category: 'medical', matches: name => /\bbalagtas\b/.test(name) && /municipal health|\bmho\b|\brhu\b|rural health/.test(name) },
];
const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function categoryFor(contact: EmergencyContact): HotlineCategory {
  const text = normalize(contact.name + ' ' + contact.type);
  if (/red cross|\bdswd\b|\bpagasa\b|social welfare|atmospheric geophysical/.test(text)) return 'other';
  if (/\b(pdrrmc|ndrrmc|pdrrmo|ndrrmo)\b|disaster coordination|(?:provincial|national) disaster/.test(text)) return 'coordination';
  if (/\bpnp\b|\bpolice\b/.test(text)) return 'police';
  if (/\bmedical\b|\bhealth\b|\bhospital\b|\bambulance\b|\bmho\b|\brhu\b/.test(text)) return 'medical';
  if (/\b(mdrrmo|bfp|rescue|fire|emergency)\b/.test(text)) return 'response';
  return 'other';
}
function agencyKey(contact: EmergencyContact) {
  // Remove number/channel suffixes only; retain agency and locality names.
  return normalize(contact.name).replace(/\s+(?:(?:hotline|number|contact|line)\s*\d*|globe|smart|landline|mobile|alternate|primary|secondary)(?:\s*\d+)?$/g, '').trim() || contact.id;
}
export function groupPreparednessHotlines(contacts: EmergencyContact[]) {
  const primary: HotlineGroup[] = primaryAgencies.map(({ id, name, category }) => ({ id, name, category, contacts: [] }));
  const other = new Map<string, HotlineGroup>();
  const sorted = [...contacts].sort((a, b) => (Number.isFinite(a.priority) ? a.priority : 99) - (Number.isFinite(b.priority) ? b.priority : 99));
  for (const contact of sorted) {
    const index = primaryAgencies.findIndex(agency => agency.matches(normalize(contact.name)));
    if (index >= 0) { primary[index].contacts.push(contact); continue; }
    const category = categoryFor(contact);
    const key = category + ':' + agencyKey(contact) + ':' + (contact.barangayId || '');
    const group: HotlineGroup = other.get(key) || { id: key, name: contact.name, category, contacts: [] };
    group.contacts.push(contact); other.set(key, group);
  }
  for (const group of [...primary, ...other.values()]) group.primaryContactId = group.contacts[0]?.id;
  return { primary, other: [...other.values()] };
}
export function searchHotlineGroups(groups: HotlineGroup[], query: string) {
  const needle = normalize(query).replace(/\s/g, '');
  if (!needle) return groups;
  return groups.flatMap(group => {
    const matches = (text: string) => normalize(text).replace(/\s/g, '').includes(needle);
    if (matches(group.name) || matches(hotlineCategories[group.category].label)) return [group];
    const contacts = group.contacts.filter(contact => matches(contact.name) || matches(contact.number) || matches(contact.type));
    return contacts.length ? [{ ...group, contacts }] : [];
  });
}
export const hotlineDialUrl = (number: string) => 'tel:' + number.replace(/[^+\d]/g, '');

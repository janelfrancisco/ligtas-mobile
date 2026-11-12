import AsyncStorage from '@react-native-async-storage/async-storage';
import { collection, doc, getDoc, onSnapshot, query, runTransaction, serverTimestamp, where } from 'firebase/firestore';
import { auth, db } from '@/services/firebase';
import { normalizePhone, parseHouseholdQr } from '@/services/validation';
import { readWithTimeout } from '@/services/readTimeout';
import { reportBarangayLabel } from '@/services/reportPresentation';

export type HouseholdMember = { id: string; name: string; relationship: string; userId?: string };
export type HouseholdRecord = {
  name: string; id: string; displayId?: string; street: string; barangay: string; barangayId?: string;
  contact: string; head: string; members: HouseholdMember[]; createdBy?: string; memberUids?: string[];
};
export type HouseholdRequest = {
  id: string; householdId: string; userId: string; name: string; relationship: string;
  status: 'Pending' | 'Approved' | 'Rejected'; requestType?: 'link_existing' | 'add_new';
  memberId?: string | null; selectedMemberName?: string | null; decisionReason?: string | null;
};
export type HouseholdPreview = {
  id: string; displayId?: string; name: string; head: string;
  members: { id: string; name: string; relationship: string; linked: boolean }[];
};
export type MembershipSelection = { requestType: 'link_existing'; memberId: string } | { requestType: 'add_new'; relationship: string };
function householdDisplayId(value: unknown) {
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim().toUpperCase();
  return /^HH-\d{5,}$/.test(normalized) ? normalized : undefined;
}
function currentUser() {
  if (!auth.currentUser) throw new Error('Please log in first.');
  return auth.currentUser;
}
function fromDoc(id: string, data: any): HouseholdRecord {
  return { id, displayId: householdDisplayId(data.displayId), name: String(data.name ?? data.householdName ?? 'Household'),
    street: String(data.street ?? data.address ?? ''), barangay: reportBarangayLabel(data.barangay || data.barangayId || ''),
    barangayId: data.barangayId, contact: String(data.contact ?? data.contactNumber ?? ''),
    head: String(data.head ?? data.householdHead ?? ''), createdBy: data.createdBy,
    memberUids: data.memberUids ?? [], members: Array.isArray(data.members) ? data.members : [] };
}
const cacheKey = (id: string) => `ligtas:household:${currentUser().uid}:${id}`;

async function resolveHouseholdId(value: string) {
  const reference = parseHouseholdQr(value);
  if (!reference.startsWith('HH-')) return reference;
  const user = currentUser();
  const baseUrl = String(process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(baseUrl)) throw new Error('Connect to the internet to look up this household reference. You can still scan its QR code.');
  let response: Response;
  try {
    const token = await user.getIdToken();
    response = await fetch(`${baseUrl}/households/resolve`, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ displayId: reference }),
    });
  } catch {
    throw new Error('Unable to connect to the household lookup service. Check your connection and try again.');
  }
  const payload = await response.json().catch(() => null) as { data?: { id?: unknown }; error?: unknown } | null;
  if (!response.ok) {
    const message = typeof payload?.error === 'string' ? payload.error : 'Unable to look up this household reference.';
    throw new Error(message);
  }
  const id = payload?.data?.id;
  if (typeof id !== 'string' || !/^H-[A-Z0-9-]{5,36}$/i.test(id)) throw new Error('The household lookup returned an invalid record reference.');
  return id.toUpperCase();
}

export async function getHousehold(value: string) {
  const reference = parseHouseholdQr(value);
  const key = cacheKey(reference);
  try {
    const id = await resolveHouseholdId(reference);
    const snapshot = await readWithTimeout(getDoc(doc(db, 'households', id)));
    if (!snapshot.exists()) return null;
    const household = fromDoc(id, snapshot.data());
    await AsyncStorage.setItem(key, JSON.stringify(household));
    if (id !== reference) await AsyncStorage.setItem(cacheKey(id), JSON.stringify(household));
    return household;
  } catch (error) {
    const offline = (error as { code?: string }).code === 'unavailable'
      || /timed out|unable to connect|connect to the internet/i.test(String(error));
    if (!offline) throw error;
    const cached = await AsyncStorage.getItem(key);
    if (!cached) throw new Error('This household is not available offline. Use manual registration.');
    const saved = JSON.parse(cached) as HouseholdRecord;
    return fromDoc(saved.id, saved);
  }
}
export function watchHousehold(id: string, onChange: (household: HouseholdRecord | null) => void, onError: (message: string) => void) {
  const key = cacheKey(id);
  let live = false;
  let active = true;
  let referenceRequested = false;
  void AsyncStorage.getItem(key).then((cached) => { if (active && !live && cached) onChange(fromDoc(id, JSON.parse(cached))); }).catch(() => undefined);
  const stop = onSnapshot(doc(db, 'households', id), (snapshot) => {
    live = true;
    const household = snapshot.exists() ? fromDoc(id, snapshot.data()) : null;
    onChange(household);
    if (household && !household.displayId && !referenceRequested) {
      referenceRequested = true;
      void requestHouseholdReference(id).catch(() => undefined);
    }
    if (household) void AsyncStorage.setItem(key, JSON.stringify(household)).catch(() => undefined);
  }, (error) => onError(error.code === 'permission-denied' ? 'You cannot access this household.' : 'Unable to refresh household. Showing saved information.'));
  return () => { active = false; stop(); };
}

export async function requestHouseholdReference(id: string) {
  const baseUrl = String(process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(baseUrl)) return null;
  const user = currentUser();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20_000);
  try {
    const token = await user.getIdToken();
    if (auth.currentUser?.uid !== user.uid) return null;
    const response = await fetch(`${baseUrl}/households/${encodeURIComponent(id)}/reference`, {
      method: 'POST', signal: controller.signal,
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
    });
    const payload = await response.json().catch(() => null);
    const displayId = householdDisplayId(payload?.data?.displayId);
    if (!response.ok || !displayId) throw new Error('Household reference assignment is temporarily unavailable.');
    return displayId;
  } finally { clearTimeout(timer); }
}
async function householdOperation<T>(path: string, body: object): Promise<T> {
  const user = currentUser();
  const baseUrl = String(process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');
  if (!baseUrl.startsWith('https://') && !(__DEV__ && baseUrl.startsWith('http://'))) {
    throw new Error('Household services are temporarily unavailable. Please try again.');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  try {
    const token = await user.getIdToken();
    if (auth.currentUser?.uid !== user.uid) throw new Error('Please sign in again.');
    const response = await fetch(baseUrl + '/households' + path, {
      method: 'POST', signal: controller.signal,
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(body),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.data) throw new Error(typeof payload?.error === 'string' ? payload.error : 'Unable to update household membership.');
    return payload.data as T;
  } catch (error) {
    if (controller.signal.aborted || error instanceof TypeError) throw new Error('Unable to connect. Check your connection and try again.');
    throw error;
  } finally { clearTimeout(timer); }
}

export async function createHousehold(input: Omit<HouseholdRecord, 'id'>) {
  const saved = await householdOperation<HouseholdRecord>('', input);
  return fromDoc(saved.id, saved);
}

export function previewHouseholdMembership(reference: string) {
  return householdOperation<HouseholdPreview>('/preview', { reference: parseHouseholdQr(reference) });
}

export async function updateHouseholdDetails(id: string, input: { name: string; street: string; contact: string }) {
  const user = currentUser();
  const householdId = parseHouseholdQr(id);
  const name = input.name.trim();
  const street = input.street.trim();
  if (!name || name.length > 120) throw new Error('Enter a household name up to 120 characters.');
  if (!street || street.length > 250) throw new Error('Enter a street address up to 250 characters.');
  const contact = normalizePhone(input.contact);
  const householdRef = doc(db, 'households', householdId);

  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(householdRef);
    if (!snapshot.exists()) throw new Error('This household is no longer available.');
    if (snapshot.data().createdBy !== user.uid) throw new Error('Only the household head can edit these details.');
    transaction.update(householdRef, { name, street, contact, updatedAt: serverTimestamp() });
  });
}

export async function saveHouseholdWithMembers(household: HouseholdRecord, input: {
  name: string; street: string; contact: string; members: HouseholdMember[];
}) {
  if (JSON.stringify(input.members) === JSON.stringify(household.members)) {
    return updateHouseholdDetails(household.id, input);
  }
  const user = currentUser();
  const baseUrl = String(process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(baseUrl)) throw new Error('Household editing is unavailable in this app configuration.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  try {
    const token = await user.getIdToken();
    const response = await fetch(`${baseUrl}/households/${encodeURIComponent(household.id)}/details`, {
      method: 'PATCH', signal: controller.signal,
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ ...input, expectedMembers: household.members,
        expectedDetails: { name: household.name, street: household.street, contact: household.contact } }),
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok || payload?.data?.saved !== true) {
      throw new Error(typeof payload?.error === 'string' ? payload.error : 'Household editing is temporarily unavailable. Please try again later.');
    }
  } catch (error) {
    if (controller.signal.aborted || error instanceof TypeError) throw new Error('Unable to connect. Check your connection and refresh the household before retrying.');
    throw error;
  } finally { clearTimeout(timer); }
}

export function requestHouseholdMembership(value: string, selection: MembershipSelection) {
  return householdOperation<{ id: string; status: 'Pending' }>('/join', { reference: parseHouseholdQr(value), ...selection });
}

export function watchHouseholdRequests(householdId: string | null, onChange: (requests: HouseholdRequest[]) => void, onError: () => void) {
  const field = householdId ? 'householdId' : 'userId';
  return onSnapshot(query(collection(db, 'householdRequests'), where(field, '==', householdId ?? currentUser().uid)),
    (snapshot) => onChange(snapshot.docs.map((item) => ({ ...item.data(), id: item.id } as HouseholdRequest))), onError);
}
export function decideHouseholdRequest(request: HouseholdRequest, approve: boolean) {
  return householdOperation<{ status: 'Approved' | 'Rejected' }>('/requests/' + encodeURIComponent(request.id) + '/decision', { approve });
}

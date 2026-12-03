import { doc, getDoc } from 'firebase/firestore';

import { auth, db } from '@/services/firebase';
import { normalizeUserRole } from '@/services/validation';

export type OfficialAlertPriority = 'Critical' | 'High' | 'Normal';
export type OfficialAlertCategory =
  | 'Flood Warning'
  | 'Evacuation Notice'
  | 'Road Advisory'
  | 'Weather Advisory'
  | 'General Announcement'
  | 'Operations';

export type OfficialAlertWriteInput = {
  category: OfficialAlertCategory;
  priority: OfficialAlertPriority;
  title: string;
  message: string;
  barangayIds: string[];
};

const barangayNames: Record<string, string> = {
  barangay_borol_1st: 'Borol 1st',
  barangay_borol_2nd: 'Borol 2nd',
  barangay_dalig: 'Dalig',
  barangay_longos: 'Longos',
  barangay_panginay: 'Panginay',
  barangay_pulong_gubat: 'Pulong Gubat',
  barangay_san_juan: 'San Juan',
  barangay_santol: 'Santol',
  barangay_wawa: 'Wawa',
};

async function requireOfficialProfile() {
  const user = auth.currentUser;
  if (!user) throw new Error('Please log in first.');

  const snapshot = await getDoc(doc(db, 'users', user.uid));
  const data = snapshot.exists() ? snapshot.data() : {};
  const role = normalizeUserRole(data.role);

  if (role !== 'LGU_ADMIN') {
    throw new Error('Only LGU/MDRRMO accounts can publish announcements.');
  }

  return {
    id: user.uid,
    name: String(data.name ?? data.displayName ?? user.displayName ?? user.email ?? 'Official'),
    role,
  };
}

function cleanText(value: string, fallback: string) {
  const next = value.trim();
  return next.length ? next : fallback;
}

function uniqueBarangayIds(ids: string[]) {
  return Array.from(new Set(ids.filter((id) => barangayNames[id])));
}

async function alertOperation(path: string, method: 'POST' | 'PATCH', body?: object) {
  const profile = await requireOfficialProfile();
  const user = auth.currentUser;
  if (!user || user.uid !== profile.id) throw new Error('Please sign in again.');
  const baseUrl = (process.env.EXPO_PUBLIC_API_URL || 'https://ligtas-backend-1gvt.onrender.com').trim().replace(/\/+$/, '');
  if (!baseUrl.startsWith('https://') && !(__DEV__ && baseUrl.startsWith('http://'))) {
    throw new Error('Alert services are temporarily unavailable. Please try again.');
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30_000);
  try {
    const token = await user.getIdToken();
    if (auth.currentUser?.uid !== user.uid) throw new Error('Please sign in again.');
    const response = await fetch(baseUrl + '/alerts' + path, {
      method, signal: controller.signal,
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const payload = await response.json().catch(() => null);
    if (auth.currentUser?.uid !== user.uid) throw new Error('Please sign in again.');
    if (!response.ok || typeof payload?.data?.id !== 'string' || !payload.data.id) {
      throw new Error(typeof payload?.error === 'string' ? payload.error : 'Unable to save this alert.');
    }
    return payload.data as { id: string };
  } catch (error) {
    if (controller.signal.aborted || error instanceof TypeError) throw new Error('Unable to connect. Check your connection and try again.');
    throw error;
  } finally { clearTimeout(timer); }
}

export async function createOfficialAlert(input: OfficialAlertWriteInput, publish: boolean) {
  const alert = await alertOperation('', 'POST', {
    category: input.category,
    priority: input.priority,
    title: cleanText(input.title, input.category),
    message: cleanText(input.message, 'Please follow official LGU/MDRRMO instructions.'),
    barangayIds: uniqueBarangayIds(input.barangayIds),
    publish,
  });
  return alert.id;
}

export async function publishOfficialAlert(id: string) {
  await alertOperation('/' + encodeURIComponent(id) + '/publish', 'PATCH');
}

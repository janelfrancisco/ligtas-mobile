import { addDoc, collection, doc, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore';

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

function defaultRecommendations(category: OfficialAlertCategory) {
  if (category === 'Evacuation Notice') {
    return [
      'Proceed to the assigned evacuation center when instructed.',
      'Bring IDs, medicines, water, food, and important documents.',
      'Assist children, senior citizens, PWDs, and pregnant household members.',
    ];
  }

  if (category === 'Road Advisory') {
    return [
      'Avoid roads marked limited or not passable.',
      'Use verified alternate routes and wait for LGU updates before travelling.',
      'Report updated road conditions with location and photo evidence when safe.',
    ];
  }

  if (category === 'Weather Advisory') {
    return [
      'Monitor official LGU/MDRRMO announcements.',
      'Prepare emergency supplies and keep mobile devices charged.',
      'Stay alert for flood warnings or evacuation notices.',
    ];
  }

  return [
    'Stay updated through LigTAS official alerts.',
    'Prepare household emergency supplies and documents.',
    'Follow barangay and LGU/MDRRMO instructions.',
  ];
}

export async function createOfficialAlert(input: OfficialAlertWriteInput, publish: boolean) {
  const profile = await requireOfficialProfile();
  const barangayIds = uniqueBarangayIds(input.barangayIds);
  const affectedAreas = barangayIds.length
    ? barangayIds.map((id) => barangayNames[id])
    : ['All barangays in Balagtas'];
  const title = cleanText(input.title, input.category);
  const message = cleanText(input.message, 'Please follow official LGU/MDRRMO instructions.');

  const alertRef = await addDoc(collection(db, 'alerts'), {
    alertType: input.category,
    category: input.category,
    priority: input.priority,
    severityLevel: input.priority,
    title,
    message,
    description: message,
    source: profile.role === 'LGU_ADMIN' ? 'LGU/MDRRMO' : 'Barangay Official',
    status: publish ? 'active' : 'draft',
    coverageArea: barangayIds.length ? 'barangay' : 'municipality',
    barangayId: barangayIds[0] ?? null,
    affectedAreas,
    locationScope: {
      type: barangayIds.length ? 'barangay' : 'municipality',
      barangayIds,
    },
    recommendations: defaultRecommendations(input.category),
    createdBy: profile.id,
    createdByName: profile.name,
    createdByRole: profile.role,
    publishedAt: publish ? serverTimestamp() : null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return alertRef.id;
}

export async function publishOfficialAlert(id: string) {
  await requireOfficialProfile();
  await updateDoc(doc(db, 'alerts', id), {
    status: 'active',
    publishedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

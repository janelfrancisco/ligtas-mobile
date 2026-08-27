import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

import { auth, db } from '@/services/firebase';

export type HouseholdMember = {
  id: string;
  name: string;
  relationship: string;
};

export type HouseholdRecord = {
  name: string;
  id: string;
  street: string;
  barangay: string;
  contact: string;
  head: string;
  members: HouseholdMember[];
};

function householdFromDoc(id: string, data: any): HouseholdRecord {
  return {
    id,
    name: String(data.name ?? data.householdName ?? 'Household'),
    street: String(data.street ?? data.address ?? ''),
    barangay: String(data.barangay ?? data.barangayName ?? data.barangayId ?? ''),
    contact: String(data.contact ?? data.contactNumber ?? ''),
    head: String(data.head ?? data.householdHead ?? ''),
    members: Array.isArray(data.members)
      ? data.members.map((member: any, index: number) => ({
        id: String(member.id ?? index),
        name: String(member.name ?? ''),
        relationship: String(member.relationship ?? ''),
      }))
      : [],
  };
}

export async function getHousehold(id: string) {
  const snapshot = await getDoc(doc(db, 'households', id));
  if (!snapshot.exists()) return null;
  return householdFromDoc(snapshot.id, snapshot.data());
}

export async function createHousehold(input: Omit<HouseholdRecord, 'id'>) {
  const user = auth.currentUser;
  const id = `H-${Math.floor(10000 + Math.random() * 89999)}`;
  await setDoc(doc(db, 'households', id), {
    ...input,
    householdId: id,
    createdBy: user?.uid ?? null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  if (user) {
    await updateDoc(doc(db, 'users', user.uid), {
      householdId: id,
      updatedAt: serverTimestamp(),
    }).catch(() => undefined);
  }

  return { ...input, id };
}


import { collection, onSnapshot, type Unsubscribe } from 'firebase/firestore';

import { db } from '@/services/firebase';

export type Barangay = {
  id: string;
  name: string;
};

export function watchBarangays(onChange: (barangays: Barangay[]) => void, onError?: () => void): Unsubscribe {
  return onSnapshot(
    collection(db, 'barangays'),
    (snapshot) => onChange(snapshot.docs
      .map((item) => {
        const data = item.data();
        return {
          id: item.id,
          name: String(data.name ?? data.displayName ?? data.barangayName ?? item.id),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name))),
    () => onError?.(),
  );
}


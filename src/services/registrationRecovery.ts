import AsyncStorage from '@react-native-async-storage/async-storage';
import type { User as FirebaseUser } from 'firebase/auth';
import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { auth, db } from '@/services/firebase';
import { createRegistrationRecovery } from '@/services/registrationRecoveryCore';

export const registrationRecovery = createRegistrationRecovery({
  storage: AsyncStorage,
  ensureProfile: async (identity, draft, guard) => {
    const ref = doc(db, 'users', identity.uid);
    await runTransaction(db, async (transaction) => {
      guard.assertActive();
      const existing = await transaction.get(ref);
      guard.assertActive();
      if (existing.exists()) return;
      const area = await transaction.get(doc(db, 'barangays', draft.barangayId));
      guard.assertActive();
      if (!area.exists()) throw new Error('Your selected barangay is unavailable. Please contact your administrator.');
      transaction.set(ref, { name: draft.name, displayName: draft.name, email: draft.email, phone: draft.phone,
        role: 'RESIDENT', barangayId: draft.barangayId, householdId: null,
        createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    }, { maxAttempts: 3 });
  },
});

export const registrationIdentity = (user: FirebaseUser) => ({
  uid: user.uid, email: user.email, createdAt: new Date(user.metadata.creationTime ?? '').getTime(),
});

export function recoverRegistration(user: FirebaseUser) {
  return registrationRecovery.resume(registrationIdentity(user), () => auth.currentUser === user);
}

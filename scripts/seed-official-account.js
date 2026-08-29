const { initializeApp } = require('firebase/app');
const {
  createUserWithEmailAndPassword,
  getAuth,
  signInWithEmailAndPassword,
  updateProfile,
} = require('firebase/auth');
const { doc, getFirestore, serverTimestamp, setDoc } = require('firebase/firestore');

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || 'AIzaSyC8WxjVYOLxs2qvSVsGDuKydjdXcvmFUNA',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || 'ligtas-d7a4c.firebaseapp.com',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'ligtas-d7a4c',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || 'ligtas-d7a4c.firebasestorage.app',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '778494737546',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '1:778494737546:web:7f818c3b97617a48d60173',
};

const SAMPLE_OFFICIAL = {
  email: 'official@ligtas.local',
  password: 'Official123!',
  name: 'Sample Barangay Official',
  phone: '+639171234567',
  barangayId: 'barangay_borol_1st',
  role: 'BARANGAY_OFFICIAL',
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

async function main() {
  let credential;

  try {
    credential = await createUserWithEmailAndPassword(auth, SAMPLE_OFFICIAL.email, SAMPLE_OFFICIAL.password);
    console.log('Created Firebase Auth user.');
  } catch (error) {
    if (error?.code !== 'auth/email-already-in-use') throw error;
    credential = await signInWithEmailAndPassword(auth, SAMPLE_OFFICIAL.email, SAMPLE_OFFICIAL.password);
    console.log('Sample official already exists; signed in to refresh Firestore profile.');
  }

  await updateProfile(credential.user, { displayName: SAMPLE_OFFICIAL.name });
  await setDoc(doc(db, 'users', credential.user.uid), {
    name: SAMPLE_OFFICIAL.name,
    displayName: SAMPLE_OFFICIAL.name,
    email: SAMPLE_OFFICIAL.email,
    phone: SAMPLE_OFFICIAL.phone,
    role: SAMPLE_OFFICIAL.role,
    barangayId: SAMPLE_OFFICIAL.barangayId,
    householdId: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }, { merge: true });

  console.log('Sample official account is ready:');
  console.log(`Email: ${SAMPLE_OFFICIAL.email}`);
  console.log(`Password: ${SAMPLE_OFFICIAL.password}`);
}

main().then(() => process.exit(0)).catch((error) => {
  console.error('Failed to seed official account:', error);
  process.exit(1);
});

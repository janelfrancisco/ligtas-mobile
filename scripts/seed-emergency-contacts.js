const { initializeApp } = require('firebase/app');
const { getAuth, signInWithEmailAndPassword } = require('firebase/auth');
const { doc, getFirestore, serverTimestamp, setDoc } = require('firebase/firestore');

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || 'AIzaSyC8WxjVYOLxs2qvSVsGDuKydjdXcvmFUNA',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || 'ligtas-d7a4c.firebaseapp.com',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || 'ligtas-d7a4c',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || 'ligtas-d7a4c.firebasestorage.app',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '778494737546',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '1:778494737546:web:7f818c3b97617a48d60173',
};

const OFFICIAL_EMAIL = process.env.LIGTAS_OFFICIAL_EMAIL || 'official@ligtas.local';
const OFFICIAL_PASSWORD = process.env.LIGTAS_OFFICIAL_PASSWORD || 'Official123!';

const contacts = [
  {
    id: 'national-emergency-911',
    name: 'National Emergency Hotline',
    number: '911',
    type: 'Emergency',
    priority: 1,
  },
  {
    id: 'bfp-fire-911',
    name: 'BFP Fire',
    number: '911',
    type: 'Fire',
    priority: 2,
  },
  {
    id: 'pnp-police-117',
    name: 'PNP Police',
    number: '117',
    type: 'Police',
    priority: 3,
  },
  {
    id: 'red-cross-143',
    name: 'Philippine Red Cross',
    number: '143',
    type: 'Red Cross',
    priority: 4,
  },
  {
    id: 'balagtas-mdrrmo',
    name: 'Balagtas MDRRMO',
    number: '',
    type: 'MDRRMO',
    priority: 5,
  },
];

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

async function main() {
  await signInWithEmailAndPassword(auth, OFFICIAL_EMAIL, OFFICIAL_PASSWORD);

  await Promise.all(contacts.map((contact) => setDoc(doc(db, 'emergencyContacts', contact.id), {
    ...contact,
    isActive: true,
    barangayId: null,
    source: 'sample_seed',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }, { merge: true })));

  console.log(`Seeded ${contacts.length} emergency contact records.`);
}

main().then(() => process.exit(0)).catch((error) => {
  console.error('Failed to seed emergency contacts:', error);
  process.exit(1);
});

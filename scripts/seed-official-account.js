const { execFileSync } = require('child_process');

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

const sampleAccounts = [
  {
    email: 'official@ligtas.local',
    password: 'Official123!',
    name: 'Sample Barangay Official',
    phone: '+639171234567',
    barangayId: 'barangay_borol_1st',
    role: 'BARANGAY_OFFICIAL',
  },
  {
    email: 'lgu@ligtas.local',
    password: 'LguAdmin123!',
    name: 'Sample LGU/MDRRMO Admin',
    phone: '+639171234568',
    barangayId: null,
    role: 'LGU_ADMIN',
  },
];

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

async function authUserFor(account) {
  try {
    const credential = await createUserWithEmailAndPassword(auth, account.email, account.password);
    console.log(`Created Firebase Auth user: ${account.email}`);
    return credential.user;
  } catch (error) {
    if (error?.code !== 'auth/email-already-in-use') throw error;
    const credential = await signInWithEmailAndPassword(auth, account.email, account.password);
    console.log(`Auth user already exists: ${account.email}`);
    return credential.user;
  }
}

async function writeProfileWithClient(user, account) {
  await setDoc(doc(db, 'users', user.uid), {
    name: account.name,
    displayName: account.name,
    email: account.email,
    phone: account.phone,
    role: account.role,
    barangayId: account.barangayId,
    householdId: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

function firestoreValue(value) {
  if (value === null || value === undefined) return { nullValue: null };
  if (Array.isArray(value)) return { arrayValue: { values: value.map(firestoreValue) } };
  if (value instanceof Date) return { timestampValue: value.toISOString() };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  return { stringValue: String(value) };
}

function cliAccessToken() {
  const command = process.platform === 'win32' ? 'cmd.exe' : 'npx';
  const args = process.platform === 'win32'
    ? ['/c', 'npx', 'firebase-tools', 'login:list', '--json']
    : ['firebase-tools', 'login:list', '--json'];
  const output = execFileSync(command, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const parsed = JSON.parse(output);
  return parsed.result?.[0]?.tokens?.access_token;
}

async function writeProfileWithFirebaseCli(user, account) {
  const token = cliAccessToken();
  if (!token) throw new Error('Firebase CLI access token was not found. Run firebase login first.');

  const now = new Date();
  const url = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents/users/${user.uid}`;
  const fields = {
    name: account.name,
    displayName: account.name,
    email: account.email,
    phone: account.phone,
    role: account.role,
    barangayId: account.barangayId,
    householdId: null,
    createdAt: now,
    updatedAt: now,
  };

  const response = await fetch(url, {
    method: 'PATCH',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fields: Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, firestoreValue(value)])),
    }),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Firestore REST write failed for ${account.email}: ${response.status} ${detail}`);
  }
}

async function writeProfile(user, account) {
  try {
    await writeProfileWithClient(user, account);
    return;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.log(`Client profile write blocked for ${account.email}; using Firebase CLI project access. (${message})`);
  }

  await writeProfileWithFirebaseCli(user, account);
}

async function main() {
  for (const account of sampleAccounts) {
    const user = await authUserFor(account);
    await updateProfile(user, { displayName: account.name });
    await writeProfile(user, account);
  }

  console.log('\nSample official accounts are ready:');
  for (const account of sampleAccounts) {
    console.log(`${account.role}: ${account.email} / ${account.password}`);
  }
}

main().then(() => process.exit(0)).catch((error) => {
  console.error('Failed to seed official account:', error);
  process.exit(1);
});

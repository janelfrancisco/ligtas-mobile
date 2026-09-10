/* global __dirname */
// Provision one explicit official account. Preview is the default; no sample passwords.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');

function parseOptions(args) {
  const options = { role: 'BARANGAY_OFFICIAL', apply: false };
  const fields = new Set(['project', 'email', 'name', 'role', 'barangay']);
  for (let i = 0; i < args.length; i++) {
    const key = args[i].replace(/^--/, '');
    if (args[i] === '--apply') { options.apply = true; continue; }
    if (args[i] === '--help') return { help: true };
    if (!args[i].startsWith('--') || !fields.has(key) || !args[i + 1] || args[i + 1].startsWith('--')) {
      throw new Error(`Unknown or incomplete option: ${args[i]}`);
    }
    options[key] = args[++i].trim();
  }
  if (!options.project || !/^[a-z][a-z0-9-]{4,29}$/.test(options.project)) throw new Error('Specify the intended Firebase --project ID.');
  if (!options.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(options.email)) throw new Error('Specify a reachable --email address.');
  if (!options.name) throw new Error('Specify the official display --name.');
  if (!['BARANGAY_OFFICIAL', 'LGU_ADMIN'].includes(options.role)) throw new Error('Role must be BARANGAY_OFFICIAL or LGU_ADMIN.');
  if (options.role === 'BARANGAY_OFFICIAL' && !options.barangay) throw new Error('Barangay officials require --barangay with an existing document ID.');
  if (options.barangay && options.barangay.includes('/')) throw new Error('Barangay must be a document ID, not a path.');
  return options;
}

async function provision(options, password) {
  if (!password || password.length < 12) throw new Error('Set LIGTAS_INITIAL_PASSWORD to a unique password of at least 12 characters. It is never printed.');
  const root = path.resolve(__dirname, '..');
  const configured = JSON.parse(fs.readFileSync(path.join(root, '.firebaserc'), 'utf8')).projects?.default;
  if (options.project !== configured) throw new Error('The project differs from this checkout’s Firebase project. Stopped without creating an account.');
  // Use an administrator's Application Default Credentials. Do not borrow client permissions or print CLI tokens.
  const load = createRequire(path.join(root, 'functions/package.json'));
  const { initializeApp, applicationDefault } = load('firebase-admin/app');
  const { getAuth } = load('firebase-admin/auth');
  const { getFirestore, FieldValue } = load('firebase-admin/firestore');
  const app = initializeApp({ credential: applicationDefault(), projectId: options.project }, 'official-provisioning');
  const auth = getAuth(app);
  const db = getFirestore(app);
  if (options.barangay && !(await db.doc(`barangays/${options.barangay}`).get()).exists) throw new Error('The assigned barangay does not exist.');
  try {
    await auth.getUserByEmail(options.email);
    throw new Error('That account already exists. No password, role, or profile was changed.');
  } catch (error) { if (error.code !== 'auth/user-not-found') throw error; }
  const user = await auth.createUser({ email: options.email, displayName: options.name, password, emailVerified: false });
  try {
    await db.doc(`users/${user.uid}`).create({ name: options.name, displayName: options.name,
      email: options.email, role: options.role, barangayId: options.barangay ?? null,
      householdId: null, disabled: false, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
  } catch {
    try { await auth.deleteUser(user.uid); }
    catch { throw new Error(`Profile creation failed. New Auth account ${user.uid} needs administrator reconciliation.`); }
    throw new Error('Profile creation failed; the newly created Auth account was rolled back.');
  }
  console.log(`Created ${options.role} account ${user.uid} in ${options.project}. No email was sent.`);
}

async function main() {
  if (process.argv.length === 2 || process.argv.includes('--help')) {
    console.log('Preview: npm run seed:official-account -- --project PROJECT --email EMAIL --name "Full name" --role BARANGAY_OFFICIAL --barangay BARANGAY_ID');
    console.log('Create: add --apply, configure administrator Application Default Credentials, and set LIGTAS_INITIAL_PASSWORD. Existing accounts are never overwritten.');
    return;
  }
  const options = parseOptions(process.argv.slice(2));
  console.log(JSON.stringify({ mode: options.apply ? 'create' : 'preview', project: options.project,
    email: options.email, name: options.name, role: options.role, barangayId: options.barangay ?? null }, null, 2));
  if (!options.apply) { console.log('Preview only. No account or database changes.'); return; }
  await provision(options, process.env.LIGTAS_INITIAL_PASSWORD);
}
module.exports = { parseOptions };
if (require.main === module) main().catch((error) => { console.error(error.message); process.exitCode = 1; });

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test, before, after } = require('node:test');
const { initializeTestEnvironment, assertFails, assertSucceeds } = require('@firebase/rules-unit-testing');
const { doc, getDoc, setDoc } = require('firebase/firestore');
assert.match(process.env.FIRESTORE_EMULATOR_HOST || '', /^(127\.0\.0\.1|localhost):\d+$/);
let env;
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-ligtas-attendance-access', firestore: { rules: fs.readFileSync(path.join(__dirname, '../firestore.rules'), 'utf8') } });
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore();
    await Promise.all(Object.entries({
      'users/operator': { role: 'BARANGAY_OFFICIAL', barangayId: 'borol_1st' },
      'users/resident': { role: 'RESIDENT', barangayId: 'borol_2nd' },
      'users/admin': { role: 'LGU_ADMIN' },
      'users/disabled': { role: 'BARANGAY_OFFICIAL', barangayId: 'borol_1st', disabled: true },
      'households/H-ABCDE': { barangayId: 'borol_2nd', memberUids: ['resident'], createdBy: 'resident', members: [{ id: 'a', name: 'Maria' }] },
      'evacuationSubmissions/job': { ownerId: 'operator', fingerprint: 'server-only' },
      'systemSettings/emergencyMode': { active: true, revision: 2 },
    }).map(([name, value]) => setDoc(doc(db, name), value)));
  });
});
after(async () => env?.cleanup());
test('attendance receipts cannot be read, forged or overwritten by any client role', async () => {
  for (const uid of ['operator', 'resident', 'admin', 'disabled']) {
    const db = env.authenticatedContext(uid).firestore();
    await assertFails(getDoc(doc(db, 'evacuationSubmissions/job')));
    await assertFails(setDoc(doc(db, 'evacuationSubmissions/job'), { ownerId: uid, result: { status: 'already_checked_in' } }));
  }
});
test('cross-barangay scan does not broaden direct access to private household records', async () => {
  await assertFails(getDoc(doc(env.authenticatedContext('operator').firestore(), 'households/H-ABCDE')));
  await assertSucceeds(getDoc(doc(env.authenticatedContext('resident').firestore(), 'households/H-ABCDE')));
  await assertFails(getDoc(doc(env.authenticatedContext('disabled').firestore(), 'households/H-ABCDE')));
});
test('enabled residents and BOs can read authoritative Emergency Mode; disabled and anonymous clients cannot', async () => {
  for (const uid of ['operator', 'resident']) await assertSucceeds(getDoc(doc(env.authenticatedContext(uid).firestore(), 'systemSettings/emergencyMode')));
  await assertFails(getDoc(doc(env.authenticatedContext('disabled').firestore(), 'systemSettings/emergencyMode')));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'systemSettings/emergencyMode')));
});

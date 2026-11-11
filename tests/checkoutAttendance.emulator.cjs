const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { test, before, beforeEach, after } = require('node:test');
const ts = require('typescript');
const firestore = require('firebase/firestore');
const { initializeTestEnvironment } = require('@firebase/rules-unit-testing');

if (!process.env.FIRESTORE_EMULATOR_HOST) {
  test('attendance checkout integration', { skip: 'Requires Firestore emulator' }, () => {});
} else {
  let env;
  before(async () => {
    env = await initializeTestEnvironment({ projectId: 'demo-ligtas-tests', firestore: {
      rules: fs.readFileSync(path.join(__dirname, '../firestore.rules'), 'utf8'),
    } });
  });
  after(async () => env?.cleanup());
  beforeEach(async () => {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async context => {
      const db = context.firestore();
      const documents = {
        'users/official': { role: 'BARANGAY_OFFICIAL', barangayId: 'borol_1st' },
        'users/outsider': { role: 'BARANGAY_OFFICIAL', barangayId: 'wawa' },
        'evacuationCenters/center': { occupied: 3, currentOccupancy: 3, occupancyCount: 3, capacity: 10 },
        'activeEvacuations/H-TEST1': { householdId: 'H-TEST1', evacuationCenterId: 'center', barangayId: 'borol_1st', memberIds: ['a', 'b'], lastAttendanceId: 'two' },
        'evacuationRecords/one': { householdId: 'H-TEST1', evacuationCenterId: 'center', barangayId: 'borol_1st', memberIds: ['a'], peopleCount: 1, status: 'checked_in', householdName: 'Dela Cruz' },
        'evacuationRecords/two': { householdId: 'H-TEST1', evacuationCenterId: 'center', barangayId: 'borol_1st', memberIds: ['b'], peopleCount: 1, status: 'checked_in', householdName: 'Dela Cruz' },
      };
      for (const [name, value] of Object.entries(documents)) await firestore.setDoc(firestore.doc(db, name), value);
    });
  });

  function service(uid) {
    const db = env.authenticatedContext(uid).firestore();
    const exports = {};
    const code = ts.transpileModule(fs.readFileSync(path.join(__dirname, '../src/services/attendance.ts'), 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const evaluate = vm.runInThisContext(`(function(exports, require) { ${code}\n})`);
    evaluate(exports, (name) => {
      if (name === 'firebase/firestore') return firestore;
      if (name === '@/services/firebase') return { db, auth: { currentUser: { uid } } };
      if (name === '@/services/validation') return { normalizeUserRole: value => value };
      if (name === '@/services/readTimeout') return { readWithTimeout: value => value };
      if (name === '@/services/outbox') return { registerOutboxHandler() {} };
      return {};
    });
    return { ...exports, db };
  }

  test('concurrent checkout retries decrement occupancy once and retain the check-in history', async () => {
    const { checkoutAttendance, db } = service('official');
    await Promise.all([checkoutAttendance('one'), checkoutAttendance('one')]);
    assert.equal((await firestore.getDoc(firestore.doc(db, 'evacuationCenters/center'))).get('occupied'), 2);
    const record = await firestore.getDoc(firestore.doc(db, 'evacuationRecords/one'));
    assert.equal(record.get('status'), 'checked_out');
    assert.equal(record.get('householdName'), 'Dela Cruz');
    assert.equal(record.get('checkedOutBy'), 'official');
    assert.deepEqual(record.get('memberIds'), ['a']);
    await checkoutAttendance('two');
    const center = await firestore.getDoc(firestore.doc(db, 'evacuationCenters/center'));
    assert.deepEqual([center.get('occupied'), center.get('currentOccupancy'), center.get('occupancyCount')], [1, 1, 1]);
    assert.deepEqual((await firestore.getDoc(firestore.doc(db, 'activeEvacuations/H-TEST1'))).get('memberIds'), []);
  });

  test('an official cannot check out another barangay household', async () => {
    const { checkoutAttendance } = service('outsider');
    await assert.rejects(checkoutAttendance('one'), error => error.code === 'permission-denied');
    const { db } = service('official');
    assert.equal((await firestore.getDoc(firestore.doc(db, 'evacuationRecords/one'))).get('status'), 'checked_in');
    assert.equal((await firestore.getDoc(firestore.doc(db, 'evacuationCenters/center'))).get('occupied'), 3);
  });

  test('inconsistent occupancy and a different active center cannot be changed by checkout', async () => {
    const { checkoutAttendance, db } = service('official');
    await env.withSecurityRulesDisabled(async context => firestore.updateDoc(firestore.doc(context.firestore(), 'evacuationCenters/center'), { occupied: 0 }));
    await assert.rejects(checkoutAttendance('one'), /reconciliation/);
    await env.withSecurityRulesDisabled(async context => firestore.updateDoc(firestore.doc(context.firestore(), 'activeEvacuations/H-TEST1'), { evacuationCenterId: 'other-center' }));
    await assert.rejects(checkoutAttendance('one'), /reconcile/);
    assert.equal((await firestore.getDoc(firestore.doc(db, 'evacuationRecords/one'))).get('status'), 'checked_in');
  });
}

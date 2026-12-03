import { readFileSync } from 'node:fs';
import { before, after, beforeEach, test } from 'node:test';
import { strict as assert } from 'node:assert';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, collection, collectionGroup, query, where, or, getDoc, getDocs, onSnapshot, setDoc, updateDoc, deleteDoc, writeBatch, serverTimestamp } from 'firebase/firestore';

test('version-3 attendance and per-member center indices are server-owned while legacy checkout remains separately tested', async () => {
  await env.withSecurityRulesDisabled(async context=>{
    const store=context.firestore();
    await setDoc(doc(store,'evacuationRecords/v3'),{householdId:'H-12345',evacuationCenterId:'center',barangayId:'borol_1st',memberIds:['head'],memberNames:['Head'],peopleCount:1,status:'checked_in',recordedBy:'official',attendanceVersion:3});
    await setDoc(doc(store,'activeEvacuations/H-12345'),{householdId:'H-12345',evacuationCenterId:'center',barangayId:'borol_1st',memberIds:['head'],lastAttendanceId:'v3',attendanceVersion:3,centerIds:['center'],memberStays:{head:{centerId:'center',recordId:'v3'}}});
    await updateDoc(doc(store,'evacuationCenters/center'),{occupied:1,currentOccupancy:1,occupancyCount:1,lastAttendanceId:'v3'});
  });
  const store=db('official'),batch=writeBatch(store);
  batch.update(doc(store,'evacuationRecords/v3'),{status:'checked_out',checkedOutBy:'official',checkedOutAt:serverTimestamp(),updatedAt:serverTimestamp()});
  batch.update(doc(store,'activeEvacuations/H-12345'),{memberIds:[],lastAttendanceId:'v3'});
  batch.update(doc(store,'evacuationCenters/center'),{occupied:0,currentOccupancy:0,occupancyCount:0,lastAttendanceId:'v3'});
  await assertFails(batch.commit());
  await assertFails(updateDoc(doc(store,'activeEvacuations/H-12345'),{memberStays:{},centerIds:[],attendanceVersion:2}));
});

let env;
const db = (uid) => env.authenticatedContext(uid, { email: `${uid}@example.org` }).firestore();
const profile = (role = 'RESIDENT', area = 'borol_1st') => ({ name: 'Test', email: 'test@example.org', role, barangayId: area, householdId: null });
const report = (uid, area = 'borol_1st') => ({ reporterId: uid, barangayId: area, location: 'Example street', description: 'Observed flooding', status: 'Pending', verification: 'Pending', submittedByOfficial: false, priority: 'High' });
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-ligtas-tests', firestore: { rules: readFileSync(process.env.LIGTAS_TEST_RULES_PATH || new URL('../firestore.rules', import.meta.url), 'utf8') } });
});
after(async () => { await env?.cleanup(); });
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const store = context.firestore();
    const values = {
      'barangays/borol_1st': { name: 'Borol 1st' }, 'barangays/wawa': { name: 'Wawa' },
      'users/resident': profile(), 'users/other': profile(), 'users/head': { ...profile(), householdId: 'H-12345' },
      'users/official': profile('BARANGAY_OFFICIAL'), 'users/outsider': profile('BARANGAY_OFFICIAL', 'wawa'),
      'users/admin': profile('LGU_ADMIN'),
      'systemSettings/emergencyMode': { active: false, revision: 1, changedAt: new Date('2026-11-01T00:00:00Z') },
      'households/H-12345': { name: 'Household', createdBy: 'head', memberUids: ['head'], barangayId: 'borol_1st', members: [{ id: 'head', name: 'Head' }] },
      'evacuationCenters/center': { name: 'Center', occupied: 0, currentOccupancy: 0, occupancyCount: 0, capacity: 10 },
      'reports/pending': report('resident'),
      'reports/verified': { ...report('other'), status: 'Verified', verification: 'Verified' },
      'roadConditions/private-copy': { ...report('resident'), reporterName: 'Test Resident', photoUrl: 'https://example.org/test.jpg', latitude: 14.81, longitude: 120.91, source: 'resident_report' },
      'roadConditions/verified-copy': { ...report('resident'), verification: 'Verified', source: 'official_report' },
      'roadConditions/sample': { name: 'Test Road', status: 'PASSABLE', source: 'sample_seed' },
      'alerts/draft': { status: 'Draft', title: 'Draft' }, 'alerts/public': { status: 'Published', title: 'Advisory' },
    };
    for (const [path, data] of Object.entries(values)) await setDoc(doc(store, path), data);
  });
});

test('pending road copies are private, while the verified map query is public', async () => {
  for (const store of [env.unauthenticatedContext().firestore(), db('other'), db('outsider')]) {
    await assertFails(getDoc(doc(store, 'roadConditions/private-copy')));
    await assertFails(getDocs(collection(store, 'roadConditions')));
    await assertFails(getDocs(collectionGroup(store, 'roadConditions')));
    await assertSucceeds(getDocs(query(collection(store, 'roadConditions'), where('verification', '==', 'Verified'))));
    await assertSucceeds(getDoc(doc(store, 'roadConditions/verified-copy')));
  }
  for (const uid of ['resident', 'official', 'admin']) {
    await assertSucceeds(getDoc(doc(db(uid), 'roadConditions/private-copy')));
  }
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(), 'roadConditions/sample')));
  await assertSucceeds(getDocs(collection(env.unauthenticatedContext().firestore(), 'evacuationCenters')));
});

function roadPair(store, id, uid = 'resident') {
  const source = { ...report(uid), type: 'road', roadConditionId: id, roadStatus: 'LIMITED', photoUrl: null };
  const mirror = { ...source, status: 'LIMITED', reportStatus: 'Pending', source: 'resident_report' };
  const batch = writeBatch(store);
  batch.set(doc(store, `reports/${id}`), source);
  batch.set(doc(store, `roadConditions/${id}`), mirror);
  return { batch, source, mirror };
}

test('resolution requires an authorized, paired transition and preserves verification timestamps', async () => {
  const createdAt=new Date('2026-10-01T00:00:00Z'),verifiedAt=new Date('2026-10-01T01:00:00Z');
  await env.withSecurityRulesDisabled(async context=>{
    const store=context.firestore();
    const source={...report('resident'),type:'road',roadConditionId:'resolve-pair',roadStatus:'LIMITED',status:'Verified',verification:'Verified',createdAt,verifiedAt,reviewedAt:verifiedAt};
    await setDoc(doc(store,'reports/resolve-pair'),source);
    await setDoc(doc(store,'roadConditions/resolve-pair'),{...source,status:'LIMITED',reportStatus:'Verified',source:'resident_report'});
  });
  const official=db('official');
  const resolve=(store,extra={})=>{
    const batch=writeBatch(store);
    const values={verification:'Resolved',resolvedBy:'admin',resolvedByName:'LGU Admin',resolvedAt:serverTimestamp(),updatedAt:serverTimestamp(),...extra};
    batch.update(doc(store,'reports/resolve-pair'),{...values,status:'Resolved'});
    batch.update(doc(store,'roadConditions/resolve-pair'),{...values,reportStatus:'Resolved'});
    return batch.commit();
  };
  await assertFails(resolve(db('resident')));
  await assertFails(resolve(db('outsider'),{reviewedBy:'outsider'}));
  await assertFails(resolve(official));
  await assertFails(resolve(db('admin'),{resolvedAt:createdAt}));
  await assertFails(resolve(db('admin'),{verifiedAt:serverTimestamp()}));
  await assertSucceeds(resolve(db('admin')));
  const saved=(await getDoc(doc(official,'reports/resolve-pair'))).data();
  assert.equal(saved.verifiedAt.toMillis(),verifiedAt.getTime());
  assert.ok(saved.resolvedAt.toMillis()>verifiedAt.getTime());
  const pending=writeBatch(official);
  pending.update(doc(official,'reports/resolve-pair'),{status:'Pending',verification:'Pending',reviewedBy:'official',resolvedAt:null});
  pending.update(doc(official,'roadConditions/resolve-pair'),{reportStatus:'Pending',verification:'Pending',reviewedBy:'official',resolvedAt:null});
  await assertFails(pending.commit());
  await assertFails(resolve(official));
});

test('road submission and review keep the report and its mirror consistent', async () => {
  const resident = db('resident');
  const { batch, source, mirror } = roadPair(resident, 'paired');
  await assertFails(batch.commit());
  await env.withSecurityRulesDisabled(async context => {
    const store = context.firestore();
    await setDoc(doc(store, 'reports/paired'), source);
    await setDoc(doc(store, 'roadConditions/paired'), mirror);
  });
  await assertFails(setDoc(doc(resident, 'reports/orphan'), { ...source, roadConditionId: 'orphan' }));
  await assertFails(setDoc(doc(resident, 'roadConditions/orphan'), { ...mirror, roadConditionId: 'orphan' }));
  const official = db('official');
  const adminStore = db('admin');
  const forbiddenAdminReview = writeBatch(adminStore);
  forbiddenAdminReview.update(doc(adminStore, 'reports/paired'), { verification: 'Verified', status: 'Verified', reviewedBy: 'admin' });
  forbiddenAdminReview.update(doc(adminStore, 'roadConditions/paired'), { verification: 'Verified', reportStatus: 'Verified', reviewedBy: 'admin' });
  await assertFails(forbiddenAdminReview.commit());
  const review = (status) => {
    const next = writeBatch(official);
    next.update(doc(official, 'reports/paired'), { verification: status, status, reviewedBy: 'official' });
    next.update(doc(official, 'roadConditions/paired'), { verification: status, reportStatus: status, reviewedBy: 'official' });
    return next.commit();
  };
  await assertFails(updateDoc(doc(official, 'roadConditions/paired'), { verification: 'Verified', reportStatus: 'Verified', reviewedBy: 'official' }));
  await assertFails(updateDoc(doc(official, 'reports/paired'), { verification: 'Verified', status: 'Verified', reviewedBy: 'official' }));
  await assertSucceeds(review('Verified'));
  await assertSucceeds(getDoc(doc(db('other'), 'roadConditions/paired')));
  await assertSucceeds(review('Rejected'));
  await assertFails(getDoc(doc(db('other'), 'roadConditions/paired')));
  assert.equal((await getDoc(doc(resident, 'roadConditions/paired'))).data().verification, 'Rejected');
});

test('residents cannot escalate roles or set arbitrary household membership', async () => {
  await assertFails(updateDoc(doc(db('resident'), 'users/resident'), { role: 'LGU_ADMIN' }));
  await assertFails(updateDoc(doc(db('resident'), 'users/resident'), { householdId: 'H-12345' }));
  await assertSucceeds(updateDoc(doc(db('resident'), 'users/resident'), { name: 'Updated', notificationPreferences: { 'Flood Alerts': false } }));
  await assertFails(setDoc(doc(db('resident'), 'users/new-official'), profile('BARANGAY_OFFICIAL')));
  // Account creation must use the Super Admin-authorized backend, not direct LGU writes.
  await assertFails(setDoc(doc(db('admin'), 'users/new-official'), profile('BARANGAY_OFFICIAL')));
});
test('reports stay private until verified and reviews are assigned-area only', async () => {
  const resident = db('resident');
  await assertFails(setDoc(doc(resident, 'reports/new'), report('resident')));
  await assertFails(setDoc(doc(resident, 'reports/forged-display-id'), { ...report('resident'), displayId: 'RP-00001' }));
  await assertFails(setDoc(doc(resident, 'reports/fake'), { ...report('resident'), status: 'Verified', verification: 'Verified', submittedByOfficial: true, verifiedBy: 'resident' }));
  await assertFails(getDoc(doc(db('other'), 'reports/pending')));
  await assertSucceeds(getDocs(query(collection(db('other'), 'reports'), where('verification', '==', 'Verified'))));
  await assertSucceeds(getDocs(query(collection(resident, 'reports'), where('reporterId', '==', 'resident'))));
  await assertSucceeds(getDocs(query(collection(db('official'), 'reports'), where('barangayId', '==', 'borol_1st'))));
  await assertFails(getDocs(collection(db('official'), 'reports')));
  const review = { status: 'Verified', verification: 'Verified', reviewedBy: 'official', verifiedBy: 'official' };
  await assertSucceeds(getDoc(doc(db('admin'), 'reports/pending')));
  await assertFails(updateDoc(doc(db('admin'), 'reports/pending'), { ...review, reviewedBy: 'admin', verifiedBy: 'admin' }));
  await assertFails(updateDoc(doc(resident, 'reports/pending'), { ...review, reviewedBy: 'resident' }));
  await assertFails(updateDoc(doc(db('outsider'), 'reports/pending'), { ...review, reviewedBy: 'outsider' }));
  await assertSucceeds(updateDoc(doc(db('official'), 'reports/pending'), review));
});
test('only LGU publishes advisories; public queries exclude drafts', async () => {
  await assertFails(getDoc(doc(db('resident'), 'alerts/draft')));
  await assertSucceeds(getDocs(query(collection(db('resident'), 'alerts'), where('status', 'in', ['Published', 'Active', 'Monitoring']))));
  await assertFails(setDoc(doc(db('official'), 'alerts/new'), { status: 'Published' }));
  await assertFails(setDoc(doc(db('admin'), 'alerts/new'), { status: 'Published' }));
});
test('household membership is private and cannot bypass backend approval through client writes', async () => {
  const resident = db('resident'), head = db('head');
  await assertFails(getDoc(doc(resident, 'households/H-12345')));
  const request = { userId: 'resident', householdId: 'H-12345', name: 'Resident', relationship: 'Child', status: 'Pending', requestType: 'link_existing', memberId: 'manual' };
  const forged = writeBatch(resident);
  forged.set(doc(resident, 'householdRequests/request'), request);
  forged.update(doc(resident, 'users/resident'), { pendingHouseholdId: 'H-12345' });
  await assertFails(forged.commit());
  await assertFails(updateDoc(doc(resident, 'users/resident'), { householdMemberId: 'manual' }));
  await assertFails(updateDoc(doc(head, 'households/H-12345'), { memberUids: ['head', 'resident'] }));
  await assertFails(setDoc(doc(resident, 'households/H-FORGED'), { createdBy: 'resident', memberUids: ['resident'], members: [{ id: 'head', userId: 'other' }] }));
  await env.withSecurityRulesDisabled(async context => {
    const store = context.firestore();
    await setDoc(doc(store, 'householdRequests/request'), request);
    await updateDoc(doc(store, 'users/resident'), { pendingHouseholdId: 'H-12345' });
  });
  await assertSucceeds(getDocs(query(collection(head, 'householdRequests'), where('householdId', '==', 'H-12345'))));
  await assertSucceeds(getDocs(query(collection(head, 'householdRequests'), where('householdId', '==', 'H-12345'), where('status', '==', 'Pending'))));
  await assertSucceeds(getDocs(query(collection(resident, 'householdRequests'), where('userId', '==', 'resident'))));
  await assertFails(getDoc(doc(head, 'users/resident')));
  await assertFails(getDoc(doc(db('other'), 'householdRequests/request')));
  await assertFails(updateDoc(doc(head, 'householdRequests/request'), { status: 'Approved' }));
  const bypass = writeBatch(head);
  bypass.update(doc(head, 'householdRequests/request'), { status: 'Approved', decidedBy: 'head' });
  bypass.update(doc(head, 'households/H-12345'), { memberUids: ['head', 'resident'], members: [{ id: 'head', name: 'Head' }, { id: 'manual', userId: 'resident', name: 'Resident' }] });
  bypass.update(doc(head, 'users/resident'), { householdId: 'H-12345', householdMemberId: 'manual', pendingHouseholdId: null });
  await assertFails(bypass.commit());
  await env.withSecurityRulesDisabled(async context => {
    const store = context.firestore();
    await updateDoc(doc(store, 'households/H-12345'), { memberUids: ['head', 'resident'] });
    await updateDoc(doc(store, 'users/resident'), { householdId: 'H-12345', householdMemberId: 'manual', pendingHouseholdId: null });
  });
  await assertSucceeds(getDoc(doc(resident, 'households/H-12345')));
  await assertFails(getDoc(doc(db('other'), 'households/H-12345')));
});

test('pending selected identities cannot be changed through resident client writes', async () => {
  await env.withSecurityRulesDisabled(async context => {
    const store = context.firestore();
    await updateDoc(doc(store, 'users/resident'), { pendingHouseholdId: 'H-12345' });
    await setDoc(doc(store, 'householdRequests/H-12345_resident'), {
      userId: 'resident', householdId: 'H-12345', name: 'Resident', relationship: 'Child',
      status: 'Pending', requestType: 'link_existing', memberId: 'original-member', selectedMemberName: 'Original member',
    });
  });
  await assertFails(updateDoc(doc(db('resident'), 'householdRequests/H-12345_resident'), {
    memberId: 'different-member', selectedMemberName: 'Different member',
    selectedMemberIdentity: { id: 'different-member', name: 'Different member', relationship: 'Child', userId: null },
  }));
});

test('head client approvals cannot append a duplicate instead of linking the original manual record', async () => {
  await env.withSecurityRulesDisabled(async context => {
    const store = context.firestore();
    await updateDoc(doc(store, 'users/resident'), { pendingHouseholdId: 'H-12345' });
    await updateDoc(doc(store, 'households/H-12345'), {
      members: [{ id: 'head', name: 'Head' }, { id: 'original-member', name: 'Resident', relationship: 'Child' }],
    });
    await setDoc(doc(store, 'householdRequests/H-12345_resident'), {
      userId: 'resident', householdId: 'H-12345', name: 'Resident', relationship: 'Child',
      status: 'Pending', requestType: 'link_existing', memberId: 'original-member',
    });
  });
  const head = db('head'), approval = writeBatch(head);
  approval.update(doc(head, 'households/H-12345'), {
    members: [{ id: 'head', name: 'Head' }, { id: 'original-member', name: 'Resident', relationship: 'Child' },
      { id: 'resident', name: 'Resident', relationship: 'Child', userId: 'resident' }],
    memberUids: ['head', 'resident'], updatedAt: serverTimestamp(),
  });
  approval.update(doc(head, 'householdRequests/H-12345_resident'), { status: 'Approved', decidedBy: 'head', updatedAt: serverTimestamp() });
  approval.update(doc(head, 'users/resident'), { householdId: 'H-12345', pendingHouseholdId: null, updatedAt: serverTimestamp() });
  await assertFails(approval.commit());
});

test('official attendance must update its center in the same operation', async () => {
  const official = db('official');
  const record = { householdId: 'H-12345', evacuationCenterId: 'center', barangayId: 'borol_1st', recordedBy: 'official', status: 'checked_in', peopleCount: 1, memberIds: ['head'] };
  await assertFails(setDoc(doc(official, 'evacuationRecords/entry'), record));
  await assertFails(updateDoc(doc(official, 'evacuationCenters/center'), { occupied: 99, currentOccupancy: 99, occupancyCount: 99 }));
  const entry = writeBatch(official);
  entry.set(doc(official, 'evacuationRecords/entry'), record);
  entry.set(doc(official, 'activeEvacuations/H-12345'), { householdId: 'H-12345', evacuationCenterId: 'center', barangayId: 'borol_1st', memberIds: ['head'], lastAttendanceId: 'entry' });
  entry.update(doc(official, 'evacuationCenters/center'), { occupied: 1, currentOccupancy: 1, occupancyCount: 1, lastAttendanceId: 'entry' });
  await assertSucceeds(entry.commit());
  const checkout = writeBatch(official);
  checkout.update(doc(official, 'evacuationRecords/entry'), { status: 'checked_out', checkedOutBy: 'official' });
  checkout.update(doc(official, 'activeEvacuations/H-12345'), { memberIds: [], lastAttendanceId: 'entry' });
  checkout.update(doc(official, 'evacuationCenters/center'), { occupied: 0, currentOccupancy: 0, occupancyCount: 0, lastAttendanceId: 'entry' });
  await assertSucceeds(checkout.commit());
  assert.equal((await getDoc(doc(official, 'evacuationCenters/center'))).data().occupied, 0);
  await assertFails(updateDoc(doc(db('resident'), 'evacuationCenters/center'), { occupied: 8 }));
});
test('device tokens belong only to their signed-in owner and use the registration fields', async () => {
  const resident = db('resident');
  const registration = {
    token: 'ExponentPushToken[test]', enabled: true, platform: 'android', updatedAt: serverTimestamp(),
  };
  await assertSucceeds(setDoc(doc(resident, 'users/resident/devices/phone'), registration));
  await assertSucceeds(updateDoc(doc(resident, 'users/resident/devices/phone'), {notificationChannelVersion:1}));
  await assertFails(updateDoc(doc(db('other'), 'users/resident/devices/phone'), {notificationChannelVersion:1}));
  await assertFails(updateDoc(doc(resident, 'users/resident/devices/phone'), {notificationChannelVersion:2}));
  await assertFails(updateDoc(doc(resident, 'users/resident/devices/phone'), {notificationChannelVersion:'1'}));
  await assertSucceeds(setDoc(doc(db('official'), 'users/official/devices/phone'), {...registration,notificationChannelVersion:1}));
  await assertFails(getDoc(doc(db('other'), 'users/resident/devices/phone')));
  await assertFails(setDoc(doc(db('other'), 'users/resident/devices/phone'), registration));
  await assertFails(setDoc(doc(resident, 'users/resident/devices/extra-field'), {
    ...registration, nativeDeviceToken: 'must-not-be-stored',
  }));
  await assertFails(setDoc(doc(resident, 'users/resident/devices/invalid'), {
    token: 'bad', enabled: 'true', platform: 'android', updatedAt: serverTimestamp(),
  }));
});

test('registered residents and officials can read the single system mode, but cannot list or change it', async () => {
  for (const uid of ['resident', 'official', 'admin']) {
    const store = db(uid);
    await assertSucceeds(getDoc(doc(store, 'systemSettings/emergencyMode')));
    await assertFails(setDoc(doc(store, 'systemSettings/emergencyMode'), { active: true, revision: 2 }));
    await assertFails(updateDoc(doc(store, 'systemSettings/emergencyMode'), { active: true }));
    await assertFails(deleteDoc(doc(store, 'systemSettings/emergencyMode')));
  }
  const anonymous = env.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(anonymous, 'systemSettings/emergencyMode')));
  await assertFails(getDoc(doc(env.authenticatedContext('missing-profile').firestore(), 'systemSettings/emergencyMode')));
  await assertFails(getDocs(collection(db('resident'), 'systemSettings')));
});

test('rejecting membership cannot silently link a resident to another household', async () => {
  const resident = db('resident');
  const pending = writeBatch(resident);
  pending.set(doc(resident, 'householdRequests/H-12345_resident'), { userId: 'resident', householdId: 'H-12345', status: 'Pending' });
  pending.update(doc(resident, 'users/resident'), { pendingHouseholdId: 'H-12345' });
  await assertFails(pending.commit());
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), 'householdRequests/H-12345_resident'), { userId: 'resident', householdId: 'H-12345', status: 'Pending' });
    await updateDoc(doc(context.firestore(), 'users/resident'), { pendingHouseholdId: 'H-12345' });
  });
  const head = db('head');
  const reject = (extra) => {
    const batch = writeBatch(head);
    batch.update(doc(head, 'householdRequests/H-12345_resident'), { status: 'Rejected', decidedBy: 'head' });
    batch.update(doc(head, 'users/resident'), { pendingHouseholdId: null, ...extra });
    return batch.commit();
  };
  await assertFails(reject({ householdId: 'H-OTHER' }));
  await assertFails(reject({}));
  assert.equal((await getDoc(doc(resident, 'users/resident'))).data().householdId, null);
});

test('household heads can edit supported details but cannot edit members or change active evacuation records', async () => {
  const activeRecord = { householdId: 'H-12345', evacuationCenterId: 'center', barangayId: 'borol_1st', memberIds: ['head'], lastAttendanceId: 'attendance-1' };
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'activeEvacuations/H-12345'), activeRecord);
  });
  const head = db('head');
  await assertSucceeds(updateDoc(doc(head, 'households/H-12345'), {
    name: 'Updated household', street: '12 Rizal Street', contact: '9171234567', updatedAt: serverTimestamp(),
  }));
  await assertFails(updateDoc(doc(head, 'households/H-12345'), {
    members: [{ id: 'head', name: 'Changed without an approved request' }], updatedAt: serverTimestamp(),
  }));
  await assertFails(updateDoc(doc(db('official'), 'households/H-12345'), { name: 'Unauthorized edit' }));
  const unchanged = await getDoc(doc(head, 'activeEvacuations/H-12345'));
  assert.deepEqual(unchanged.data(), activeRecord);
});

test('legacy requests remain readable but only the backend may decide them, even after checkout', async () => {
  const head = db('head');
  const addWithoutRequest = writeBatch(head);
  addWithoutRequest.update(doc(head, 'households/H-12345'), {
    memberUids: ['head', 'resident'],
    members: [{ id: 'head', name: 'Head' }, { id: 'resident', userId: 'resident', name: 'Resident', relationship: 'Child' }],
    updatedAt: serverTimestamp(),
  });
  addWithoutRequest.update(doc(head, 'users/resident'), { householdId: 'H-12345', updatedAt: serverTimestamp() });
  await assertFails(addWithoutRequest.commit());

  const member = db('other');
  await assertSucceeds(updateDoc(doc(member, 'users/other'), { barangayId: 'wawa' }));
  await assertFails(getDoc(doc(member, 'households/H-12345')));
  const request = writeBatch(member);
  request.set(doc(member, 'householdRequests/H-12345_other'), {
    householdId: 'H-12345', userId: 'other', name: 'Other', relationship: 'Resident', status: 'Pending',
  });
  request.update(doc(member, 'users/other'), { pendingHouseholdId: 'H-12345' });
  await assertFails(request.commit());
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), 'householdRequests/H-12345_other'), { householdId: 'H-12345', userId: 'other', name: 'Other', relationship: 'Resident', status: 'Pending' });
  });
  const requests = (store) => getDocs(query(collection(store, 'householdRequests'), where('householdId', '==', 'H-12345')));
  assert.equal((await assertSucceeds(requests(head))).docs[0].id, 'H-12345_other');
  await assertFails(requests(db('outsider')));
  await assertFails(getDoc(doc(member, 'households/H-12345')));

  const approve = () => {
    const batch = writeBatch(head);
    batch.update(doc(head, 'households/H-12345'), {
      memberUids: ['head', 'other'],
      members: [{ id: 'head', name: 'Head' }, { id: 'other', userId: 'other', name: 'Other', relationship: 'Resident' }],
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(head, 'householdRequests/H-12345_other'), { status: 'Approved', decidedBy: 'head', updatedAt: serverTimestamp() });
    batch.update(doc(head, 'users/other'), { householdId: 'H-12345', pendingHouseholdId: null, updatedAt: serverTimestamp() });
    return batch.commit();
  };

  const malformedApproval = writeBatch(head);
  malformedApproval.update(doc(head, 'households/H-12345'), {
    memberUids: ['head', 'other'],
    members: [{ id: 'head', name: 'Head' }, { id: 'other', name: 'Other', relationship: 'Resident' }],
    updatedAt: serverTimestamp(),
  });
  malformedApproval.update(doc(head, 'householdRequests/H-12345_other'), { status: 'Approved', decidedBy: 'head', updatedAt: serverTimestamp() });
  malformedApproval.update(doc(head, 'users/other'), { householdId: 'H-12345', pendingHouseholdId: null, updatedAt: serverTimestamp() });
  await assertFails(malformedApproval.commit());

  await env.withSecurityRulesDisabled(async (context) => {
    const store = context.firestore();
    await setDoc(doc(context.firestore(), 'activeEvacuations/H-12345'), {
      householdId: 'H-12345', evacuationCenterId: 'center', barangayId: 'borol_1st', memberIds: ['head'], lastAttendanceId: 'active-checkin',
    });
    await setDoc(doc(store, 'evacuationRecords/active-checkin'), {
      householdId: 'H-12345', evacuationCenterId: 'center', barangayId: 'borol_1st',
      memberIds: ['head'], peopleCount: 1, recordedBy: 'official', status: 'checked_in',
    });
    await updateDoc(doc(store, 'evacuationCenters/center'), {
      occupied: 1, currentOccupancy: 1, occupancyCount: 1, lastAttendanceId: 'active-checkin',
    });
  });
  await assertFails(approve());
  const official = db('official');
  const checkout = writeBatch(official);
  checkout.update(doc(official, 'evacuationRecords/active-checkin'), {
    status: 'checked_out', checkedOutBy: 'official',
  });
  checkout.update(doc(official, 'activeEvacuations/H-12345'), {
    memberIds: [], lastAttendanceId: 'active-checkin',
  });
  checkout.update(doc(official, 'evacuationCenters/center'), {
    occupied: 0, currentOccupancy: 0, occupancyCount: 0, lastAttendanceId: 'active-checkin',
  });
  await assertSucceeds(checkout.commit());
  assert.deepEqual((await getDoc(doc(official, 'activeEvacuations/H-12345'))).data().memberIds, []);
  await env.withSecurityRulesDisabled(async (context) => {
    // The checkout flow leaves its activeEvacuations document in place.
    assert.equal((await getDoc(doc(context.firestore(), 'activeEvacuations/H-12345'))).exists(), true);
  });
  await assertFails(approve());
  await assertFails(getDoc(doc(member, 'households/H-12345')));
  assert.equal((await getDoc(doc(member, 'users/other'))).get('barangayId'), 'wawa');
  await assertFails(updateDoc(doc(head, 'households/H-12345'), {
    members: [{ id: 'head', name: 'Head' }], memberUids: ['head'], updatedAt: serverTimestamp(),
  }));
});

test('duplicate, cross-area, over-capacity, and closed-center attendance is denied', async () => {
  const store = db('official');
  const entry = (id, memberIds, count, actor = store) => {
    const batch = writeBatch(actor);
    batch.set(doc(actor, `evacuationRecords/${id}`), {
      householdId: 'H-12345', evacuationCenterId: 'center', barangayId: 'borol_1st',
      recordedBy: actor === store ? 'official' : 'outsider', status: 'checked_in', peopleCount: memberIds.length, memberIds,
    });
    batch.set(doc(actor, 'activeEvacuations/H-12345'), {
      householdId: 'H-12345', evacuationCenterId: 'center', barangayId: 'borol_1st', memberIds, lastAttendanceId: id,
    });
    batch.update(doc(actor, 'evacuationCenters/center'), { occupied: count, currentOccupancy: count, occupancyCount: count, lastAttendanceId: id });
    return batch.commit();
  };
  await assertFails(entry('foreign', ['head'], 1, db('outsider')));
  await assertFails(entry('overflow', Array.from({ length: 11 }, (_, i) => `person-${i}`), 11));
  await env.withSecurityRulesDisabled(async (context) => updateDoc(doc(context.firestore(), 'evacuationCenters/center'), { status: 'CLOSED' }));
  await assertFails(entry('closed', ['head'], 1));
  await env.withSecurityRulesDisabled(async context => updateDoc(doc(context.firestore(),'evacuationCenters/center'),{status:'DEACTIVATED'}));
  await assertFails(entry('deactivated', ['head'], 1));
  await env.withSecurityRulesDisabled(async context => updateDoc(doc(context.firestore(),'evacuationCenters/center'),{status:'UNAVAILABLE'}));
  await assertFails(entry('unavailable', ['head'], 1));
  await env.withSecurityRulesDisabled(async (context) => updateDoc(doc(context.firestore(), 'evacuationCenters/center'), { status: 'OPEN' }));
  await assertSucceeds(entry('valid', ['head'], 1));
  await assertFails(entry('duplicate', ['head'], 2));
  assert.equal((await getDoc(doc(store, 'evacuationCenters/center'))).data().occupied, 1);
});

test('BO can check their household into another barangay center and check out with synchronized occupancy',async()=>{
 await env.withSecurityRulesDisabled(async context=>setDoc(doc(context.firestore(),'evacuationCenters/outside-center'),{name:'Wawa Center',barangayId:'wawa',status:'OPEN',occupied:0,currentOccupancy:0,occupancyCount:0,capacity:10}));
 const store=db('official'),batch=writeBatch(store);
 batch.set(doc(store,'evacuationRecords/outside-checkin'),{householdId:'H-12345',evacuationCenterId:'outside-center',barangayId:'borol_1st',recordedBy:'official',status:'checked_in',peopleCount:1,memberIds:['head']});
 batch.set(doc(store,'activeEvacuations/H-12345'),{householdId:'H-12345',evacuationCenterId:'outside-center',barangayId:'borol_1st',memberIds:['head'],lastAttendanceId:'outside-checkin'});
 batch.update(doc(store,'evacuationCenters/outside-center'),{occupied:1,currentOccupancy:1,occupancyCount:1,lastAttendanceId:'outside-checkin'});
 await assertSucceeds(batch.commit());
 assert.equal((await getDoc(doc(store,'evacuationCenters/outside-center'))).data().occupied,1);
 const checkout=writeBatch(store);
 checkout.update(doc(store,'evacuationRecords/outside-checkin'),{status:'checked_out',checkedOutBy:'official'});
 checkout.update(doc(store,'activeEvacuations/H-12345'),{memberIds:[],lastAttendanceId:'outside-checkin'});
 checkout.update(doc(store,'evacuationCenters/outside-center'),{occupied:0,currentOccupancy:0,occupancyCount:0,lastAttendanceId:'outside-checkin'});
 await assertSucceeds(checkout.commit());
 assert.equal((await getDoc(doc(store,'evacuationCenters/outside-center'))).data().occupied,0);
});
test('legacy website role names work without allowing self-promotion', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await updateDoc(doc(context.firestore(), 'users/official'), { role: 'barangay_official' });
    await updateDoc(doc(context.firestore(), 'users/admin'), { role: 'lgu_mdrrmo' });
    await updateDoc(doc(context.firestore(), 'users/resident'), { role: 'resident' });
  });
  await assertSucceeds(getDocs(query(collection(db('official'), 'reports'), where('barangayId', '==', 'borol_1st'))));
  await assertFails(setDoc(doc(db('resident'), 'reports/new'), report('resident')));
  await assertFails(setDoc(doc(db('admin'), 'alerts/new'), { status: 'Published' }));
  await assertFails(updateDoc(doc(db('resident'), 'users/resident'), { role: 'lgu_mdrrmo' }));
});


test('attendance cannot disguise another barangay household as a local or manual entry', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'households/H-FOREIGN'), {
      createdBy: 'outsider', barangayId: 'wawa', memberUids: ['outsider'], members: [{ id: 'foreign-member' }],
    });
  });
  const store = db('official');
  function entry(householdId, manual, id) {
    const batch = writeBatch(store);
    batch.set(doc(store, `evacuationRecords/${id}`), { householdId, manual,
      evacuationCenterId: 'center', barangayId: 'borol_1st', recordedBy: 'official',
      status: 'checked_in', peopleCount: 1, memberIds: ['person'] });
    batch.set(doc(store, `activeEvacuations/${householdId}`), { householdId,
      evacuationCenterId: 'center', barangayId: 'borol_1st', memberIds: ['person'], lastAttendanceId: id });
    batch.update(doc(store, 'evacuationCenters/center'), { occupied: 1, currentOccupancy: 1, occupancyCount: 1, lastAttendanceId: id });
    return batch.commit();
  }
  await assertFails(entry('H-FOREIGN', false, 'forged-area'));
  await assertFails(entry('H-FOREIGN', true, 'forged-manual'));
  await assertFails(entry('H-MISSING', false, 'missing-household'));
  await assertSucceeds(entry('MANUAL-test-123', true, 'manual-entry'));
});

test('SMS registration requires the authenticated phone claim and cannot create an official', async () => {
  const phone = '+639123456789';
  const store = env.authenticatedContext('sms-resident', { phone_number: phone, firebase: { sign_in_provider: 'phone' } }).firestore();
  const data = { ...profile(), email: '', phone };
  await assertFails(setDoc(doc(store, 'users/sms-resident'), { ...data, phone: '+639987654321' }));
  await assertFails(setDoc(doc(store, 'users/sms-resident'), { ...data, role: 'LGU_ADMIN' }));
  await assertFails(setDoc(doc(store, 'users/sms-resident'), { ...data, barangayId: 'unknown' }));
  await assertSucceeds(setDoc(doc(store, 'users/sms-resident'), data));
  const unverified = env.authenticatedContext('no-phone-claim', {}).firestore();
  await assertFails(setDoc(doc(unverified, 'users/no-phone-claim'), data));
  const email = db('email-registration');
  await assertSucceeds(setDoc(doc(email, 'users/email-registration'), { ...profile(), email: 'email-registration@example.org' }));
});

test('official public feed tracks web reviews across barangays without exposing private reports', async () => {
  await env.withSecurityRulesDisabled(async context => {
    await setDoc(doc(context.firestore(), 'reports/remote'), { ...report('other', 'wawa'), photoUrl: 'https://example.org/evidence.jpg' });
  });
  const officialStore = db('official');
  const officialFeed = () => getDocs(query(collection(officialStore, 'reports'), or(where('barangayId', '==', 'borol_1st'), where('verification', '==', 'Verified'))));
  const residentFeed = () => getDocs(query(collection(db('resident'), 'reports'), where('verification', '==', 'Verified')));
  assert.equal((await assertSucceeds(officialFeed())).docs.some(item => item.id === 'remote'), false);
  // The web API uses administrator transactions on this same collection.
  await env.withSecurityRulesDisabled(async context => {
    await updateDoc(doc(context.firestore(), 'reports/remote'), { status: 'Verified', verification: 'Verified', verifiedAt: new Date() });
  });
  for (const read of [officialFeed, residentFeed]) {
    const item = (await assertSucceeds(read())).docs.find(item => item.id === 'remote');
    assert.equal(item.data().photoUrl, 'https://example.org/evidence.jpg');
    assert.equal(item.data().status, 'Verified');
  }
  await assertFails(updateDoc(doc(officialStore, 'reports/remote'), { status: 'Rejected', verification: 'Rejected', reviewedBy: 'official' }));
  await env.withSecurityRulesDisabled(async context => {
    await updateDoc(doc(context.firestore(), 'reports/remote'), { status: 'Rejected', verification: 'Rejected' });
  });
  for (const read of [officialFeed, residentFeed]) assert.equal((await assertSucceeds(read())).docs.some(item => item.id === 'remote'), false);
});

test('a resident listener receives municipal Emergency Mode activation and deactivation', { timeout: 10000 }, async () => {
  const path = 'systemSettings/emergencyMode';
  const snapshots = watchServerSnapshots(doc(db('resident'), path));
  try {
    assert.equal((await snapshots.next()).data().active, false);
    await env.withSecurityRulesDisabled(async context => {
      const ref = doc(context.firestore(), path);
      await updateDoc(ref, { active: true, revision: 2 });
      assert.equal((await snapshots.next()).data().active, true);
      await updateDoc(ref, { active: false, revision: 3 });
      assert.equal((await snapshots.next()).data().revision, 3);
    });
  } finally {
    snapshots.stop();
  }
});

test('the resident alert listener observes publish, edit, and cancellation without exposing drafts', { timeout: 10000 }, async () => {
  const resident = db('resident');
  const snapshots = watchServerSnapshots(query(collection(resident, 'alerts'), where('status', 'in',
    ['active', 'published', 'monitoring', 'Active', 'Published', 'Monitoring'])));
  try {
    assert.deepEqual((await snapshots.next()).docs.map(item => item.id), ['public']);
    await env.withSecurityRulesDisabled(async context => {
      const ref = doc(context.firestore(), 'alerts/draft');
      await updateDoc(ref, { status: 'active', message: 'LGU advisory' });
      assert.equal((await snapshots.next()).docs.find(item => item.id === 'draft')?.data().message, 'LGU advisory');
      await updateDoc(ref, { message: 'LGU update' });
      assert.equal((await snapshots.next()).docs.find(item => item.id === 'draft')?.data().message, 'LGU update');
      await updateDoc(ref, { status: 'cancelled' });
      assert.deepEqual((await snapshots.next()).docs.map(item => item.id), ['public']);
      await assertFails(getDoc(doc(resident, 'alerts/draft')));
    });
  } finally {
    snapshots.stop();
  }
});

function watchServerSnapshots(ref) {
  const pending = [];
  const queued = [];
  let error;
  const stop = onSnapshot(ref, { includeMetadataChanges: true }, snapshot => {
    if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return;
    const waiter = pending.shift();
    if (waiter) waiter.resolve(snapshot);
    else queued.push(snapshot);
  }, failure => {
    error = failure;
    for (const waiter of pending.splice(0)) waiter.reject(error);
  });
  return {
    stop,
    next: () => queued.length ? Promise.resolve(queued.shift())
      : error ? Promise.reject(error) : new Promise((resolve, reject) => pending.push({ resolve, reject })),
  };
}

test('audit logs are server-owned: clients cannot forge, change, delete or read them',async()=>{
 await env.withSecurityRulesDisabled(async context=>{await setDoc(doc(context.firestore(),'auditLogs/test'),{actorId:'official',action:'report_verified'});await setDoc(doc(context.firestore(),'users/super'),profile('SUPER_ADMIN'));});
 for(const store of [env.unauthenticatedContext().firestore(),db('resident'),db('official'),db('admin'),db('super')]){
  await assertFails(setDoc(doc(store,'auditLogs/new'),{actorId:'admin',action:'fake'}));
  await assertFails(updateDoc(doc(store,'auditLogs/test'),{action:'fake'}));
  await assertFails(deleteDoc(doc(store,'auditLogs/test')));
  await assertFails(getDoc(doc(store,'auditLogs/test')));
 }
});

test('alert lifecycle cannot bypass the backend through direct Firebase writes, even for administrators',async()=>{
 await env.withSecurityRulesDisabled(async context=>{const store=context.firestore();await setDoc(doc(store,'users/super'),profile('SUPER_ADMIN'));await setDoc(doc(store,'alerts/ended'),{status:'deactivated',title:'Ended alert',deactivatedAt:new Date()});});
 for(const uid of ['resident','official','admin','super']){const store=db(uid);await assertFails(updateDoc(doc(store,'alerts/ended'),{status:'published'}));await assertFails(updateDoc(doc(store,'alerts/public'),{message:'Bypass audited editing'}));await assertFails(deleteDoc(doc(store,'alerts/ended')));await assertFails(setDoc(doc(store,'alerts/new'),{status:'published',validityMode:'manual'}));}
 await assertSucceeds(getDoc(doc(db('admin'),'alerts/ended')));// Super Admin continues using the authorized backend, rather than new direct Firebase read permissions.
 await assertFails(getDoc(doc(db('super'),'alerts/ended')));
});

test('center operational management requires backend safeguards even for administrators', async () => {
  for (const uid of ['resident','official','admin']) {
    const store=db(uid);
    await assertFails(updateDoc(doc(store,'evacuationCenters/center'),{status:'CLOSED',deactivationReason:'Bypass'}));
    await assertFails(deleteDoc(doc(store,'evacuationCenters/center')));
  }
  await assertSucceeds(getDoc(doc(db('resident'),'evacuationCenters/center')));
});

test('residents can read published expired alert history but cannot read deactivated alerts', async () => {
  await env.withSecurityRulesDisabled(async context=>{
    const store=context.firestore();
    await setDoc(doc(store,'alerts/expired'),{status:'expired',title:'Historical advisory',publishedAt:new Date()});
    await setDoc(doc(store,'alerts/deactivated'),{status:'deactivated',title:'Withdrawn advisory'});
  });
  await assertSucceeds(getDoc(doc(db('resident'),'alerts/expired')));
  await assertFails(getDoc(doc(db('resident'),'alerts/deactivated')));
  await assertFails(getDocs(query(collection(db('resident'),'alerts'),where('status','in',['active','published','monitoring','Active','Published','Monitoring','expired','Expired']))));
  await assertSucceeds(getDocs(query(collection(db('resident'),'alerts'),where('status','in',['expired','Expired']),where('publishedAt','!=',null))));
});

test('resolved report history remains public while rejected and invalid reports stay private', async () => {
  await env.withSecurityRulesDisabled(async context=>{
    const store=context.firestore();
    for(const status of ['Resolved','Rejected','Invalid'])await setDoc(doc(store,'reports/'+status.toLowerCase()),{...report('other'),status,verification:status,resolvedAt:status==='Resolved'?new Date():null});
  });
  const resident=db('resident');
  await assertSucceeds(getDoc(doc(resident,'reports/resolved')));
  await assertFails(getDoc(doc(resident,'reports/rejected')));
  await assertFails(getDoc(doc(resident,'reports/invalid')));
  const feed=await assertSucceeds(getDocs(query(collection(resident,'reports'),where('verification','in',['Verified','Resolved']))));
  assert.ok(feed.docs.some(item=>item.id==='resolved'));
  assert.ok(!feed.docs.some(item=>['rejected','invalid'].includes(item.id)));
});

test('LGU Admin cannot promote itself or another account, create privileged accounts, or delete profiles', async () => {
  const store=db('admin');
  for(const uid of ['admin','resident']) await assertFails(updateDoc(doc(store,'users/'+uid),{role:'SUPER_ADMIN'}));
  await assertFails(updateDoc(doc(store,'users/resident'),{role:'BARANGAY_OFFICIAL'}));
  await assertFails(updateDoc(doc(store,'users/resident'),{disabled:false}));
  await assertFails(setDoc(doc(store,'users/forged-super'),profile('SUPER_ADMIN')));
  await assertFails(deleteDoc(doc(store,'users/resident')));
  await assertSucceeds(updateDoc(doc(store,'users/admin'),{name:'Updated LGU name',language:'Filipino'}));
  await assertSucceeds(getDocs(collection(store,'users')));
});

test('deactivated resident with an existing token cannot read private profile data', async () => {
  await env.withSecurityRulesDisabled(async c=>updateDoc(doc(c.firestore(),'users/resident'),{disabled:true}));
  await assertFails(getDoc(doc(db('resident'),'users/resident')));
  await assertFails(getDoc(doc(db('resident'),'reports/pending')));
});

test('deactivated resident with an existing token cannot modify profile or device data', async () => {
  await env.withSecurityRulesDisabled(async c=>updateDoc(doc(c.firestore(),'users/resident'),{disabled:true}));
  await assertFails(updateDoc(doc(db('resident'),'users/resident'),{name:'Should fail'}));
  await assertFails(updateDoc(doc(db('resident'),'users/resident'),{disabled:false}));
  await assertFails(setDoc(doc(db('resident'),'users/resident/devices/test'),{token:'test-only-token',enabled:true,platform:'android'}));
});

test('deactivated household heads and officials cannot keep private access or privileged writes', async () => {
  await env.withSecurityRulesDisabled(async c=>{
    const store=c.firestore();
    for(const uid of ['head','official','admin']) await updateDoc(doc(store,'users/'+uid),{disabled:true});
  });
  await assertFails(getDoc(doc(db('head'),'households/H-12345')));
  await assertFails(updateDoc(doc(db('head'),'households/H-12345'),{name:'Changed'}));
  for(const uid of ['official','admin']) {
    await assertFails(getDocs(collection(db(uid),'users')));
    await assertFails(getDoc(doc(db(uid),'alerts/draft')));
    await assertFails(getDoc(doc(db(uid),'systemSettings/emergencyMode')));
    await assertFails(updateDoc(doc(db(uid),'reports/pending'),{status:'Verified',verification:'Verified',reviewedBy:uid}));
  }
});

test('new registrations and legacy active profiles remain compatible without a disabled field', async () => {
  const store=db('registration');
  assert.equal((await assertSucceeds(getDoc(doc(store,'users/registration')))).exists(),false);
  await assertSucceeds(setDoc(doc(store,'users/registration'),{...profile(),email:'registration@example.org'}));
  await assertSucceeds(getDoc(doc(store,'users/registration')));
  await assertSucceeds(getDoc(doc(db('resident'),'users/resident')));
  await assertSucceeds(updateDoc(doc(db('resident'),'users/resident'),{preparednessChecklist:{water:true}}));
  await assertFails(getDoc(doc(db('missing-profile'),'users/resident')));
});

test('expired history requires publication and never exposes drafts, inactive, or cancelled alerts', async () => {
  await env.withSecurityRulesDisabled(async c=>{
    const store=c.firestore();
    for(const [id,data] of Object.entries({
      expired:{status:'expired',publishedAt:new Date()},
      upper:{status:'Expired',publishedAt:new Date()},
      unpublished:{status:'expired',publishedAt:null},
      missing:{status:'Expired'},
      draft:{status:'draft',publishedAt:new Date()},
      cancelled:{status:'cancelled',publishedAt:new Date()},
      inactive:{status:'inactive',publishedAt:new Date()},
      deactivated:{status:'deactivated',publishedAt:new Date()},
    })) await setDoc(doc(store,'alerts/'+id),data);
  });
  const resident=db('resident');
  for(const id of ['expired','upper']) await assertSucceeds(getDoc(doc(resident,'alerts/'+id)));
  for(const id of ['unpublished','missing','draft','cancelled','inactive','deactivated']) await assertFails(getDoc(doc(resident,'alerts/'+id)));
  const result=await assertSucceeds(getDocs(query(collection(resident,'alerts'),where('status','in',['expired','Expired']),where('publishedAt','!=',null))));
  assert.deepEqual(result.docs.map(d=>d.id).sort(),['expired','upper']);
  await assertFails(getDocs(query(collection(resident,'alerts'),where('status','in',['expired','Expired']))));
  await assertFails(getDocs(collection(resident,'alerts')));
  await assertSucceeds(getDocs(query(collection(db('official'),'reports'),where('barangayId','==','borol_1st'))));
});

test('incident membership and grouped status changes are backend-only, including admin clients',async()=>{
 await env.withSecurityRulesDisabled(async context=>{
  const store=context.firestore();await setDoc(doc(store,'reports/grouped'),{...report('resident'),type:'flood',status:'Verified',verification:'Verified',incidentId:'group',incidentReportCount:2,incidentReportIds:['grouped','support']});
  await setDoc(doc(store,'incidents/group'),{reportIds:['grouped','support'],status:'Verified'});
 });
 for(const uid of ['resident','official','outsider','admin']){
  const store=db(uid);
  await assertSucceeds(getDoc(doc(store,'reports/grouped')));
  await assertFails(updateDoc(doc(store,'reports/grouped'),{incidentId:null,incidentReportCount:0,incidentReportIds:[]}));
  await assertFails(updateDoc(doc(store,'reports/grouped'),{status:'Resolved',verification:'Resolved',resolvedBy:uid,resolvedAt:serverTimestamp(),updatedAt:serverTimestamp()}));
  await assertFails(updateDoc(doc(store,'reports/grouped'),{status:'Rejected',verification:'Rejected',reviewedBy:uid,reviewedAt:serverTimestamp(),updatedAt:serverTimestamp()}));
  await assertFails(deleteDoc(doc(store,'reports/grouped')));
  await assertFails(setDoc(doc(store,'incidents/forged'),{reportIds:['grouped'],status:'Verified'}));
  await assertFails(updateDoc(doc(store,'incidents/group'),{reportIds:[]}));
  await assertFails(deleteDoc(doc(store,'incidents/group')));
 }
});

test('per-member checkout metadata cannot be forged when creating or updating client attendance',async()=>{
 const store=db('official');
 const create=metadata=>{const batch=writeBatch(store);batch.set(doc(store,'evacuationRecords/member-metadata'),{householdId:'H-12345',evacuationCenterId:'center',barangayId:'borol_1st',recordedBy:'official',status:'checked_in',peopleCount:1,memberIds:['head'],...metadata});batch.set(doc(store,'activeEvacuations/H-12345'),{householdId:'H-12345',evacuationCenterId:'center',barangayId:'borol_1st',memberIds:['head'],lastAttendanceId:'member-metadata'});batch.update(doc(store,'evacuationCenters/center'),{occupied:1,currentOccupancy:1,occupancyCount:1,lastAttendanceId:'member-metadata'});return batch.commit();};
 await assertFails(create({memberCheckouts:{head:{checkedOutBy:'official'}}}));await assertSucceeds(create({}));await assertFails(updateDoc(doc(store,'evacuationRecords/member-metadata'),{memberCheckouts:{head:{checkedOutBy:'official'}}}));
});

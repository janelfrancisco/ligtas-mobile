const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {test,before,after}=require('node:test');
const {initializeTestEnvironment,assertFails}=require('@firebase/rules-unit-testing');
const {collection,query,where,or,getDocs,setDoc,doc}=require('firebase/firestore');
assert.match(process.env.FIRESTORE_EMULATOR_HOST||'',/^127\.0\.0\.1:\d+$/);
let env;
before(async()=>{
 env=await initializeTestEnvironment({projectId:'demo-ligtas-report-visibility',firestore:{rules:fs.readFileSync(path.join(__dirname,'../firestore.rules'),'utf8')}});
 await env.withSecurityRulesDisabled(async c=>{
  const db=c.firestore();
  const fixtures={
   'users/bo':{role:'BARANGAY_OFFICIAL',barangayId:'borol_1st'},
   'users/resident':{role:'RESIDENT',barangayId:'borol_2nd'},
   'reports/pending':{barangayId:'borol_1st',reporterId:'resident',status:'Pending',verification:'Pending'},
   'reports/legacy-flag':{barangayId:'borol_1st',reporterId:'resident',status:'Pending',verification:'Pending',submittedByOfficial:true},
   'reports/own-cross-area':{barangayId:'borol_2nd',reporterId:'bo',status:'Pending',verification:'Pending',submittedByOfficial:false},
   'reports/foreign-private':{barangayId:'borol_2nd',reporterId:'another',status:'Pending',verification:'Pending'},
   'reports/public':{barangayId:'borol_2nd',reporterId:'another',status:'Verified',verification:'Verified'},
  };
  await Promise.all(Object.entries(fixtures).map(([p,v])=>setDoc(doc(db,p),v)));
 });
});
after(async()=>env?.cleanup());
test('BO combined live query includes own cross-barangay reports and all assigned pending records but not other private records',async()=>{
 const db=env.authenticatedContext('bo').firestore();
 const result=await getDocs(query(collection(db,'reports'),or(where('barangayId','==','borol_1st'),where('reporterId','==','bo'),where('verification','in',['Verified','Resolved']))));
 assert.deepEqual(result.docs.map(d=>d.id).sort(),['legacy-flag','own-cross-area','pending','public']);
 await assertFails(getDocs(collection(db,'reports')));
});
test('resident own reports query preserves every owned status without exposing other private submissions',async()=>{
 const db=env.authenticatedContext('resident').firestore();
 const result=await getDocs(query(collection(db,'reports'),where('reporterId','==','resident')));
 assert.deepEqual(result.docs.map(d=>d.id).sort(),['legacy-flag','pending']);
 await assertFails(getDocs(query(collection(db,'reports'),where('barangayId','==','borol_1st'))));
});

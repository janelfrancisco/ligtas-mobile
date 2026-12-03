// Executes the shipped alert subscriptions against local Firestore authorization.
const {test,before,after,beforeEach}=require('node:test');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const firestore=require('firebase/firestore');
const {initializeTestEnvironment,assertFails,assertSucceeds}=require('@firebase/rules-unit-testing');
let env;
const root=path.join(__dirname,'..');
function evaluate(file,imports){const api={};const code=ts.transpileModule(fs.readFileSync(path.join(root,'src/services',file+'.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;vm.runInThisContext('(function(exports,require){'+code+'\n})')(api,name=>{if(name in imports)return imports[name];throw Error('Unexpected dependency '+name);});return api;}
function services(store){const validation=evaluate('validation',{}),cache=evaluate('alertCache',{}),feed=evaluate('alertFeed',{'./validation':validation});return evaluate('alerts',{
 'firebase/firestore':firestore,'./alertFeed':feed,'@/services/validation':validation,'@/services/alertCache':cache,
 '@/services/firebase':{db:store},'@/services/alertNavigation':{canNavigateEvacuationAlert:()=>false},
 '@react-native-async-storage/async-storage':{getItem:async()=>null,setItem:async()=>{}},
 'react-native':{AppState:{addEventListener:()=>({remove(){}})}},
 });}
function stream(store){let stop;const values=[],waiters=[];let failure;const signal=()=>{for(const done of waiters.splice(0))done();};stop=services(store).watchAlerts((items,info)=>{if(!info.fromCache){values.push(items);signal();}},error=>{failure=error;signal();},'barangay_borol_1st');return{async until(check){const deadline=Date.now()+12000;for(;;){if(failure)throw failure;const result=values.find(check);if(result)return result;if(Date.now()>=deadline)throw Error('Timed out waiting for alert history '+JSON.stringify(values));await new Promise(resolve=>{const timer=setTimeout(resolve,100);waiters.push(()=>{clearTimeout(timer);resolve();});});}},stop(){stop();}};}
before(async()=>{assert.match(process.env.FIRESTORE_EMULATOR_HOST||'',/^(127\.0\.0\.1|localhost):\d+$/);env=await initializeTestEnvironment({projectId:'demo-ligtas-tests',firestore:{rules:fs.readFileSync(path.join(root,'firestore.rules'),'utf8')}});});
after(async()=>env?.cleanup());
beforeEach(async()=>{await env.clearFirestore();await env.withSecurityRulesDisabled(async c=>{
 const db=c.firestore(),publishedAt=new Date('2026-11-19T04:00:00Z');
 const base={publishedAt,title:'Public safety advisory',message:'Instructions',coverageArea:'municipality',validityMode:'manual'};
 for(const [id,data] of Object.entries({
 'users/resident':{role:'RESIDENT',barangayId:'barangay_borol_1st'},
 'alerts/live':{...base,status:'published'},'alerts/history':{...base,status:'expired'},
 'alerts/draft':{...base,status:'draft',publishedAt:null},'alerts/unpublished':{...base,status:'expired',publishedAt:null},
 'alerts/withdrawn':{...base,status:'deactivated'},
 'alerts/other-area':{...base,status:'expired',coverageArea:'barangay',locationScope:{type:'barangay',barangayIds:['barangay_wawa']}},
 }))await firestore.setDoc(firestore.doc(db,id),data);
});});

test('actual mobile queries retain published history and date filters while excluding unpublished, deactivated and unrelated-area entries',{timeout:20000},async()=>{
 const store=env.authenticatedContext('resident').firestore(),feed=stream(store);
 try{
  const initial=await feed.until(items=>items.length===2&&items.some(a=>a.id==='history'));
  assert.deepEqual(initial.map(a=>[a.id,a.status]).sort(),[['history','Expired'],['live','Active']]);
  const filters=evaluate('alertFeed',{'./validation':evaluate('validation',{})});
  const range=filters.alertDateRange('Custom Date Range','2026-11-19','2026-11-19');
  assert.equal(initial.filter(a=>filters.matchesAlertDate(a.publishedAt,range)).length,2);
  await assertFails(firestore.getDoc(firestore.doc(store,'alerts/unpublished')));
  await assertFails(firestore.getDocs(firestore.collection(store,'alerts')));
  await env.withSecurityRulesDisabled(async c=>{
   await firestore.updateDoc(firestore.doc(c.firestore(),'alerts/live'),{status:'expired',expiresAt:new Date()});
  });
  await feed.until(items=>items.length===2&&items.every(a=>a.status==='Expired'));
  await env.withSecurityRulesDisabled(async c=>firestore.updateDoc(firestore.doc(c.firestore(),'alerts/history'),{status:'deactivated',deactivatedAt:new Date()}));
  await feed.until(items=>items.length===1&&items[0].id==='live');
 }finally{feed.stop();}
});

test('retrieved live rules reproduce the expired-history denial without opening resident draft access',{timeout:20000},async()=>{
 const live=process.env.LIGTAS_LIVE_RULES_PATH;
 assert.ok(live,'Read-only retrieved live rules are required for this reproduction');
 try{
  await env.cleanup();
  env=await initializeTestEnvironment({projectId:'demo-ligtas-tests',firestore:{rules:fs.readFileSync(live,'utf8')}});
  const store=env.authenticatedContext('resident').firestore();
  await assertSucceeds(firestore.getDocs(firestore.query(firestore.collection(store,'alerts'),firestore.where('status','in',['active','published','monitoring','Active','Published','Monitoring']))));
  await assertFails(firestore.getDocs(firestore.query(firestore.collection(store,'alerts'),firestore.where('status','in',['expired','Expired']),firestore.where('publishedAt','!=',null))));
  await assertFails(firestore.getDoc(firestore.doc(store,'alerts/draft')));
 }finally{
  await env.cleanup();
  env=await initializeTestEnvironment({projectId:'demo-ligtas-tests',firestore:{rules:fs.readFileSync(path.join(root,'firestore.rules'),'utf8')}});
 }
});

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const validationCode = ts.transpileModule(readFileSync(require.resolve('../src/services/validation.ts'), 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
const validation = {}; vm.runInNewContext(validationCode,{exports:validation});
const alertFeed = {}; vm.runInNewContext(ts.transpileModule(readFileSync(require.resolve('../src/services/alertFeed.ts'),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports:alertFeed,require:()=>validation});
function load(relative, exportedNames) {
 const source = readFileSync(require.resolve(relative),'utf8')+'\nexport { '+exportedNames.join(',')+' };';
 const code = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText;
 const exports = {};
 vm.runInNewContext(code,{exports,require:name=>name==='react'?{createContext:()=>({})}:name.includes('alertFeed')?alertFeed:name.includes('validation')?validation:name.includes('firestoreMappers')?{timestampText:()=> 'Recently'}:{}});
 return exports;
}
test('LGU and barangay mobile alert feeds never show drafts',()=>{
 const {officialCanSeeAlert} = load('../src/contexts/OfficialAlertsContext.tsx',['officialCanSeeAlert']);
 for(const role of ['LGU_ADMIN','BARANGAY_OFFICIAL']) {
 assert.equal(officialCanSeeAlert({status:'draft'},{role}),false);
 assert.equal(officialCanSeeAlert({status:'published',coverageArea:'municipality'},{role}),true);
 }
});
test('mobile notification inbox excludes drafts and includes published alerts',()=>{
 const {notificationFromAlert} = load('../src/contexts/NotificationsContext.tsx',['notificationFromAlert']);
 const data={status:'draft',title:'Advisory',message:'Prepare supplies.',coverageArea:'municipality'};
 for(const role of ['RESIDENT','BARANGAY_OFFICIAL','LGU_ADMIN']) {
 const user={id:'user',role,barangayId:'barangay_dalig'};
 assert.equal(notificationFromAlert('draft',data,[],user),null);
 assert.ok(notificationFromAlert('draft',{...data,status:'published'},[],user));
 }
});

test('active emergency activation has one resident inbox item that can be marked read',()=>{
 const {emergencyNotification} = load('../src/contexts/NotificationsContext.tsx',['emergencyNotification']);
 const mode={active:true,revision:4,changedAtMillis:1794441600000};
 const user={id:'resident',role:'RESIDENT'};
 const item=emergencyNotification(mode,[],user);
 assert.equal(item.kind,'emergency'); assert.equal(item.read,false);
 assert.equal(emergencyNotification(mode,[item.id],user).read,true);
 assert.equal(emergencyNotification({...mode,active:false},[],user),null);
 assert.equal(emergencyNotification(mode,[],{...user,role:'BARANGAY_OFFICIAL'}),null);
});

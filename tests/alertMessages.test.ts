import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { alertInArea, isPublished } from '../src/services/validation';
import { alertCacheKey, filterCachedAlerts } from '../src/services/alertCache';

test('website messages reach resident alerts intact and follow published edits and withdrawal', async () => {
 const source=readFileSync(new URL('../src/services/alerts.ts',import.meta.url),'utf8');
 const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const exported:any={};let callback:Function=()=>{};let stopped=false;let visible:any[]=[];
 let data:any={status:'active',title:'Flood warning',message:'LGU message\n'+('Stay alert. '.repeat(100)),source:'LGU',severityLevel:'Critical',locationScope:{type:'barangay',barangayIds:['barangay_borol_1st']}};
 const record={id:'web-alert',data:()=>data,exists:()=>true};
 vm.runInNewContext(code,{exports:exported,require:(name:string)=>{
  if(name==='@react-native-async-storage/async-storage')return {getItem:async()=>null,setItem:async()=>undefined};
  if(name==='firebase/firestore')return {collection:()=>({}),query:()=>({}),where:()=>({}),doc:()=>({}),getDoc:async()=>record,onSnapshot:(_:any,options:any,cb?:Function)=>{callback=typeof options==='function'?options:cb!;return()=>{stopped=true;};}};
  if(name.includes('validation'))return {alertInArea,isPublished};
  if(name.includes('alertCache'))return {alertCacheKey,filterCachedAlerts};
  if(name.includes('firebase'))return {db:{}};
  throw new Error(name);
 }});
 const stop=exported.watchAlerts((items:any[])=>{visible=items;},()=>{},'barangay_borol_1st');
 const snapshot=()=>({docs:[record],metadata:{fromCache:false}});
 callback(snapshot());assert.equal(visible[0].description,data.message);assert.equal(visible[0].category,'Critical');
 assert.equal((await exported.getAlertDetails('web-alert')).description,data.message);
 data={...data,message:'Updated LGU instructions'};callback(snapshot());assert.equal(visible[0].description,data.message);
 data={...data,locationScope:{type:'barangay',barangayIds:['barangay_wawa']}};callback(snapshot());assert.equal(visible.length,0);
 data={...data,status:'draft'};callback(snapshot());assert.equal(visible.length,0);assert.equal(await exported.getAlertDetails('web-alert'),null);
 data={...data,status:'active',coverageArea:'municipality'};callback(snapshot());assert.equal(visible.length,1);
 data={...data,status:'resolved'};callback(snapshot());assert.equal(visible.length,0);
 stop();assert.equal(stopped,true);
});

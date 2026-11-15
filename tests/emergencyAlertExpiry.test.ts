import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import vm from 'node:vm';import ts from 'typescript';import * as validation from '../src/services/validation';
test('an open emergency feed drops expired and deactivated warnings without a new snapshot',()=>{
 let listener:any,refresh:any,stopCalled=false,visible:any[]=[];let now=Date.now();
 const exported:any={};const code=ts.transpileModule(readFileSync(new URL('../src/services/emergency.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
 const runtimeValidation={...validation,isPublished:(data:any)=>validation.isPublished(data,now)};
 vm.runInNewContext(code,{exports:exported,Date,console,require:(name:string)=>name==='firebase/firestore'?{collection:()=>null,query:()=>null,where:()=>null,onSnapshot:(_query:any,next:any)=>{listener=next;return()=>{stopCalled=true}}}:name.endsWith('/alerts')?{watchExpiry:(publish:any)=>{refresh=publish;return{refresh:publish,stop:()=>{}}}}:name.includes('validation')?runtimeValidation:name.includes('alertNavigation')?{canNavigateEvacuationAlert:()=>false}:name.includes('balagtasLocations')?{resolveBalagtasCoordinate:()=>null}:name.includes('firestoreMappers')?{timestampText:()=>''}:{db:{}}});
 const stop=exported.watchEmergencyAlerts((alerts:any[])=>{visible=alerts});const data={status:'published',priority:'Critical',title:'Flood warning',expiresAt:new Date(now+1000)};
 listener({docs:[{id:'a',data:()=>data}]});assert.equal(visible.length,1);now+=1000;refresh();assert.equal(visible.length,0);
 listener({docs:[{id:'a',data:()=>({...data,validityMode:'manual'})}]});assert.equal(visible.length,1);
 listener({docs:[{id:'a',data:()=>({...data,status:'deactivated'})}]});assert.equal(visible.length,0);stop();assert.equal(stopCalled,true);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as validation from '../src/services/validation';
import * as cache from '../src/services/alertCache';
import * as feed from '../src/services/alertFeed';

test('resident feed changes expiry in place, retains details, and removes deactivated records', () => {
  let now = Date.parse('2026-11-20T00:00:00Z');
  let snapshot: (value: any) => void = () => {};
  let expiry: () => void = () => {};
  let visible: any[] = [];
  const api: any = {};
  const code = ts.transpileModule(readFileSync(new URL('../src/services/alerts.ts',import.meta.url),'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
  class Clock extends Date { static now() { return now; } }
  vm.runInNewContext(code, {
    exports:api, Date:Clock, Intl, console,
    setTimeout:(callback:()=>void)=>{expiry=callback;return 1;}, clearTimeout:()=>{},
    require:(name:string)=> {
      if(name.includes('async-storage')) return {getItem:async()=>null,setItem:async()=>{}};
      if(name==='react-native') return {AppState:{addEventListener:()=>({remove:()=>{}})}};
      if(name==='firebase/firestore') return {collection:()=>null,doc:()=>null,query:()=>null,where:()=>null,onSnapshot:(_query:any,options:any,next:any)=>{snapshot=typeof options==='function'?options:next;return()=>{};}};
      if(name.includes('alertCache')) return cache;
      if(name.includes('alertFeed')) return feed;
      if(name.includes('validation')) return validation;
      if(name.includes('alertNavigation')) return {canNavigateEvacuationAlert:()=>false};
      return {db:{}};
    },
  });
  const stop = api.watchAlerts((items:any[])=>{visible=items;},()=>{},'barangay_santol');
  const base = {status:'published',title:'Advisory',message:'Instructions',coverageArea:'municipality',publishedAt:new Date(now)};
  const send = (records:any[]) => snapshot({metadata:{fromCache:false},docs:records.map((data,index)=>({id:String(index),data:()=>data}))});
  send([{...base,expiresAt:new Date(now+1000)},{...base,validityMode:'manual'}]);
  assert.equal(visible.length,2);
  now+=1000;
  expiry();
  assert.deepEqual(Array.from(visible,item=>item.status),['Active','Expired']);
  send([{...base,status:'expired',validityMode:'manual'},{...base,status:'deactivated'}]);
  assert.equal(visible.length,1);
  assert.equal(visible[0].status,'Expired');
  stop();
  api.watchAlertDetails('expired','barangay_santol',(details:any)=>{visible=details?[details]:[];},()=>{});
  snapshot({metadata:{fromCache:false},exists:()=>true,data:()=>({...base,status:'expired',validityMode:'manual'})});
  assert.equal(visible[0].status,'Expired');
});

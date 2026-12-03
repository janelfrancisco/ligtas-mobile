import * as reportOrder from '../src/services/reportOrder';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as presentation from '../src/services/reportPresentation';

test('public reports stay visible when resolved, retain their submission order, and disappear when rejected', () => {
  let next: (snapshot:any) => void = () => {};
  let visible:any[] = [];
  const api:any = {};
  const code = ts.transpileModule(readFileSync(new URL('../src/services/reports.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
  vm.runInNewContext(code, {
    exports:api, console, Date, Intl,
    require:(name:string)=>{
      if(name.includes('reportOrder'))return reportOrder;
      if(name==='firebase/firestore')return {collection:()=>null,query:()=>null,where:()=>null,onSnapshot:(_query:any,callback:any)=>{next=callback;return()=>{};}};
      if(name.includes('reportPresentation'))return presentation;
      if(name.includes('outbox'))return {registerOutboxHandler:()=>{}};
      if(name.includes('firestoreMappers'))return {timestampText:()=> 'Submitted date'};
      if(name.endsWith('/firebase'))return {auth:{currentUser:{uid:'owner'}},db:{}};
      return {};
    },
  });
  api.watchReportFeed((items:any[])=>{visible=items;});
  const first = {status:'Verified',verification:'Verified',type:'flood',createdAt:new Date('2026-11-20T01:00:00Z')};
  const second = {...first,createdAt:new Date('2026-11-19T01:00:00Z')};
  const send = (records:any[]) => next({docs:records.map((data,index)=>({id:String(index),data:()=>data}))});
  send([first,second]);
  assert.deepEqual(Array.from(visible,item=>item.id),['0','1']);
  send([{...first,status:'Resolved',verification:'Resolved',resolvedAt:new Date('2026-11-20T02:00:00Z')},second]);
  assert.deepEqual(Array.from(visible,item=>item.id),['0','1']);
  assert.equal(visible[0].verification,'Resolved');
  assert.match(visible[0].resolutionDate,/Nov 20, 2026/);
  assert.match(visible[0].resolutionDate,/10:00/);
  send([{...first,status:'Rejected'},second,{...first,status:'Invalid'}]);
  assert.deepEqual(Array.from(visible,item=>item.id),['1']);
});

test('terminal statuses override stale verification and missing resolution dates are not invented',()=>{
  assert.equal(presentation.reportReviewStatus({status:'Resolved',verification:'Verified'}),'Resolved');
  assert.equal(presentation.reportReviewStatus({status:'Verified',verification:'Resolved'}),'Resolved');
  assert.equal(presentation.reportReviewStatus({status:'Invalid',verification:'Verified'}),'Rejected');
  assert.equal(presentation.reportResolutionDate(null),undefined);
  assert.equal(presentation.reportResolutionDate('invalid'),undefined);
});

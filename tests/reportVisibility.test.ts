import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as reportOrder from '../src/services/reportOrder';
import * as presentation from '../src/services/reportPresentation';

test('the actual reports listener queries owner UID alongside assigned area and public reports, retaining every row newest first', () => {
  let next: (snapshot:any)=>void=()=>{}, source:any, result:any[]=[];
  const exported:any={};
  vm.runInNewContext(ts.transpileModule(readFileSync(new URL('../src/services/reports.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{
    exports:exported,require:(name:string)=>{
      if(name==='firebase/firestore') return {collection:()=> 'reports',where:(field:string,op:string,value:any)=>({field,op,value}),or:(...clauses:any[])=>({or:clauses}),query:(...parts:any[])=>parts,onSnapshot:(q:any,callback:any)=>{source=q;next=callback;return()=>{};}};
      if(name.includes('reportOrder'))return reportOrder;
      if(name.includes('reportPresentation'))return presentation;
      if(name.includes('validation'))return {reportPriority:()=> 'Normal'};
      if(name.includes('outbox'))return {registerOutboxHandler(){}};
      if(name.endsWith('/firebase'))return {auth:{currentUser:{uid:'bo'}},db:{}};
      return {};
    },
  });
  exported.watchReports((rows:any[])=>{result=rows;},()=>{},'borol_1st');
  assert.deepEqual(JSON.parse(JSON.stringify(source[1].or)),[
    {field:'barangayId',op:'==',value:'borol_1st'},
    {field:'reporterId',op:'==',value:'bo'},
    {field:'verification',op:'in',value:['Verified','Resolved']},
  ]);
  const records=[{id:'old',createdAt:{seconds:1},reporterId:'resident',status:'Pending',submittedByOfficial:true},
    {id:'new-own',createdAt:{_seconds:200},reporterId:'bo',status:'Pending',submittedByOfficial:false,barangayId:'borol_2nd'}];
  next({docs:records.map(record=>({id:record.id,data:()=>record}))});
  assert.deepEqual(Array.from(result,r=>r.id),['new-own','old']);
  assert.equal(result[0].reporterId,'bo');assert.equal(result[0].status,'Pending');
  assert.equal(result[1].submittedByOfficial,true);
});

test('BO tabs retain pending rows regardless of official flags and display own cross-area pending submissions', () => {
  const exported:any={};let tab='verify', cursor=0;const states:any[]=[];
  const jsx=(type:any,props:any)=>({type,props});
  const theme:any=new Proxy({}, {get:()=>theme});
  const own={id:'own',status:'Pending',submittedByOfficial:false,reporterId:'bo',barangayId:'borol_2nd'};
  const pending={id:'pending',status:'Pending',submittedByOfficial:true,condition:'Water Level: Knee',type:'Flooding',canReview:true};
  const panginay={...pending,id:'foreign',canReview:false,incidentBarangayName:'Panginay',reviewBlockReason:'Assigned to Panginay.'};
  const code=ts.transpileModule(readFileSync(new URL('../app/official/reports.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  vm.runInNewContext(code,{exports:exported,require:(name:string)=>{
    if(name==='expo-router')return {useFocusEffect:()=>{}};
    if(name==='react')return {useCallback:(fn:any)=>fn,useState:(initial:any)=>{const i=cursor++;if(!(i in states))states[i]=initial;return [initial==='verify'?tab:states[i],(value:any)=>{states[i]=value;}];}};
    if(name==='react/jsx-runtime')return {jsx,jsxs:jsx};
    if(name==='react-native')return {StyleSheet:{create:(x:any)=>x},Pressable:'Pressable',View:'View'};
    if(name==='react-native-safe-area-context')return {useSafeAreaInsets:()=>({top:0,bottom:0})};
    if(name.includes('OfficialReportsContext'))return {useOfficialReports:()=>({reports:[],pendingReports:[pending,panginay],ownReports:[own],feedReports:[],pendingLoading:false,pendingError:false})};
    if(name.includes('LanguageContext'))return {useLanguage:()=>({t:(s:string)=>s})};
    if(name==='@/theme')return {colors:theme,fontFamily:theme,radius:theme,spacing:theme,typography:theme};
    return {};
  }});
  const nodes=(node:any):any[]=>Array.isArray(node)?node.flatMap(nodes):node?.props?[node,...nodes(node.props.children)]:[];
  const render=()=>{cursor=0;return nodes(exported.default());};
  const pendingCard=render().find(node=>node.props.report?.id==='pending'&&node.props.onOpen);assert(pendingCard);
  pendingCard.props.onOpen();const review=render().find(node=>node.props.report?.id==='pending'&&node.props.onClose);assert(review);assert.equal(review.props.canReview,true);
  const detailsNodes=nodes(review.type(review.props));
  assert(detailsNodes.some(node=>node.props.children==='Verify Report Only'));
  assert(!detailsNodes.some(node=>node.props.reportId==='pending'),'official auto-verification flag must retain the existing server grouping restriction');
  const foreignCard=render().find(node=>node.props.report?.id==='foreign'&&node.props.onOpen);assert(foreignCard);
  const queueFields=nodes(foreignCard.type(foreignCard.props)).map(node=>node.props.children);
  assert(queueFields.some(value=>Array.isArray(value)&&value.includes('Panginay')));
  foreignCard.props.onOpen();
  const foreign=render().find(node=>node.props.report?.id==='foreign'&&node.props.onClose);assert(foreign);
  assert.equal(foreign.props.canReview,false);
  assert(!nodes(foreign.type(foreign.props)).some(node=>node.props.children==='Verify Report Only'));
  tab='mine';let rows=render();const card=rows.find(node=>node.props.report?.id==='own'&&node.props.onPress);assert(card);card.props.onPress();
  const details=render().find(node=>node.props.report?.id==='own'&&node.props.onClose);assert(details);assert.equal(details.props.canReview,false);
});

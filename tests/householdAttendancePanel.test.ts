import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';
import { isForegroundTransition } from '../src/services/accountActivity';
import { reportBarangayLabel } from '../src/services/reportPresentation';
import * as theme from '../src/theme';

function panel(load: () => Promise<unknown>, saved: string | null = null) {
  const state: any[] = [], cleanups: (() => void)[] = [];
  let cursor = 0, mounted = false, calls = 0, removed = 0;
  let network: (value: any) => void = () => {}, app: (value: string) => void = () => {}, centers: (value: any[]) => void = () => {};
  const jsx = (type: unknown, props: any) => ({type, props});
  const exported: any = {};
  const source = ts.transpileModule(readFileSync(new URL('../src/components/household/HouseholdAttendancePanel.tsx', import.meta.url), 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  const imports: Record<string, any> = {
    react: {useState:(value:any)=>{const i=cursor++;if(!(i in state))state[i]=value;return [state[i],(next:any)=>{state[i]=typeof next==='function'?next(state[i]):next;}];},useEffect:(fn:()=>()=>void)=>{if(!mounted)cleanups.push(fn());}},
    'react/jsx-runtime':{jsx,jsxs:jsx,Fragment:'Fragment'},
    'react-native':{Pressable:'Pressable',View:'View',StyleSheet:{create:(value:unknown)=>value},AppState:{currentState:'active',addEventListener:(_:string,next:typeof app)=>{app=next;return {remove(){}};}}},
    'expo-network':{addNetworkStateListener:(next:typeof network)=>{network=next;return {remove(){}};}},
    '@react-native-async-storage/async-storage':{__esModule:true,default:{getItem:async()=>saved,setItem:async()=>{},removeItem:async()=>{removed++;}}},
    './MemberAttendanceRow':{MemberAttendanceRow:'MemberAttendanceRow'},
    '@/components/common/LocalizedText':{LocalizedText:'Text'},'@/components/cards/BaseCard':{BaseCard:'Card'},
    '@/contexts/AuthContext':{useAuth:()=>({user:{id:'resident'}})},
    '@/services/backendOperation':{backendOperation:()=>{calls++;return load();}},
    '@/services/operationalCache':{watchAttendanceCenters:(next:typeof centers)=>{centers=next;return ()=>{};}},
    '@/services/accountActivity':{isForegroundTransition},
    '@/services/reportPresentation':{reportBarangayLabel},
    '@/theme':theme,
  };
  vm.runInNewContext(source,{exports:exported,require:(name:string)=>{assert(name in imports,name);return imports[name];}});
  const flatten=(node:any):any[]=>Array.isArray(node)?node.flatMap(flatten):node?.props?[node,...flatten(node.props.children)]:[];
  const render=()=>{cursor=0;const nodes=flatten(exported.HouseholdAttendancePanel({householdId:'h1'}));mounted=true;return nodes;};
  render();
  return {render,network:(value:any)=>network(value),app:(value:string)=>app(value),centers:(value:any[])=>centers(value),calls:()=>calls,removed:()=>removed,dispose:()=>cleanups.forEach(fn=>fn?.())};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const roster={id:'h1',displayId:'HH-00001',name:'Sample household',head:'Member One',barangayId:'barangay_borol_1st',checkedInCount:1,totalMembers:3,members:[{id:'one',name:'Member One',status:'Checked In',centerName:'Center A',checkedInAt:100,checkedOutAt:null,history:[]},{id:'two',name:'Member Two',status:'Checked Out',centerName:'Center B',checkedInAt:50,checkedOutAt:90,history:[]},{id:'three',name:'Member Three',status:'Not Checked In',centerName:null,checkedInAt:null,checkedOutAt:null,history:[]}]};

test('household attendance renders independent member states and refreshes only on real reconnect, foreground or occupancy changes',async()=>{
  const view=panel(async()=>roster);await flush();
  const text=JSON.stringify(view.render());
  for(const expected of ['Member One','Member Two','Not Checked In','Center A','Center B','HH-00001','Borol 1st'])assert(text.includes(expected));
  assert(!text.includes('barangay_borol_1st'));
  assert(view.render().filter(node=>node.type==='MemberAttendanceRow').every(node=>!node.props.onCheckout));
  view.network({isConnected:true});await flush();const connected=view.calls();
  view.network({isConnected:true});view.app('active');view.centers([{id:'a',occupied:1}]);view.centers([{id:'a',occupied:1}]);await flush();assert.equal(view.calls(),connected);
  view.network({isConnected:false});view.network({isConnected:true});await flush();assert.equal(view.calls(),connected+1);
  view.app('background');view.app('active');await flush();assert.equal(view.calls(),connected+2);
  view.centers([{id:'a',occupied:2}]);await flush();assert.equal(view.calls(),connected+3);
  view.centers([{id:'a',occupied:2,attendanceRevision:'next-transaction'}]);await flush();assert.equal(view.calls(),connected+4);
  view.centers([{id:'a',occupied:2,attendanceRevision:'next-transaction'}]);await flush();assert.equal(view.calls(),connected+4);
  view.dispose();view.network({isConnected:false});view.network({isConnected:true});await flush();assert.equal(view.calls(),connected+4);
});

test('a rejected household access request clears cached private attendance rather than restoring it',async()=>{
  const view=panel(async()=>{throw Object.assign(new Error('Forbidden'),{status:403});},JSON.stringify(roster));await flush();
  assert.equal(view.removed(),1);
  assert(!view.render().some(node=>node.props.member?.name==='Member One'));
  view.dispose();
});

test('the existing center subscription carries transaction changes even when occupancy stays the same',()=>{
 let publish:(snapshot:any)=>void=()=>{},subscriptions=0;const updates:any[][]=[];
 const exported:any={};
 const source=ts.transpileModule(readFileSync(new URL('../src/services/mapData.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 vm.runInNewContext(source,{exports:exported,setInterval:()=>0,clearInterval:()=>{},require:(name:string)=>{
  if(name==='firebase/firestore')return {collection(){},onSnapshot:(_:any,options:any,next:typeof publish)=>{subscriptions++;publish=next;return ()=>{};}};
  if(name==='@/services/evacuationCenterMetrics')return {evacuationCenterStatus:()=> 'OPEN',availableCenterSpace:()=>9,centerAvailabilityRank:()=>0};
  if(name==='@/services/reportPresentation')return {reportBarangayLabel:(value:string)=>value};
  if(name==='./backendOperation')return {backendOperation:async()=>[{id:'a',confirmed:1,available:9,state:'matched'}]};
  return {};
 }});
 exported.watchEvacuationCenters((centers:any[])=>updates.push(centers));
 const data={occupied:1,capacity:10,name:'Center',latitude:14.8187,longitude:120.9054,lastAttendanceId:'first',updatedAt:{seconds:100,nanoseconds:0}};
 const emit=()=>publish({metadata:{fromCache:false},docs:[{id:'a',data:()=>data}]});
 emit();data.lastAttendanceId='second';data.updatedAt={seconds:100,nanoseconds:1000000};emit();
 assert.equal(subscriptions,1);assert.equal(updates[0][0].occupied,updates[1][0].occupied);
 assert.notEqual(updates[0][0].attendanceRevision,updates[1][0].attendanceRevision);
});

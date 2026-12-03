const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');

test('map selection uses live or offline center data without effect-based state resets',()=>{
  const state=[],effects=[];let cursor=0,centers,roads;
  const api={};
  const source=fs.readFileSync(require('node:path').join(__dirname,'../app/(tabs)/map.tsx'),'utf8');
  const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
  const components=new Proxy({}, {get:(_,key)=>String(key)});
  const colors=new Proxy({}, {get:()=>new Proxy({}, {get:()=> '#123456'})});
  vm.runInNewContext(code,{exports:api,require:name=>{
    if(name==='react')return {useState:initial=>{const i=cursor++;if(!(i in state))state[i]=initial;return [state[i],value=>{state[i]=typeof value==='function'?value(state[i]):value;}];},useEffect:fn=>{if(!effects.length)effects.push(fn);},useMemo:fn=>fn()};
    if(name==='react/jsx-runtime')return require(name);
    if(name==='react-native')return {StyleSheet:{create:value=>value},View:'View',ScrollView:'ScrollView',Pressable:'Pressable',Alert:{alert:()=>{}}};
    if(name==='@/services/mapData')return {watchEvacuationCenters:next=>{centers=next;return()=>{};},watchRoads:next=>{roads=next;return()=>{};}};
    if(name==='@/hooks/useDeviceLocation')return {useDeviceLocation:()=>({location:null,status:'offline'})};
    if(name==='@/contexts/LanguageContext')return {useLanguage:()=>({t:value=>value})};
    if(name==='@/theme')return {colors,fontFamily:{},spacing:{},typography:{styles:{}}};
    return components;
  }});
  const render=()=>{cursor=0;return api.default();};
  function find(node,type){if(!node||typeof node!=='object')return null;if(node.type===type)return node;for(const child of [node.props?.children].flat(Infinity)){const match=find(child,type);if(match)return match;}return null;}
  let tree=render();effects[0]();
  const original={id:'center',name:'Original center',occupied:1};
  centers([original]);roads([{id:'road',name:'Road'}]);tree=render();
  find(tree,'BalagtasStreetMap').props.onCenter('center');tree=render();
  assert.equal(find(tree,'EvacuationCenterDetails').props.center.name,'Original center');
  centers([{...original,name:'Updated cached center',occupied:2}]);tree=render();
  assert.equal(find(tree,'EvacuationCenterDetails').props.center.occupied,2);
  assert.equal(find(tree,'EvacuationCenterDetails').props.center.name,'Updated cached center');
  find(tree,'BalagtasStreetMap').props.onRoad('road');tree=render();
  assert.equal(find(tree,'EvacuationCenterDetails'),null);
  assert.equal(find(tree,'RoadDetails').props.road.id,'road');
  find(tree,'BalagtasStreetMap').props.onCenter('center');tree=render();
  assert.equal(find(tree,'RoadDetails'),null);
  centers([]);tree=render();
  assert.equal(find(tree,'EvacuationCenterDetails'),null);
  assert.equal(find(tree,'MapBottomSheet').props.isDetail,false);
});

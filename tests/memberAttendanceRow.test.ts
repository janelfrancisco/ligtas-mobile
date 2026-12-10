import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

test('each stable member owns its history expansion and checkout callback without mixing another member history',()=>{
  const states=new Map<string,boolean>();let current='one';const calls:string[]=[];
  const jsx=(type:any,props:any)=>({type,props}),out:any={};
  vm.runInNewContext(ts.transpileModule(readFileSync(new URL('../src/components/household/MemberAttendanceRow.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,{
    exports:out,require:(name:string)=>{
      if(name==='react')return {useState:()=>[states.get(current)??false,(fn:any)=>states.set(current,fn(states.get(current)??false))]};
      if(name==='react/jsx-runtime')return {jsx,jsxs:jsx};
      if(name==='react-native')return {View:'View',Pressable:'Pressable',StyleSheet:{create:(x:any)=>x}};
      if(name.includes('LocalizedText'))return {LocalizedText:'Text'};
      if(name==='@/theme')return {colors:{text:{},border:{},neutral:{},background:{}},fontFamily:{},radius:{},spacing:{}};
      return {};
    },
  });
  const one={id:'one',name:'Maria',status:'Checked In',centerName:'Center A',checkedInAt:100,checkedOutAt:null,history:[{recordId:'original',centerId:'a',centerName:'Maria history',checkedInAt:100,checkedOutAt:null,active:true}]};
  const two={...one,id:'two',name:'Juan',history:[{...one.history[0],centerName:'Juan history'}]};
  const nodes=(n:any):any[]=>Array.isArray(n)?n.flatMap(nodes):n?.props?[n,...nodes(n.props.children)]:[];
  const render=(member:any,extra:any={})=>{current=member.id;return nodes(out.MemberAttendanceRow({member,onCheckout:member.id==='one'?()=>calls.push(member.id):undefined,...extra}));};
  let rows=render(one);assert(!JSON.stringify(rows).includes('Maria history'));
  rows.find(n=>n.props.accessibilityLabel==='Attendance history for Maria').props.onPress();
  rows=render(one);assert(JSON.stringify(rows).includes('Maria history'));assert(!JSON.stringify(rows).includes('Juan history'));
  rows.find(n=>n.props.accessibilityLabel==='Check out Maria').props.onPress();assert.deepEqual(calls,['one']);
  const compactRows=render(one,{compact:true,selectable:true,selected:true,onToggle:()=>calls.push('selected')});
  const checkbox=compactRows.find(n=>n.props.accessibilityRole==='checkbox');
  assert.equal(checkbox.props.accessibilityState.checked,true);
  checkbox.props.onPress();
  assert(calls.includes('selected'));
  assert(!JSON.stringify(compactRows).includes('Current center:'));
  assert(JSON.stringify(compactRows).includes('Checked in at'));
  assert(compactRows.some(n=>n.props.accessibilityLabel==='Attendance history for Maria'));
  const unavailable=render(two,{compact:true,selectable:false});
  assert.equal(unavailable.find(n=>n.props.accessibilityRole==='checkbox').props.disabled,true);
  rows=render(two);assert(!JSON.stringify(rows).includes('Juan history'));assert(!rows.some(n=>n.props.accessibilityLabel==='Check out Juan'));
});

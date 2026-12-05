import test from 'node:test';
import assert from 'node:assert/strict';
import {withFloodGroups} from '../src/services/floodOverlap';
import {buildMobileMapDocument} from '../src/services/mobileMapDocument';
import vm from 'node:vm';
test('mobile overlap groups retain individual reports and never include resolved or distant coordinates',()=>{
 const base={name:'Flood report',status:'FLOODED',segments:[],latitude:14.8187,longitude:120.9054};
 const roads=[{...base,id:'one'},{...base,id:'two',latitude:14.818701},{...base,id:'history',reviewStatus:'Resolved'},{...base,id:'far',latitude:14.82}];
 const result=withFloodGroups({roads,centers:[],tab:'roads',currentLocation:null});assert.equal(result.floodGroups.length,1);assert.deepEqual(result.floodGroups[0].reports.map(item=>item.id),['one','two']);assert.equal(result.roads.length,3);assert.equal(roads.length,4);
});
test('the generated map script parses and retains independent report buttons without duplicate grouped pins',()=>{
 const html=buildMobileMapDocument([{latitude:14.8,longitude:120.9},{latitude:14.9,longitude:120.9},{latitude:14.8,longitude:121}]);
 const script=html.slice(html.lastIndexOf('<script>')+8,html.lastIndexOf('</script>'));
 assert.doesNotThrow(()=>new vm.Script(script));assert.match(script,/if\(groupedFloodIds.has\(road.id\)\)return/);assert.match(script,/Open report/);
});

test('mobile consolidated popup exposes every active report and opens its original individual record',()=>{
 const html=buildMobileMapDocument([{latitude:14.8,longitude:120.9},{latitude:14.9,longitude:120.9},{latitude:14.8,longitude:121}]);
 const update=html.slice(html.indexOf('const records=L.layerGroup()'),html.indexOf('window.clearSelection='));
 const nodes:any[]=[],pins:any[]=[],circles:any[]=[],messages:any[]=[],lines:any[]=[];
 const window:any={};
 const layer=(target:any[]=[])=>{const item:any={addTo:()=>item,bindTooltip:()=>item,on:(name:string,callback:()=>void)=>{item[name]=callback;return item;},setStyle:()=>item,bindPopup:(popup:any,options:any)=>{item.popup=popup;item.popupOptions=options;return item;}};target.push(item);return item;};
 vm.runInNewContext(update,{window,map:{getSize:()=>({x:320,y:360}),closePopup:()=>undefined},send:(value:any)=>messages.push(value),document:{createElement:(tag:string)=>{const node:any={tag,children:[],attrs:{},appendChild:(child:any)=>node.children.push(child),setAttribute:(key:string,value:string)=>{node.attrs[key]=value;}};nodes.push(node);return node;}},L:{layerGroup:()=>({addTo(){return this;},clearLayers(){pins.length=lines.length=circles.length=0;}}),divIcon:(value:any)=>value,marker:(position:any)=>Object.assign(layer(pins),{position}),polyline:(path:any,options:any)=>Object.assign(layer(lines),{path,options}),circleMarker:()=>layer(circles),latLngBounds:(value:any)=>value}});
 const base={name:'Flood report',status:'FLOODED',segments:[],latitude:14.8187,longitude:120.9054,barangay:'Wawa',waterLevel:'Knee Deep',reviewStatus:'Verified',reportedAt:'Dec 1, 2026'};
 const shared={latitude:14.8232,longitude:120.9054};
 const first={...base,id:'one',reportId:'RP-00001',reporter:'First Reporter',photos:['https://example.com/photo.jpg'],floodPaths:[[[base.latitude,base.longitude],[shared.latitude,shared.longitude]]] as [number,number][][]};
 const second={...base,id:'two',latitude:14.818701,reportId:'RP-00002',reporter:'Second Reporter',floodPaths:[[[14.818701,base.longitude],[shared.latitude,shared.longitude]]] as [number,number][][]};
 const third={...first,id:'three',reportId:'RP-00003',createdAt:500,reportedAt:'Dec 4, 2026',waterLevel:'Chest Deep'};
 const data=withFloodGroups({roads:[first,second,third,{...base,id:'resolved',reviewStatus:'Resolved'}],centers:[],tab:'roads',currentLocation:null});
 window.updateMap(data);
 assert.equal(pins.length,1);assert.equal(circles.length,0);
 assert.deepEqual(Array.from(pins[0].position),[(base.latitude+shared.latitude)/2,base.longitude]);
 assert.equal(lines.length,1);assert.deepEqual(Array.from(lines[0].path[0].at(-1)),[shared.latitude,shared.longitude]);
 assert.equal(lines[0].popup,pins[0].popup);
 assert(lines.every(line=>line.options.color==='#0284c7'));
 assert.equal(second.latitude,14.818701);assert.equal(data.floodGroups[0].reports.length,3);assert.match(pins[0].popup.children[0].children[1].textContent,/3 active reports/);
 assert.equal(nodes.filter(node=>node.tag==='img').length,0);
 assert(nodes.some(node=>node.tag==='p'&&node.textContent.includes('Highest reported water level: Chest Deep')));
 assert(nodes.some(node=>node.tag==='details'&&node.open));
 assert(pins[0].popupOptions.maxHeight < 200);
 pins[0].click();lines[0].click();
 const buttons=nodes.filter(node=>node.tag==='button');assert.equal(buttons.length,3);buttons.forEach(button=>button.onclick());
 assert.deepEqual(buttons.map(button=>button.attrs['aria-label']),['Open report RP-00003','Open report RP-00001','Open report RP-00002']);
 assert.deepEqual(messages.map(value=>value.id),['three','one','two']);
 window.updateMap(data);
 assert.equal(pins.length,1);assert.equal(lines.length,1);
});

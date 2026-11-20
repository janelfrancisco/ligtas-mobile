import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkinCenterDirectory,centerDistanceKm} from '../src/services/checkinCenterDirectory';
import type {EvacuationCenter} from '../src/components/map/EvacuationCenterCard';
const center=(id:string,barangay:string,latitude?:number,longitude?:number,status:EvacuationCenter['status']='OPEN'):EvacuationCenter=>({id,name:id,barangay,latitude,longitude,status,occupied:2,capacity:10,occupancy:'2/10',description:'',address:'Balagtas'});
const origin={latitude:14.82,longitude:120.91};
test('assigned barangay comes first, other located centers follow by GPS distance, missing coordinates remain last',()=>{
 const entries=[center('Far','Wawa',14.85,120.94),center('Missing','Longos'),center('Own','Santol',14.86,120.94),center('Near','Longos',14.8201,120.9101)];
 assert.deepEqual(checkinCenterDirectory(entries,'barangay_santol',origin).map(item=>item.center.id),['Own','Near','Far','Missing']);
 assert.deepEqual(entries.map(item=>item.id),['Far','Missing','Own','Near']);
 assert.equal(checkinCenterDirectory(entries,'barangay_santol',origin)[1].group,1);
 assert.equal(checkinCenterDirectory(entries,'barangay_santol',origin).at(-1)?.distanceKm,null);
});
test('no GPS or permission uses barangay priority and deterministic name ordering without hiding centers',()=>{
 const entries=[center('Zed','Borol 1st'),center('Alpha','Wawa'),center('Beta','Barangay Borol First')];
 assert.deepEqual(checkinCenterDirectory(entries,'barangay_borol_1st').map(item=>item.center.id),['Beta','Zed','Alpha']);
 assert.deepEqual(checkinCenterDirectory(entries,null).map(item=>item.center.id),['Alpha','Beta','Zed']);
 assert.deepEqual(checkinCenterDirectory(entries,'barangay_borol_1st',{latitude:NaN,longitude:120}).map(item=>item.center.id),['Beta','Zed','Alpha']);
});
test('search covers names and barangays; full/unavailable centers remain listed and distances are never fabricated',()=>{
 const entries=[center('Wawa Hall','Wawa',undefined,undefined,'FULL'),center('Santol School','Santol',14.82,120.91,'UNAVAILABLE')];
 assert.equal(checkinCenterDirectory(entries,'barangay_santol',null,' wawa ').length,1);
 assert.equal(checkinCenterDirectory(entries,'barangay_santol',null,'school')[0].center.status,'UNAVAILABLE');
 assert.equal(checkinCenterDirectory(entries).length,2);
 assert.equal(centerDistanceKm(origin,{latitude:999,longitude:120.91}),null);
 assert.equal(centerDistanceKm(null,origin),null);
 assert.equal(centerDistanceKm(origin,origin),0);
 assert.ok(centerDistanceKm(origin,{latitude:14.83,longitude:120.91})!>1);
});

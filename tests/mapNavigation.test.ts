import {test} from 'node:test';
import assert from 'node:assert/strict';
import {directDistanceMeters, mapDirectionsUrl, nearestAvailableEvacuationCenter} from '../src/services/mapNavigation';
import type { EvacuationCenter } from '../src/components/map/EvacuationCenterCard';
test('directions use the saved pin ahead of a conflicting address', () => {
 const url=new URL(mapDirectionsUrl({latitude:14.8181,longitude:120.9047,address:'Another location'}));
 assert.equal(url.searchParams.get('api'),'1');
 assert.equal(url.searchParams.get('destination'),'14.8181,120.9047');
 assert.equal(url.searchParams.get('travelmode'),'driving');
});
test('missing or invalid coordinates use an encoded local address', () => {
 for(const latitude of [undefined,NaN,100]) {
  const url=new URL(mapDirectionsUrl({latitude,longitude:120.9,address:'A & B Street',name:'Evac Center'}));
  assert.equal(url.searchParams.get('destination'),'A & B Street, Evac Center, Balagtas, Bulacan, Philippines');
  assert.equal(url.searchParams.get('travelmode'),'driving');
 }
});

test('directions include the actual device origin when available', () => {
 const url=new URL(mapDirectionsUrl({latitude:14.82,longitude:120.91},{latitude:14.8,longitude:120.9}));
 assert.equal(url.searchParams.get('origin'),'14.8,120.9');
 assert.equal(url.searchParams.get('destination'),'14.82,120.91');
});

function center(overrides: Partial<EvacuationCenter> = {}): EvacuationCenter {
 return {id:'center',name:'Evacuation Center',occupancy:'10/100',status:'OPEN',occupied:10,capacity:100,availableSpace:90,
  description:'',address:'Balagtas, Bulacan',latitude:14.81,longitude:120.91,...overrides};
}

test('nearest-center selection uses valid open locations with available capacity only', () => {
 const origin={latitude:14.8,longitude:120.9};
 const nearest=center({id:'nearest',latitude:14.801,longitude:120.901});
 const result=nearestAvailableEvacuationCenter(origin,[
  center({id:'closed',status:'CLOSED',latitude:14.8001,longitude:120.9001}),
  center({id:'full',status:'FULL',availableSpace:0,occupied:100,latitude:14.8002,longitude:120.9002}),
  center({id:'bad-coordinates',latitude:95}),
  center({id:'unavailable',status:'UNAVAILABLE'}),
  nearest,
  center({id:'farther',latitude:14.82,longitude:120.92}),
 ]);
 assert.equal(result?.center.id,'nearest');
 assert.ok(result?.directDistanceMeters && result.directDistanceMeters > 0);
 assert.equal(directDistanceMeters(origin,{latitude:origin.latitude,longitude:origin.longitude}),0);
});

test('nearest-center selection never claims a destination without a real origin', () => {
 assert.equal(nearestAvailableEvacuationCenter({latitude:91,longitude:120.9},[center()]),null);
});

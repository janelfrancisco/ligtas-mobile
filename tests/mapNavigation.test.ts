import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mapDirectionsUrl} from '../src/services/mapNavigation';
test('directions use the saved pin ahead of a conflicting address', () => {
 const url=new URL(mapDirectionsUrl({latitude:14.8181,longitude:120.9047,address:'Another location'}));
 assert.equal(url.searchParams.get('api'),'1');
 assert.equal(url.searchParams.get('destination'),'14.8181,120.9047');
});
test('missing or invalid coordinates use an encoded local address', () => {
 for(const latitude of [undefined,NaN,100]) {
  const url=new URL(mapDirectionsUrl({latitude,longitude:120.9,address:'A & B Street',name:'Evac Center'}));
  assert.equal(url.searchParams.get('destination'),'A & B Street, Evac Center, Balagtas, Bulacan, Philippines');
  assert.equal(url.searchParams.size,2);
 }
});

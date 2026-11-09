import { test } from 'node:test';
import assert from 'node:assert/strict';
import { connectedRoadExtent } from '../src/services/reportRoadRouting';
const a={latitude:14.8187,longitude:120.9054};
const corner={latitude:14.8192,longitude:120.9054};
const turn={latitude:14.8192,longitude:120.9059};
const b={latitude:14.8197,longitude:120.9059};
test('longer A/B stretches retain bends across connected road records',()=>{
 const roads=[{coordinates:[a,corner]},{coordinates:[corner,turn]},{coordinates:[turn,b]}];
 const path=connectedRoadExtent(a,b,roads)!;assert.deepEqual(path,[a,corner,turn,b]);
 assert.deepEqual(connectedRoadExtent(b,a,roads),[b,turn,corner,a]);
});
test('disconnected streets do not gain an invented connecting curve',()=>{
 assert.equal(connectedRoadExtent(a,b,[{coordinates:[a,corner]},{coordinates:[turn,b]}]),null);
 assert.equal(connectedRoadExtent(a,b,[]),null);
});
test('pins partway along one segment keep their selected limits',()=>{
 const end={latitude:a.latitude+0.0002,longitude:a.longitude};
 const start={latitude:a.latitude+0.0001,longitude:a.longitude};
 assert.deepEqual(connectedRoadExtent(start,end,[{coordinates:[a,corner]}]),[start,end]);
});

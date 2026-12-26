import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {useGables84} from '../src/engine/garageGables84.js';

const shed=(over={})=>({i:1,c:'garage',yg:0,h:3,rise:2,f:[0,0,0,0],r:'roofSlate',
  p:[[0,0],[0,6],[4,6],[4,0]],rf:{m:'mansard',e:[],k:[[[[1.945,.1],[2.055,.1],[2.055,5.9],[1.945,5.9]],[]]]},...over});

test('a ridge from end to end gives a gable with the eave and ridge of the scan',()=>{
  const b=shed();
  assert.deepEqual(useGables84([b]),[1]);
  const y=b.roofMesh53.v.map(v=>v[2]);
  assert.ok(Math.abs(Math.max(...y)-5)<.02&&Math.abs(Math.min(...y)-3)<.05);
  // The peak lies on the end walls, not half a metre inside.
  assert.ok(b.roofMesh53.v.some(v=>v[2]>4.95&&v[1]<.02)&&b.roofMesh53.v.some(v=>v[2]>4.95&&v[1]>5.98));
  assert.equal(b.h,3);
});

test('hips, level roofs and the house seen with a hip stay',()=>{
  const hip=shed();hip.rf.k[0][0]=[[1.945,2],[2.055,2],[2.055,4],[1.945,4]];
  assert.deepEqual(useGables84([hip,shed({i:2049}),shed({rf:{m:'flat'}}),shed({roof77:{}})]),[]);
});

test('the step runs before the garages',()=>{
  const s=readFileSync('src/main.js','utf8');
  assert.ok(s.indexOf('useGables84(buildings3d)')<s.indexOf('useGarages78(buildings3d)')&&s.includes('useGables84(buildings3d)'));
});

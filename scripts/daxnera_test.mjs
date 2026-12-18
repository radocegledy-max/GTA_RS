import {createCivicBuilding, civicTops} from '../src/engine/landmarks.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {fitFronts} from '../src/engine/photoGeometry.js';
import * as THREE from 'three';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';

const read = name => JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const dem = new DemField(read('rimavska-sobota-dem'));
const mats = new Proxy({}, {get:(t,name)=>t[name]??=new THREE.MeshStandardMaterial({name})});
const colliders = [];
const dk = createCivicBuilding(2166,dem,mats,civicTops[2166],colliders);
const box = new THREE.Box3().setFromObject(dk,true);
let details = 0;
dk.traverse(o=>{
  if(!o.isInstancedMesh)return;
  details+=o.count;
  assert([...o.instanceMatrix.array].every(Number.isFinite));
});
assert.ok(details>300);
assert.ok(Math.abs(box.max.y-dk.position.y-25)<.01);
assert.equal(colliders.filter(c=>c.type==='obox').length,1);

const data = read('rs-buildings-3d'), scan = read('rs-scan-facades');
useMeasuredHeights(data,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const b = data.find(q=>q.i===2119);
const scans = fitFronts(data,scan,()=>{});
let polys = 0;
const points = [];
const collect = {
  addQuad(k,a,b,c,d){points.push(a,b,c,d)},
  addTri(k,a,b,c){points.push(a,b,c)}
};
buildLoD3Buildings([{...b,s:null}],dem,mats,collect,{addPolygon(){polys++}},scans);
assert.equal(polys,1);
assert.ok(points.flat().every(Number.isFinite));
const top=Math.max(...points.map(p=>p[1]))-b.yg-.14;
assert.ok(Math.abs(top-38.1)<.001);

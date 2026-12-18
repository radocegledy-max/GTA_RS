// Run from the repository root with node scripts/sobotka_warehouse_test.mjs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import west from '../src/data/sobotka.json' with {type:'json'};
import {addSobotka} from '../src/engine/sobotka.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const id=6534;
assert.equal(west.find(b=>b.i===6098).ref,'osm/789938329');
assert.equal(west.find(b=>b.i===6533).ref,'osm/789938345');
assert.equal(new Set(west.map(b=>b.i)).size,west.length);
const plan=west.find(b=>b.i===id);
assert.equal(plan.ref,'ortho/GKU-NLC-2024/Sobotka-2885');
assert.equal(plan.p.length,4);
const [a,b,c]=plan.p;
assert.ok(Math.abs(Math.hypot(a[0]-b[0],a[1]-b[1])-49.72)<.05);
assert.ok(Math.abs(Math.hypot(c[0]-b[0],c[1]-b[1])-13.62)<.05);
const parcels=['852422_2885/17.C','852422_2885/5.C'];
assert.deepEqual(read('rs-building-parcels')[id],parcels);
assert.deepEqual(read('rs-parcels').filter(p=>p.buildings.includes(id)).map(p=>p.id).sort(),parcels);

const models=[],raw=read('rimavska-sobota-osm').buildings;
const dem=new DemField(read('rimavska-sobota-dem'));
const survey=read('rs-bu');
addSobotka(models,raw,dem);
addSobotka(models,raw,dem);
assert.equal(models.filter(b=>b.i===id).length,1);
assert.deepEqual(raw[id].p,plan.p);
assert.equal(raw[id].t,'industrial');
useMeasuredHeights(models,survey,{});
const hall=models.find(b=>b.i===id);
assert.equal(survey[id],undefined);
assert.equal(hall.h,plan.proxyEave);
assert.ok(!hall.calibrated && !hall.zbgis && !hall.estimate);
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const colliders=[];
let roofArea=0;
const builder={
  addPanel(){},
  addQuad(){},
  addTri(material,p,q,r){
    if(material!=='roofFlatWhite')return;
    assert.ok([...p,...q,...r].every(Number.isFinite));
    roofArea+=Math.abs((q[0]-p[0])*(r[2]-p[2])-(q[2]-p[2])*(r[0]-p[0]))/2;
  }
};
buildLoD3Buildings([hall],dem,mats,builder,{addPolygon:p=>colliders.push(p)});
assert.deepEqual(colliders[0],plan.p);
assert.ok(Math.abs(roofArea-677)<1);
console.log('Sobôtka: RS_6534 roof',roofArea.toFixed(1),'m², unmeasured height, both parcel links and collider OK');

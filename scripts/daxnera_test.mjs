import {createCivicBuilding, civicTops} from '../src/engine/landmarks.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {fitFronts} from '../src/engine/photoGeometry.js';
import * as THREE from 'three';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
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
assert.equal(civicTops[2166],20.25);
assert.ok(Math.abs(box.max.y-dk.position.y-20.25)<.01);
// Main volume and the north hall that steps 4 m out of it.
assert.equal(colliders.filter(c=>c.type==='obox').length,2);
// The atrium between the wings is open to the sky.
{
  dk.updateMatrixWorld(true);
  const from=dk.localToWorld(new THREE.Vector3(10,60,-5)),hit=new THREE.Raycaster(from,new THREE.Vector3(0,-1,0)).intersectObject(dk,true);
  assert.equal(hit.length,0);
}

const data = read('rs-buildings-3d'), scan = read('rs-scan-facades');
useMeasuredHeights(data,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const b = data.find(q=>q.i===2119);
const scans = fitFronts(data,scan,()=>{});
let polys = 0;
const points = [],solid = [];
const collect = {
  addQuad(k,a,b,c,d){points.push(a,b,c,d);if(k!=='anthraciteMetal')solid.push(a,b,c,d)},
  addTri(k,a,b,c){points.push(a,b,c);if(k!=='anthraciteMetal')solid.push(a,b,c)}
};
buildLoD3Buildings([{...b,s:null}],dem,mats,collect,{addPolygon(){polys++}},scans);
assert.equal(polys,1);
assert.ok(points.flat().every(Number.isFinite));
const top=Math.max(...points.map(p=>p[1]))-b.yg-.14;
assert.ok(Math.abs(top-38.1)<.001);

assert.ok(Math.abs(Math.max(...solid.map(p=>p[1]))-b.yg-.14-33.4)<.001);
assert.equal(b.surveyRidge,38.1);
assert.equal(b.h+b.rise,b.surveyRidge);

// Keep the two offset SRF1 profiles distinct. In particular, treating
// the highest point in the full cloud as the top of a verified wall
// would add an extra storey to both buildings.
const file=p=>readFileSync(new URL('../public/'+p,import.meta.url));
function scanTile(tile,inspect){
  const [bx,bz]=read('rs-wall-alignment').registration.bias;
  const data=gunzipSync(file('scan-tiles/t_'+tile+'.srf.gz'));
  assert.equal(data.toString('ascii',0,4),'SRF1');
  const size=data.readUInt32LE(4);
  const [X,Y,Z]=[0,1,2].map(j=>{
    const origin=data.readFloatLE(8+j*4),f=data.readFloatLE(20+j*4)/65535;
    let val=0;
    return k=>{
      val=(val+data.readUInt16LE(36+2*(j*size+k)))&65535;
      return origin+val*f;
    };
  });
  for(let k=0;k<size;k++)inspect(X(k)-bx,Y(k),Z(k)-bz);
}

function local(tiles,cx,cz,angle,base,inspect){
  const c=Math.cos(angle),s=Math.sin(angle);
  for(const tile of tiles)
    scanTile(tile,(x,y,z)=>inspect((x-cx)*c-(z-cz)*s,(x-cx)*s+(z-cz)*c,y-base));
}
const stage=[],shiftedStage=[],core=[],shiftedCore=[];
local(["-3_1","-2_1"],-165.3,102,.693,dk.position.y,(u,v,h)=>{
  if(u< -12||u>0||h<10)return;
  if(Math.abs(v-24.90)<.14)stage.push(h);
  if(Math.abs(v-25.90)<.14)shiftedStage.push(h);
});
local(["-1_1"],-70,113,.701,b.yg+.14,(u,v,h)=>{
  if(v<0||v>8||h<26)return;
  if(u>13.88&&u<14.02)core.push(h);
  if(u>13.59&&u<13.73)shiftedCore.push(h);
});
const high=values=>values.sort((a,b)=>a-b)[Math.floor(values.length*.99)];
assert.ok(stage.length>5000&&shiftedStage.length>3500);
assert.ok(Math.abs(high(stage)-20.25)<.18);
assert.ok(high(shiftedStage)-high(stage)>4.4);
assert.ok(core.length>500&&shiftedCore.length>200);
assert.ok(Math.abs(high(core)-33.4)<.55);
assert.ok(high(shiftedCore)-high(core)>4.4);

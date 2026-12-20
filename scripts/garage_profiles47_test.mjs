import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepareGarageProfiles47} from '../src/engine/garageProfiles47.js';
import {preparePhotoGates} from '../src/engine/photoGates.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const models=read('rs-buildings-3d'), atlas=read('rs-scan-facades');
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
const before=structuredClone(models.filter(b=>b.c==='garage'));
preparePhotoGates(before);
const probe=structuredClone(before);
prepareGarageProfiles47(probe);
const proposed=new Map(probe.filter((b,i)=>JSON.stringify(b)!==JSON.stringify(before[i])).map(b=>[b.i,b]));
assert.equal(proposed.size,309);
const old=new Map(before.map(b=>[b.i,b]));
const upper=read('rs-bu'), estimates=read('rs-height-estimates');
useMeasuredHeights(models,upper,atlas.facades,estimates);
const revised=models.filter(b=>proposed.has(b.i));
assert.equal(revised.length,proposed.size);
const snapshot=structuredClone(revised);
preparePhotoGates(revised);
prepareGarageProfiles47(revised);
assert.deepEqual(revised,snapshot);

const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k,map:new THREE.Texture()})});
const area=(a,b,c)=>Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))*.5;
function render(b){
  let high=-Infinity,utility=-Infinity,separate=false,total=0,collisions=0;
  const collect=(...vertices)=>{
    assert(vertices.flat().every(Number.isFinite));
    if(separate)utility=Math.max(utility,...vertices.map(p=>p[1]));
    else high=Math.max(high,...vertices.map(p=>p[1]));
  };
  const builder={
    antennaPass(value){separate=value;},
    addTri(k,a,c,d){collect(a,c,d);if(k.includes('roof'))total+=area(a,c,d);},
    addQuad(k,a,c,d,e){collect(a,c,d,e);},
    addPanel(k,vs){collect(...vs);}
  };
  const root=buildLoD3Buildings([{...b,s:null}],dem,mats,builder,{addPolygon(){collisions++;}},null);
  const gates=[];
  for(const mesh of root.children) if(mesh.isInstancedMesh && /^gateSteel/.test(mesh.material.name)){
    const m=new THREE.Matrix4();
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m);
      const size=new THREE.Vector3().setFromMatrixScale(m);
      const pos=new THREE.Vector3().setFromMatrixPosition(m);
      assert.ok(Math.abs(pos.y-size.y*.5-dem.surfaceAt(pos.x,pos.z))<.002,b.i+' gate at wrong elevation');
      gates.push(size.y);
    }
  }
  assert.equal(collisions,1,b.i+' collision polygon');
  assert.equal(separate,false);
  if(b.i===2621&&b.yard63)assert.ok(Math.abs(utility-(b.yg+.14+5.78))<1e-5);
  else assert.equal(utility,-Infinity);
  return {high,total,gates};
}

const heights=[];
const ends={1235:2,2242:3,2249:1,2619:0,3176:3};
for(const b of revised){
  const o=old.get(b.i),expected=proposed.get(b.i);
  assert.equal(b.c,'garage');
  assert.equal(b.estimate.h,b.h);
  assert.equal(expected.r,o.r,b.i+' roof finish changed by this profile');
  for(const key of ['p','f','zbgis','photoGates','photoGateSpans','garageEntries','y0','yg']){
    assert.deepEqual(o[key],b[key],b.i+' changed '+key);
  }
  assert.equal(b.garageEntry,ends[b.i]??o.garageEntry);
  assert.deepEqual(b.garageSlope,expected.garageSlope);
  const {high,total,gates}=render(b),prev=render(o);
  const polygon=Math.abs(b.p.reduce((s,[x,z],i)=>{
    const [u,v]=b.p[(i+1)%b.p.length];return s+(x*v-u*z)*.5;
  },0));
  assert.ok(Math.abs(high-(b.yg+.14+b.surveyRidge))<1e-5,'crest '+b.i);
  if(b.i===2104||b.i===2107){
    // Full court extension beyond the surveyed plan. The two halves
    // meet at U=2.97+.05*V and the west edge follows U=-.42+.067*V.
    const expectedWidth=b.i===2104?3.39-.017*(-3.64):3.91-.05*(-3.64);
    assert.ok(Math.abs(total-expectedWidth*7.48)<1e-5,'Mlynská roof '+b.i);
  }else assert.ok(Math.abs(polygon-total)<1e-5,'projected roof area '+b.i);
  assert.ok(b.h>=1.8,b.i+' wall clearance');
  if(ends[b.i]!=null){
    assert.equal(gates.length,1);
    const i=ends[b.i],[a,c]=b.p[i],[d,e]=b.p[(i+1)%b.p.length];
    const width=Math.hypot(d-a,e-c);
    assert.ok(!(b.f[i]&1),b.i+' shared wall');
    // 3176 has a wider gable. Its surveyed opening is projected in garage103_test.
    if(b.i===3176){
      assert.ok(Math.abs(width-4.34)<.005);
      assert.ok(Math.abs(gates[0]-1.84)<.001);
    }else assert.ok(width<3.7,b.i+' gate on side wall');
  } else if(b.i===2205){
    assert.equal(prev.gates.length,1);
    assert.equal(gates.length,0,'2205 is between two measured gate centres');
  } else assert.equal(gates.length,prev.gates.length,b.i+' gate count');
  heights.push(...gates);
}
assert.equal(heights.length,306);
assert.ok(Math.min(...heights)>=1.5);
console.log({garages:revised.length,gates:heights.length,lowestGate:Math.min(...heights)});

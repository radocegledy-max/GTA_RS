import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {DemField} from '../src/engine/dem.js';
import {preparePhotoGates} from '../src/engine/photoGates.js';
import details from '../src/data/rs-wall-details.json' with {type:'json'};
import survey from '../src/data/photo-gates.json' with {type:'json'};
import west from '../src/data/west-gates.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
const photos=new Set(atlas.photoKeys);
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const before=JSON.stringify(models);
preparePhotoGates(models);
assert.equal(before===JSON.stringify(models),true,'registration must run exactly once and be idempotent');

const trial=[{i:3095,c:'garage',west:true},{i:3095,c:'house'}];
const snapshot=structuredClone(trial);
preparePhotoGates(trial);
assert.deepEqual(trial,snapshot);
const garages=models.filter(b=>b.photoGates||survey.entries[b.i]);
// In this row the slats are individual quads. Their positions and
// colours are checked directly by yards68_test.
const rows=garages.filter(b=>b.yardRow68);
assert.deepEqual(rows.map(b=>b.i).sort(),[2625,2627,2631,2632,2637]);
// Jánošíkova: five continuous glazed bays across six source records.
// Test the actual gates here as well as in janosikova94_test.mjs.
const chain=[
  [.55,3.26,[205,199,209]], [3.91,6.27,[145,150,164]], [6.96,9.37,[155,152,164]],
  null,[10.16,12.61,[145,62,65]],[13.65,15.99,[243,129,104]]
];
const expected=[],all=[];
for(const b of garages) {
  assert.equal(b.c,'garage');
  assert.ok(!b.west);
  const primary=b.garageEntry??details.entrances[b.i];
  const sides=new Set(b.garageEntries??[primary]);
  if(survey.entries[b.i])assert.deepEqual(Array.from(sides),survey.entries[b.i]);
  for(const i of Object.keys(b.photoGates??{}))assert.ok(sides.has(+i),b.i+'_'+i);
  for(const i of [...sides].sort((a,b)=>a-b)){
    const k=b.i+'_'+i;
    assert.ok(!(b.f[i]&1),k);
    assert.ok(!west[k],k);
    const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length];
    const len=Math.hypot(a-x,c-z),dx=(a-x)/len,dz=(c-z)/len;
    assert.ok(len>=2.35&&b.h>=1.8,k);
    const n=b.gateCounts?.[i]??Math.round(len/3.45);
    const colors=b.photoGates?.[i];
    if(colors) {
      assert.ok(photos.has(k)&&atlas.facades[k],k);
      assert.equal(colors.length,n,k);
      assert.deepEqual(colors,survey.colors[k],k);
    }
    let right=0;
    for(let j=0;j<n;j++){
      const [u,width]=b.photoGateSpans?.[i]?.[j]??[(j+.5)*len/n,Math.min(3.15,len/n-.34)];
      assert.ok(width>1.92&&u-width/2>right+.08&&u+width/2<len-.08,k);
      right=u+width/2;
      const X=x+dx*u-dz*.038,Z=z+dz*u+dx*.038;
      const base=dem.surfaceAt(X,Z);
      assert.ok(b.h+b.yg+.14-base-.18>=1.5,k);
      const gate={k,X,Z,base,width,rgb:colors?.[j]};
      if(b.yardRow68) {
        assert.ok(gate.rgb?.length===3&&n===1&&i===b.garageEntry,k);
        continue;
      }
      if(b.janosikova94){
        assert.equal(n,1);
        assert.equal(i,b.garageEntry);
        const bay=chain[b.janosikova94-1];
        if(!bay){assert.equal(b.i,2205);continue;}
        const [l,r,c]=bay,d=(l+r)/2,L=Math.hypot(12.8,-10.8);
        gate.X=-570.7+(12.8*d+10.8*.06)/L;
        gate.Z=-8.6+(-10.8*d+12.8*.06)/L;
        gate.width=r-l;
        gate.base=dem.surfaceAt(gate.X,gate.Z);
        gate.rgb=c;
      }
      all.push(gate);
      if(gate.rgb)expected.push(gate);
    }
  }
}

const mats=new Proxy({}, {get(target,k){return target[k]??=new THREE.MeshStandardMaterial({name:k})}});
const g=buildLoD3Buildings(garages,dem,mats,{addQuad(){},addTri(){},addPanel(){}},{addPolygon(){}},atlas);
const meshes=g.children.filter(m=>m.isInstancedMesh&&/^gateSteel/.test(m.material.name));
assert.equal(meshes.reduce((s,m)=>s+m.count,0),all.length);
const tint=meshes.find(m=>m.material.name==='gateSteel6');
assert.equal(tint.count,expected.length);
assert.equal(garages.filter(b=>b.janosikova94).length,6);
assert.equal(tint.count+rows.length-4,Object.values(survey.colors).flat().filter(Boolean).length);
for(const [j,{k,X,Z,base,width,rgb}] of expected.entries()) {
  const color=new THREE.Color(),matrix=new THREE.Matrix4();
  tint.getColorAt(j,color);
  tint.getMatrixAt(j,matrix);
  assert.deepEqual(color.convertLinearToSRGB().toArray().map(x=>Math.round(x*255)),rgb,k);
  const pos=new THREE.Vector3().setFromMatrixPosition(matrix);
  const size=new THREE.Vector3().setFromMatrixScale(matrix);
  assert.ok(Math.hypot(pos.x-X,pos.z-Z)<.001&&Math.abs(pos.y-size.y*.5-base)<.001,k);
  assert.ok(Math.abs(width-size.x)<.001,k);
}
assert.equal(garages.find(b=>b.i===3095).garageEntry,2);
assert.equal(garages.find(b=>b.i===1878).gateCounts[3],1);
assert.deepEqual(garages.find(b=>b.i===1447).garageEntries,[2,1]);
assert.ok(garages.find(b=>b.i===2205).garageEntry===2&&!garages.find(b=>b.i===2205).photoGates);
assert.ok(!survey.colors['3097_1']); // car in an open garage
assert.ok(!survey.colors['2791_0']); // advertisement on the wall
assert.ok(expected.length>350);
console.log({garageModels:garages.length,colouredModels:garages.filter(b=>b.photoGates).length,
  correctedAccess:Object.keys(survey.entries).length,observedTints:tint.count,rendered:all.length});

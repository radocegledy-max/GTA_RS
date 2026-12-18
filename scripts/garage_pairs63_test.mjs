import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepareGaragePairs63} from '../src/engine/garagePairs63.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const atlas=get('rs-scan-facades');
addOutbuildings(models,get('rimavska-sobota-osm').buildings,dem);
const before=structuredClone(models.filter(b=>[5285,5286].includes(b.i)));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k,map:new THREE.Texture()})});
const area=(a,b,c)=>Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))*.5;
function render(b){
  let total=0,collisions=0;
  const levels=new Map();
  const builder={
    antennaPass(){},
    addTri(k,...p){
      if(!k.includes('roof'))return;
      assert.ok(k==='roofTerra'||k==='rs_roofTerra');
      for(const [x,y,z]of p.slice(0,3))levels.set([x,z].join(','),+y.toFixed(3));
      total+=area(...p);
    },
    addQuad(){},addPanel(){}
  };
  const root=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){assert.deepEqual(p,b.p);collisions++;}},atlas);
  let count=0;
  for(const mesh of root.children) if(mesh.isInstancedMesh && /^gateSteel/.test(mesh.material.name)){
    const m=new THREE.Matrix4();
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m);
      const size=new THREE.Vector3().setFromMatrixScale(m);
      const pos=new THREE.Vector3().setFromMatrixPosition(m);
      assert.ok(Math.abs(pos.y-size.y*.5-dem.surfaceAt(pos.x,pos.z))<.002);
      assert.ok(size.y>=1.5);
      count++;
    }
  }
  assert.equal(collisions,1);
  assert.ok(count>0);
  assert.equal(levels.size,4);
  return {total,count,levels};
}
useMeasuredHeights(models,get('rs-bu'),atlas.facades,get('rs-height-estimates'));
const blocks=models.filter(b=>[5285,5286].includes(b.i));
const copy=structuredClone(blocks);
prepareGaragePairs63(blocks);assert.deepEqual(blocks,copy);
const all=new Map();
for(const b of blocks){
  const old=before.find(g=>g.i===b.i);
  for(const k of ['p','f','i','yg','garageEntry','y0'])assert.deepEqual(old[k],b[k]);
  assert.equal(b.estimate.h,b.h);
  const {levels,total}=render(b);
  assert.ok(Math.abs(total-(b.i===5285?26.22:26.23))<.01);
  assert.ok(Math.abs(Math.max(...levels.values())-b.yg-.14-b.surveyRidge)<.001);
  for(const [name,y]of levels){
    if(all.has(name))assert.equal(all.get(name),y);
    all.set(name,y);
  }
  const mismatch={...old,p:old.p.slice(1)};
  prepareGaragePairs63([mismatch]);assert.equal(mismatch.garageSlope,undefined);
}
assert.equal(all.size,6);
assert.equal(all.get('94,-439.7'),10.38);
assert.equal(all.get('91.4,-436.6'),7.86);
console.log({garages:blocks.length,corners:all.size});

import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {buildRimavskaSobotaCity} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const scene=new THREE.Scene();
const ctx = new Proxy({measureText:()=>({width:90}),createRadialGradient:()=>({addColorStop(){}})},
  {get:(target,key)=>target[key]??(()=>{})});
globalThis.document = {createElement:()=>({getContext:()=>ctx})};
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {openSite102} from '../src/engine/openSites102.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
const b=models.find(q=>q.i===2797),before=structuredClone(b),site=openSite102(b);
assert.ok(site && site.h===0 && site.trees.length===3);
assert.equal(openSite102({...b,zbgis:true}),null);
const changed=structuredClone(b);
changed.p[0][0]+=.01;
assert.equal(openSite102(changed),null);
const grid=new SpatialCollisionGrid(),count={};
const builder={addQuad(key,...args){
  assert.ok(['parkLawn','anthraciteMetal'].includes(key),key);
  count[key]=(count[key]??0)+1;
  for(const [x,y,z] of args.slice(0,4)){
    assert.ok([x,y,z].every(Number.isFinite));
    if(key==='parkLawn')assert.ok(Math.abs(y-dem.surfaceAt(x,z)-.079)<1e-5);
  }
}};
buildLoD3Buildings([b],dem,{},builder,grid,null);
assert.deepEqual(before,b);
assert.equal(count.parkLawn,70);
assert.ok(count.anthraciteMetal>120);
const at=(u,v)=>[125.5+u*.861934-v*.50702,350.8+u*.50702+v*.861934];
assert.ok(grid.contains(...at(7.5,7.04)));
for(let u=0;u<11.85;u+=.25)for(let v=0;v<=6;v+=.25)assert.ok(!grid.contains(...at(u,v)));
buildRimavskaSobotaCity(scene,{buildings:[],roads:[],parks:[],waterways:[],railways:[]},dem,mats,[],[b]);
const root=scene.getObjectByName('RS_City_Root');
const trunks=root.children.find(q=>q.material===mats.treeBark);
const leaves=root.children.find(q=>q.material===mats.treeLeafCard);
const M=new THREE.Matrix4();
for(const [x,z,height] of site.trees){
  assert.ok(grid.contains(x,z));
  let found=0;
  for(let i=0;i<trunks.count;i++){
    trunks.getMatrixAt(i,M);
    if(Math.hypot(M.elements[12]-x,M.elements[14]-z)>.01)continue;
    found++;
    const ys=[];
    for(let j=8*i;j<8*i+8;j++){
      leaves.getMatrixAt(j,M);
      const m=M.elements,half=(Math.abs(m[1])+Math.abs(m[5]))/2;
      ys.push(m[13]-half,m[13]+half);
    }
    const base=dem.heightAt(x,z)-.15;
    assert.ok(Math.abs(Math.max(...ys)-base-height)<.005);
    assert.ok(Math.abs(Math.min(...ys)-base-.163*height)<.005);
  }
  assert.equal(found,1);
}
console.log('2797: open lawn, slide and 3 measured low crowns. Collisions limited to trunks and slide.');

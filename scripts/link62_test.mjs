import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {prepareLink62,renderLink62} from '../src/engine/link62.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {localFacade47} from '../src/engine/retail47.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const scan=get('rs-scan-facades'),all=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const b=all.find(b=>b.i===2601),original=structuredClone(b.p);
useMeasuredHeights(all,get('rs-bu'),scan.facades,get('rs-height-estimates'));
const before=structuredClone(b);
prepareLink62([b]);assert.deepEqual(before,b);
assert.deepEqual(b.p,original);assert.equal(b.h,4.46);assert.equal(b.estimate.source,'scan');
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
const base=b.yg+.14;
let footprint=0,roof=0,holes=0;
const inspect=p=>assert.ok(p.flat().every(Number.isFinite));
const output={
  addTri(k,a,c,d){
    inspect([a,c,d]);
    if(k===b.r)roof+=area([a,c,d].map(([x,,z])=>[x,z]));
  },
  addQuad(k,a,c,d,e){inspect([a,c,d,e]);},
  addPanel(k,p,uv,idx){
    holes+=(p.length-4)/4;
    inspect(p);
    const q=p.map(([x,y,z])=>[Math.hypot(x-p[0][0],z-p[0][2]),y]);
    let net=area(q.slice(0,4)),actual=0;
    for(let i=4;i<q.length;i+=4)net-=area(q.slice(i,i+4));
    for(let i=0;i<idx.length;i+=3)actual+=area(idx.slice(i,i+3).map(j=>q[j]));
    assert.ok(Math.abs(net-actual)<.0001);
  }
};
assert.equal(renderLink62({...b,p:b.p.slice(1)},output,dem,{}),false);
assert.ok(renderLink62(b,output,dem,{addPolygon(p){footprint+=area(p);}}));
assert.equal(holes,14);
assert.ok(Math.abs(footprint-roof)<.001);
assert.ok(area(original)-footprint>50&&area(original)-footprint<56);
const bucket=new BucketBuilder(),grid=new SpatialCollisionGrid();
buildLoD3Buildings([b],dem,mats,bucket,grid,scan);
assert.deepEqual(b,before);
const f=localFacade47(b,1,null,base);
for(const u of [1,5,10,16]){
  assert.equal(!!grid.contains(...f.at(u,-2.61)),false,'rear apron '+u);
  assert.ok(grid.contains(...f.at(u,-3.39)),'rear wall '+u);
}
let upper=-Infinity;
for(const q of bucket.buckets.values()){
  assert.ok(q.pos.every(Number.isFinite));
  for(let i=1;i<q.pos.length;i+=3)upper=Math.max(upper,q.pos[i]-base);
}
assert.ok(Math.abs(upper-4.46)<.001);
console.log({id:b.i,roof,footprint,registered:area(original),upper,holes});

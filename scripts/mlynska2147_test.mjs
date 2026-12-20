import {readFileSync as file} from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {mlynskaWall2147} from '../src/engine/houseSections48.js';
const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const b=read('rs-buildings-3d').find(q=>q.i===2147);
const atlas=read('rs-scan-facades'),args=[read('rs-bu'),atlas.facades,read('rs-height-estimates')];
const original=structuredClone(b.p);
for(let pass=0;pass<3;pass++){
  useMeasuredHeights([b],...args);
  assert.deepEqual(b.p,original);
  assert.equal(b.surveyRidge,8.46);
  assert.equal(b.h,8.36);
  for(const [i,n] of [[0,0],[2,4],[4,0],[5,9],[6,4],[8,0]]){
    assert.equal(mlynskaWall2147(b,i)?.length,n,i);
    assert.equal(mlynskaWall2147({...b,h:8.7},i),null);
    const edit=structuredClone(b);
    edit.sectionWindows[i][2]=.44;
    assert.equal(mlynskaWall2147(edit,i),null);
    edit.p[i][1]+=.15;
    edit.sectionWindows[i][2]=null;
    assert.equal(mlynskaWall2147(edit,i),null);
  }
}
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder();
buildLoD3Buildings([b],dem,mats,bucket,grid,atlas);
assert.deepEqual(b.p,original);
const base=b.yg+.14,tris=[];
for(const [key,q] of bucket.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  const point=i=>new THREE.Vector3().fromArray(q.pos,q.idx[i]*3);
  for(let i=0;i<q.idx.length;i+=3)tris.push([point(i),point(i+1),point(i+2),key]);
}
function probe(i,u,y,want,material){
  const [x,z]=b.p[i],[a,c]=b.p[i+1],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  const ray=new THREE.Ray(new THREE.Vector3(x+dx*u-.32*dz,base+y,z+dz*u+.32*dx),new THREE.Vector3(dz,0,-dx));
  let depth=-99,found;
  for(const [p,q,r,k] of tris){
    const hit=ray.intersectTriangle(p,q,r,true,new THREE.Vector3());
    if(!hit)continue;
    const d=.32-hit.distanceTo(ray.origin);
    if(d>depth){depth=d;found=k;}
  }
  assert.ok(Math.abs(depth-want)<.005,[i,u,y,want,depth,found].join('/'));
  assert.equal(found,material);
}
for(const y of [3.51,6.53]){
  for(const u of [.73,1.81])probe(2,u,y,-.19,'winGlassModern');
  probe(2,1.26,y,0,'plasterClean');
  for(const u of [5.92,6.93])probe(6,u,y,-.19,'winGlassModern');
}
probe(5,.54,.88,0,'stonePlinth');
probe(5,1.81,.61,-.46,'winGlassModern');
probe(5,4.23,3.04,-.26,'winGlassModern');
for(const u of [7.28,8.21,9.23])probe(5,u,6.21,-1.13,'winGlassModern');
for(const u of [6.57,7.63,8.75,9.79])probe(5,u,4.96,-.075,'plasterClean');
probe(5,9.93,6.34,-.93,'plasterClean');
probe(8,2.1,1.63,.009,'plasterClean');
for(const i of [0,4])for(let u=.17;u<4.96;u+=.27)probe(i,u,6.52,0,'plasterClean');
console.log('Mlynská 9. Two pairs on each side, four rail panels, three recessed lights and solid returns.');

import assert from 'node:assert/strict';
import {bartokBoard} from '../src/engine/premisesBoards67.js';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {buildRimavskaSobotaCity,BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {prepareReviewedRoofs} from '../src/engine/reviewedRoofs.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const b=read('rs-buildings-3d').find(q=>q.i===2570);
const p=structuredClone(b.p);
for(const q of [{square:true},{zbgis:true},{p:p.slice(1)},{ho:[[]]}]){
  const other={...b,...q},before=structuredClone(other);
  prepareReviewedRoofs([other]);assert.deepEqual(other,before);
}
prepareReviewedRoofs([b]);
assert.equal(b.h,5.82);assert.equal(b.surveyRidge,9.51);
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const V=THREE.Vector3;
for(const shift of [0,.5,-.4]){
  const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder(),tris=[];
  const base=b.yg+.14+shift;
  buildLoD3Buildings([{...b,h:b.h+shift}],dem,mats,bucket,grid);
  assert.deepEqual(b.p,p);
  for(const [key,q] of bucket.buckets){
    assert.ok(q.pos.every(Number.isFinite));
    for(let k=0;k<q.idx.length;k+=3)
      tris.push({key,t:[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))});
  }
  assert.ok(Math.abs(Math.max(...tris.flatMap(({t})=>t.map(point=>point.y)))-base-9.51)<.001);
  const hit=(origin,direction,key,distance)=>{
    const ray=new THREE.Ray(origin,direction);
    let first=Infinity,material=null;
    for(const {t,key:k} of tris){
      const cross=ray.intersectTriangle(...t,true,new V());
      if(cross&&origin.distanceTo(cross)<first){first=origin.distanceTo(cross);material=k;}
    }
    const label=[origin.toArray(),material,first,key,distance].join(' ');
    assert.equal(material,key,label);
    assert.ok(Math.abs(first-distance)<.018,label);
  };
  const [x,z]=p[3],[a,c]=p[4],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  const point=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v];
  const check=(u,y,key,depth)=>{
    const [X,Z]=point(u,1.4);
    hit(new V(X,base+y,Z),new V(dz,0,-dx),key,1.4+depth);
  };
  for(const u of [3.1,6.8])check(u,6.25,'winGlassModern',.17);
  check(5.05,6.41,'plasterClean',.38);
  check(5.05,4.35,'plasterClean',0);
  check(3.14,2.38,'plasterClean',.48);
  check(3.14,3.8,'winGlassModern',.47);
  check(3.14,.86,'plasterClean',-.26);
  assert.ok(grid.contains(...point(3.2,.73)));
  assert.ok(!grid.contains(...point(3.2,1.13)));
  const [signX,signZ]=point(8.66,.085);
  assert.ok(Math.hypot(signX-bartokBoard.x,signZ-bartokBoard.z)<.001);
  assert.ok(Math.abs(dem.heightAt(signX,signZ)+bartokBoard.yOff-(b.yg+.14)-3.14)<.001);
  assert.ok(!bartokBoard.title&&!bartokBoard.imageData);
  const [u,v]=p[6],[r,s]=p[7],length=Math.hypot(r-u,s-v),A=(r-u)/length,C=(s-v)/length;
  const front=(j,d)=>[u+A*j-C*d,v+C*j+A*d];
  const opening=(j,y,k,depth)=>{
    const [x,z]=front(j,1.4);
    hit(new V(x,base+y,z),new V(C,0,-A),k,1.4+depth);
  };
  opening(2.42,2.14,'winGlassModern',.21);
  opening(7.86,2.14,'winGlassModern',.32);
  opening(5.18,1.65,'plasterClean',.44);
  opening(6.49,1.65,'plasterClean',-.21);
  opening(9.52,1.65,'plasterClean',.43);
  for(const j of [5.14,9.55]){
    assert.ok(grid.contains(...front(j,.52)));
    assert.ok(!grid.contains(...front(j,.91)));
  }
  const top=(x,z,key,y)=>hit(new V(x,base+18,z),new V(0,-1,0),key,18-y);
  for(const [s,t,hi,lo] of [[206.46,211.57,4.72,3.69],
    [211.34,216.47,4.61,3.08],[215.94,221.25,4.13,2.88]]){
    top(0,(s+t)/2,'roofSlate',(hi+lo)/2);
  }
  const [X,Z]=[0,1].map(i=>(p[1][i]+p[2][i])/2);
  top(X,Z,'plasterClean',1.95);
}
console.log('2570 three roof heights, gable openings, fence, steps and three awnings verified');

// The crown is rendered as vegetation in the court, not a second storey.
// Exercise the real instanced mesh, including its seeded tilt and scale.
const scene=new THREE.Scene();
const ctx = new Proxy({measureText:()=>({width:90}),createRadialGradient:()=>({addColorStop(){}})},
  {get:(target,key)=>target[key]??(()=>{})});
globalThis.document = {createElement:()=>({getContext:()=>ctx})};
buildRimavskaSobotaCity(scene,{buildings:[],roads:[],parks:[],waterways:[],railways:[]},dem,mats);
const root=scene.getObjectByName('RS_City_Root');
const trunks=root.children.find(q=>q.material===mats.treeBark);
const leaves=root.children.find(q=>q.material===mats.treeLeafCard);
const M=new THREE.Matrix4(),tree=[];
for(let i=0;i<trunks.count;i++){
  trunks.getMatrixAt(i,M);
  const pos=new THREE.Vector3().setFromMatrixPosition(M);
  if(Math.hypot(pos.x+5.1,pos.z-224.04)<4)tree.push(i);
}
assert.equal(tree.length,1);
const points=[];
for(let i=tree[0]*8;i<(tree[0]+1)*8;i++){
  leaves.getMatrixAt(i,M);
  for(let j=0;j<4;j++)points.push(new V().fromBufferAttribute(leaves.geometry.attributes.position,j).applyMatrix4(M));
}
const box=new THREE.Box3().setFromPoints(points);
assert.ok(box.max.y-b.yg-.14>13.65 && box.max.y-b.yg-.14<14.83);
assert.ok(box.min.y-b.yg-.14>4.14);
assert.ok(box.min.x>-10&&box.max.x<.2 && box.min.z>218.8 && box.max.z<230);
console.log('2570 separate courtyard crown',box.min.toArray(),box.max.toArray());

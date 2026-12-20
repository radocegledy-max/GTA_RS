import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {prepareReviewedRoofs} from '../src/engine/reviewedRoofs.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
const read=k=>JSON.parse(file(new URL('../public/data/'+k+'.json',import.meta.url)));
const b=read('rs-buildings-3d').find(q=>q.i===2799);
for(const q of [{square:true},{zbgis:true},{p:b.p.slice(1)},{ho:[[]]}]){
  const other={...b,...q},before=structuredClone(other);
  prepareReviewedRoofs([other]);assert.deepEqual(other,before);
}
prepareReviewedRoofs([b]);
assert.equal(b.h,8.83);assert.equal(b.surveyRidge,13.89);
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const V=THREE.Vector3;
for(const shift of [0,.37,-.29]){
  const grid=new SpatialCollisionGrid(),bucket=new BucketBuilder(),tris=[];
  const base=b.yg+.14+shift;
  buildLoD3Buildings([{...b,h:b.h+shift}],dem,mats,bucket,grid);
  let area=0;
  for(const [key,q] of bucket.buckets){
    assert.ok(q.pos.every(Number.isFinite));
    for(let k=0;k<q.idx.length;k+=3){
      const t=[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]));
      tris.push({key,t});
      if(key==='roofTerra'){
        const [p,r,s]=t;
        area+=Math.abs((s.x-p.x)*(r.z-p.z)-(s.z-p.z)*(r.x-p.x))/2;
      }
    }
  }
  const main=[0,1,2,7].map(i=>new THREE.Vector2(...b.p[i]));
  assert.ok(Math.abs(area-Math.abs(THREE.ShapeUtils.area(main)))<.00001);
  const hit=(origin,direction,key,distance,tol=.005)=>{
    const ray=new THREE.Ray(origin,direction);
    let first=Infinity,material=null;
    for(const {t,key:k} of tris){
      const cross=ray.intersectTriangle(...t,true,new V());
      if(cross&&origin.distanceTo(cross)<first){first=origin.distanceTo(cross);material=k;}
    }
    const label=[origin.toArray(),material,first,key,distance].join(' ');
    assert.equal(material,key,label);
    assert.ok(Math.abs(first-distance)<tol,label);
  };
  let count=0;
  for(const [i,end,panes] of [
    [1,2,[[1.27,1.56],[2.91,1.56],[1.27,4.41],[2.91,4.41],[1.31,6.91],[3.1,6.91],[7.09,2.4],[7.09,5.86],[5.16,9.76]]],
    [2,7,[[2.37,2.4],[2.37,5.6],[6.19,2.55,.54],[6.19,5.68],[10.48,1.55],[10.48,4.1],[10.50,7.08],
      [4.57,9.62],[6.45,9.62],[8.34,9.62],[6.59,11.67]]],
    [7,0,[[1.87,1.57],[1.87,4.77],[1.90,7.05],[4.42,2.66],[4.42,5.66],
      [7.47,5.87],[8.52,5.87],[9.55,5.87],[10.58,5.87],[5.5,9.55],[7.47,9.28],[8.5,9.28],[9.49,9.28],[10.5,9.28]]]]){
    const [x,z]=b.p[i],[a,c]=b.p[end],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
    for(const [u,y,depth=.18] of panes){
      hit(new V(x+dx*u-dz*2.4,base+y,z+dz*u+dx*2.4),new V(dz,0,-dx),'winGlassModern',2.4+depth);
      count++;
    }
    if(i===2){
      hit(new V(x+dx*6.59-dz*2.4,base+4.62,z+dz*6.59+dx*2.4),new V(dz,0,-dx),'plasterClean',1.92);
      assert.ok(grid.contains(x+dx*6.59-dz*1.52,z+dz*6.59+dx*1.52));
      const at=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v];
      for(let j=0;j<=5;j++){
        const [px,pz]=at(6.7,.16+.328*j);
        hit(new V(px,base+1.4,pz),new V(0,-1,0),'plasterClean',.41+j*.16);
      }
      for(const [u,v] of [[3.55,2.95],[10.17,2.79]]){
        assert.ok(grid.contains(...at(u,v)));
        assert.ok(!grid.contains(...at(u+.55,v)));
        const [px,pz]=at(u,v+.6);
        hit(new V(px,base+2.65,pz),new V(dz,0,-dx),'plasterClean',.28,.04);
      }
      assert.ok(!grid.contains(...at(6.7,2.45)));
    }
  }
  assert.equal(count,34);
  const [x,z]=b.p[0],[a,c]=b.p[1],L=Math.hypot(a-x,c-z),tx=(a-x)/L,tz=(c-z)/L;
  for(const [u,v,h] of [[1,3.8,13.15],[6.4,8.1,13.89],[11,5.25,12.25],[6.48,4.1,14.75]]){
    hit(new V(x+u*tx+v*tz,base+18,z+u*tz-v*tx),new V(0,-1,0),h>14?'plasterClean':'roofTerra',18-h,.08);
  }
}
console.log('2799 34 openings, three ridges, chimney, six entrance levels, two parasols and projected area');

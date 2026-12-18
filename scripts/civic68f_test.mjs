import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const asset=k=>file(new URL('../public/'+k,import.meta.url));
const read=k=>JSON.parse(asset('data/'+k+'.json'));
const models=read('rs-buildings-3d'),bu=read('rs-bu'),survey=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const [bx,bz]=read('rs-wall-alignment').registration.bias;
const ids=[5138],plans=new Map(ids.map(i=>[i,structuredClone(models.find(b=>b.i===i).p)]));
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));

const close=(a,b,tol=.001)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
const median=list=>list.sort((a,b)=>a-b)[Math.floor(list.length/2)];
const V=THREE.Vector3;
for(const i of ids){
  const b=models.find(q=>q.i===i),p=plans.get(i),base=b.yg+.14;
  assert.deepEqual(b.p,p);
  const bucket=new BucketBuilder(),grid=new SpatialCollisionGrid(),before=structuredClone(b);
  buildLoD3Buildings([b],dem,mats,bucket,grid,survey);
  assert.deepEqual(b,before);
  const triangles=[];
  for(const [key,q] of bucket.buckets){
    assert.ok(q.pos.every(Number.isFinite),i);
    for(let k=0;k<q.idx.length;k+=3)
      triangles.push([key,...[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))]);
  }
  const cache=new Map();
  function wall(edge,end=(edge+1)%p.length){
    if(cache.has(edge))return cache.get(edge);
    assert.ok(survey.photoKeys.includes(i+"_"+edge));
    const [x,z]=p[edge],[a,c]=p[end],L=Math.hypot(a-x,c-z);
    const dx=(a-x)/L,dz=(c-z)/L;
    // Inspect the first surface from outside, not merely the existence
    // of a glass quad that an opaque roof skirt could still be hiding.
    const hit=(u,y,material,d)=>{
      const offset=1.38;
      const ray=new THREE.Ray(new V(x+u*dx-dz*offset,base+y,z+u*dz+dx*offset),new V(dz,0,-dx));
      let best=Infinity,kind;
      const target=new V();
      for(const [k,P,Q,R] of triangles){
        if(!ray.intersectTriangle(P,Q,R,false,target))continue;
        const t=target.distanceTo(ray.origin);
        if(t<best){best=t;kind=k;}
      }
      assert.equal(kind,material,[i,edge,u,y,kind].join('/'));
      close(best-offset,d,.003);
    };
    const points=[],tiles=new Set();
    for(let j=0;j<=L+1;j++)for(const d of [1.8,0,-2.1,-6.8])
      tiles.add(Math.floor((x+j*dx-dz*d+bx)/80)+'_'+Math.floor((z+j*dz+dx*d+bz)/80));
    for(const name of tiles){
      const data=gunzipSync(asset('scan-tiles/t_'+name+'.srf.gz'));
      assert.equal(data.toString('ascii',0,4),'SRF1');
      const size=data.readUInt32LE(4);
      const [X,Y,Z]=[0,1,2].map(j=>{
        const lo=data.readFloatLE(8+j*4),step=data.readFloatLE(20+j*4)/65535;
        let val=0;
        return k=>lo+((val=(val+data.readUInt16LE(36+2*(j*size+k)))&65535)*step);
      });
      for(let k=0;k<size;k++){
        const sx=X(k)-bx-x,sz=Z(k)-bz-z,y=Y(k)-base;
        const u=sx*dx+sz*dz,v=sz*dx-sx*dz;
        if(u>0&&u<L&&v> -6.8&&v<2.8)points.push([u,v,y]);
      }
    }
    cache.set(edge,{hit,points});
    return cache.get(edge);
  }

  const {hit,points}=wall(1);
  const [x,z]=p[1],[a,c]=p[2],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  const at=(u,v)=>[x+u*dx-v*dz,z+u*dz+v*dx];
  const group=(l,r,s,t,d,e)=>points.filter(([u,v,y])=>u>l&&u<r&&y>s&&y<t&&v>d&&v<e);
  // These profiles belong to one pass, so compare the actual surveyed
  // heights directly to the top and the half-hip shoulder.
  const ridge=group(5.5,7.36,10.82,11.1,-6.8,-3.39),shoulder=group(3.2,9.3,9.31,9.59,-.57,.14);
  assert.ok(ridge.length>=21&&shoulder.length>=29);
  close(median(ridge.map(q=>q[2])),b.surveyRidge,.10);
  close(median(shoulder.map(q=>q[2])),b.h+1.69,.06);
  for(const u of [6.11,7.01]){
    for(const y of [2.13,5.37,8.33]){
      hit(u,y,'winGlassModern',.15);
      assert.ok(group(u-.3,u+.3,y-.27,y+.28,-.73,-.17).length>4);
    }
    for(const y of [2.95,4.76,6.2])hit(u,y,'plasterClean',0);
  }
  for(const u of [5.96,7.28])hit(u,6.17,'anthraciteMetal',-.031);
  for(const s of [2.76,3.98,5.2,6.42]){
    assert.ok(group(.35,1.22,s,s+1.17,.54,1).length>17);
    hit(.78,s,'anthraciteMetal',-.9215);
  }
  for(const u of [.51,1.05])hit(u,2.52,'anthraciteMetal',-.2795);
  hit(.78,2.45,'anthraciteMetal',-.2765);
  assert.ok(grid.contains(...at(.79,.22)));
  assert.ok(!grid.contains(...at(.79,.39)));
}
console.log('Verified K. Mikszátha 62 ladder, gable openings, half-hip shoulder and ridge against SRF1.');

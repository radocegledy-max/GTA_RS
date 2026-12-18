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
const ids=[1796,1797],plans=new Map(ids.map(i=>[i,structuredClone(models.find(b=>b.i===i).p)]));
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
    const [x,z]=p[edge],[a,c]=p[end],L=Math.hypot(a-x,c-z);
    const dx=(a-x)/L,dz=(c-z)/L;
    // Inspect the first surface from outside, not merely the existence
    // of a glass quad that an opaque roof skirt could still be hiding.
    const hit=(u,y,material,d)=>{
      const offset=1.26;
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
    for(let j=0;j<=L+1;j++)for(const d of [1.8,0,-2.1])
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
        if(u>0&&u<L&&v> -2.45&&v<1.8)points.push([u,v,y]);
      }
    }
    cache.set(edge,{hit,points});
    return cache.get(edge);
  }

  if(i===1796){
    close(b.h,3.58);close(b.surveyRidge,4);
    for(const [j,l,r,d] of [[4,8.94,9.42,.164],[6,1.34,2.1,.184],[8,1.27,2.66,.324],
                            [8,6.42,6.93,.484],[8,9.47,10.64,.484]]){
      const {hit}=wall(j);
      for(const u of [l,r]){
        hit(u,1.69,'winGlassModern',d);
        hit(u,.7,'plasterClean',0);
        hit(u,2.72,'plasterClean',0);
      }
    }
    const {hit,points}=wall(8);
    hit(4.5,1.58,'plasterClean',1.2);
    hit(2.04,1.8,'plasterClean',.34);
    hit(10.08,1.8,'plasterClean',.5);
    // Different height biases in the two runs should not inflate the roof.
    for(const ground of [.92,2.24]){
      const group=(l,r,s,t,d,e)=>points.filter(([u,v,y])=>u>l&&u<r&&y-ground>s&&y-ground<t&&v>d&&v<e);
      const pavement=group(.5,8,-.08,.08,.8,1.78),rim=group(.5,8,3.89,4.04,-.2,.32);
      assert.ok(pavement.length>=30&&rim.length>=8);
      close(median(rim.map(p=>p[2]))-median(pavement.map(p=>p[2])),b.surveyRidge,.10);
      for(const [l,r] of [[2.3,3],[6.4,7],[9.2,11]])assert.ok(group(l,r,1.29,2.29,-.46,-.05).length>=4);
    }
  }else{
    const {hit,points}=wall(0);
    for(let k=0;k<10;k++){
      const u=2.3+3*k;
      for(const du of [-.54,.54]){
        hit(u+du,2.19,'plasterClean',0);
        hit(u+du,2.95,'winGlassModern',.284);
        hit(u+du,4.67,'plasterClean',.24);
        hit(u+du,5.34,'plasterClean',.24);
        hit(u+du,6.28,'winGlassModern',.284);
        hit(u+du,7.22,'plasterClean',0);
        hit(u+du,9.79,'plasterClean',-.35);
        hit(u+du,10.28,'plasterClean',-.44);
      }
    }
    for(const ground of [.6,1.92]){
      const group=(s,t,d,e)=>points.filter(([u,v,y])=>u>1.5&&u<29&&y-ground>s&&y-ground<t&&v>d&&v<e);
      const pavement=group(-.08,.08,.8,1.78),rim=group(10.51,10.65,.58,.98);
      assert.ok(pavement.length>35&&rim.length>75);
      close(median(rim.map(p=>p[2]))-median(pavement.map(p=>p[2])),10.56,.10);
    }
  }
}
console.log('Verified the school link and all ten gym windows against the surveyed sections.');

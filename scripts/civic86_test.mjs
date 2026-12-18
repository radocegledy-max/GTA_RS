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
const readReview=JSON.parse(file(new URL("../src/data/wall-reviews.json",import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const [bx,bz]=read('rs-wall-alignment').registration.bias;
const ids=[2030,2737],plans=new Map(ids.map(i=>[i,structuredClone(models.find(b=>b.i===i).p)]));
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));

const close=(a,b,tol=.001)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
const median=list=>list.sort((a,b)=>a-b)[Math.floor(list.length/2)];
const V=THREE.Vector3;
for(const i of ids){
  const b=models.find(q=>q.i===i),p=plans.get(i),base=b.yg+.14;
  assert.deepEqual(b.p,p);
  const bucket=new BucketBuilder(),grid=new SpatialCollisionGrid(),before=structuredClone(b);
  const group=buildLoD3Buildings([b],dem,mats,bucket,grid,survey);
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
    assert.ok(readReview[i+"_"+edge]);
    const [x,z]=p[edge],[a,c]=p[end],L=Math.hypot(a-x,c-z);
    const dx=(a-x)/L,dz=(c-z)/L;
    // Inspect the first surface from outside, not merely the existence
    // of a glass quad that an opaque roof skirt could still be hiding.
    const hit=(u,y,material,d)=>{
      const offset=1.79;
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

  const {hit,points}=wall(3);
  assert.equal(b.c,'garage');
  assert.equal(b.garageEntry,3);
  const [x,z]=p[3],[a,c]=p[4%p.length],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  const at=(u,d)=>new V(x+u*dx+d*dz,base+.9,z+u*dz-d*dx);
  const ys=triangles.flatMap(([,a,b,c])=>[a.y,b.y,c.y]);
  close(Math.max(...ys)-base,b.surveyRidge);
  const gates=group.children.filter(c=>c.material?.name==='gateSteel6');
  if(i===2030){
    const deck=points.filter(([u,v,y])=>u>.75&&u<3.41&&v>.04&&v<.65&&y>3&&y<3.42);
    const apron=points.filter(([,v,y])=>v>.8&&y<.8);
    assert.ok(deck.length>8&&apron.length>20);
    close(median(deck.map(p=>p[2]))-median(apron.map(p=>p[2])),b.h,.035);
    assert.equal(b.rf.m,'flat');
    close(b.surveyRidge,2.94);
    assert.equal(gates.length,1);assert.equal(gates[0].count,1);
    const color=new THREE.Color();
    gates[0].getColorAt(0,color);
    assert.deepEqual(color.convertLinearToSRGB().toArray().map(q=>Math.round(q*255)),[119,62,69]);
    const q=at(1.78,1);
    assert.ok(grid.contains(q.x,q.z));
    hit(1.78,2.30,'plasterClean',-.272);
  }else{
    const ridge=points.filter(([u,v,y])=>u>1.5&&u<2.5&&v>.2&&v<.85&&y>3.32&&y<3.78);
    assert.ok(ridge.length>=5);
    close(Math.max(...ridge.map(q=>q[2])),b.surveyRidge,.16);
    close(b.surveyRidge,3.57);
    assert.equal(gates.length,0);
    hit(1.89,2.93,'anthraciteMetal',-.013);
    hit(1.84,2.63,'plasterClean',0);
    hit(2.21,1.56,'plasterClean',6.77);
    hit(3.64,1.71,'plasterClean',0);
    close(grid.ceilingAlong(at(2.17,-2),at(2.17,3)),base+2.12);
    for(const dir of [-1,1])for(let n=0;n<27;n++){
      const q=at(2.16,dir===1 ? n*.22-.5 : 5.19-n*.22);
      assert.equal(grid.contains(q.x,q.z),false);
      assert.equal(grid.resolve(q,1.18).hit,false);
    }
    for(const [u,d] of [[.61,1],[3.75,3],[2.12,6.99]]){
      const q=at(u,d);
      assert.ok(grid.contains(q.x,q.z));
    }
  }
}
console.log('2030: steel gates and flat deck. 2737: vented gable, open bay and solid side and rear walls.');

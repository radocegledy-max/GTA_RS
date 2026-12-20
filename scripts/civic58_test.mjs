import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {SpatialCollisionGrid, BucketBuilder} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const survey=read('rs-scan-facades');
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const near=(x,z,label)=>assert.ok(Math.abs(x-z)<.00001,label+' '+x+' vs '+z);
import {renderCivicRoof58,prepareCivicRoofs58} from '../src/engine/civicRoofs58.js';
import {gymnasiumRoof58,gymnasiumEdge58} from '../src/engine/gymnasium58.js';
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
const V=THREE.Vector3;
for(const [id,peak] of [[5,14.64],[1722,9.82],[1724,16.91],[1725,12.62],[3155,6.72],[2827,12.37]]){
  const b=models.find(q=>q.i===id),base=b.yg+.14,before=structuredClone(b);
  prepareCivicRoofs58([b]);
  assert.deepEqual(b,before);
  for(const delta of [0,.5]){
    const model={...b,h:b.h+delta};
    let coverage=0,highest=-Infinity,antenna=false,mast=-Infinity,envelope=-Infinity;
    const collect=(...ps)=>{
      assert.ok(ps.flat().every(Number.isFinite));
      const y=Math.max(...ps.map(p=>p[1]-base));
      if(id===2827){
        const [x,z]=b.p[23],[u,v]=b.p[24],L=Math.hypot(u-x,v-z);
        const stack=ps.every(([a,,c])=>
          Math.abs(((a-x)*(u-x)+(c-z)*(v-z))/L-16.72)<.70&&
          Math.abs(((c-z)*(u-x)-(a-x)*(v-z))/L+3.43)<.70);
        if(!stack)envelope=Math.max(y,envelope);
      }
      if(antenna)mast=Math.max(y,mast);
      else highest=Math.max(y,highest);
    };
    const f={
      antennaPass(enabled){antenna=enabled;},
      addQuad(k,a,c,d,e){collect(a,c,d,e);},
      addTri(k,a,c,d){collect(a,c,d);coverage+=area([a,c,d].map(([x,,z])=>[x,z]));}
    };
    if(id===2827){
      assert.ok(gymnasiumRoof58(model,f,base+model.h,b.r));
      near(envelope,10.34+delta,id+' envelope');
      near(highest,12.37+delta,id+' stack');
      assert.deepEqual(b.p.map((p,i)=>i).filter(i=>gymnasiumEdge58(b,i)),[25,26,27,28,29,30,31]);
    }else{
      assert.ok(b.civicRoof58,id);
      renderCivicRoof58(model,f,base+model.h,b.r);
      near(highest,peak+delta,id+' shell');
      if(id===1724)near(mast,24.93+delta,'antenna');
    }
    near(coverage,area(b.p),id+' footprint coverage');
  }
  const bucket=new BucketBuilder(),grid=new SpatialCollisionGrid();
  buildLoD3Buildings([b],dem,mats,bucket,grid,survey);
  const ts=[];
  for(const [key,q] of bucket.buckets){
    assert.ok(q.pos.every(Number.isFinite));
    for(let i=0;i<q.idx.length;i+=3)ts.push({
      key,p:[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[i+j]))
    });
  }
  const upper=Math.max(...ts.flatMap(t=>t.p.map(p=>p.y-base)));
  near(upper,id===1724?24.93:peak,id+' dispatch');
  if(id===2827){
    const sample=(edge,f,d)=>{
      const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length],len=Math.hypot(a-x,c-z);
      const u=x+(a-x)*f+(c-z)*d/len,v=z+(c-z)*f-(a-x)*d/len;
      const ray=new THREE.Ray(new V(u,base+20,v),new V(0,-1,0));
      return Math.max(...ts.map(({p})=>(ray.intersectTriangle(...p,false,new V())?.y??-Infinity)-base));
    };
    for(const i of [26,31]){
      near(sample(i,.52,1.9),4.91,'lower roof '+i);
      near(sample(i,.52,6),10,'middle roof '+i);
      near(sample(i,.52,11.5),11.63,'clerestory '+i);
    }
    near(sample(29,.51,1.08),4.91,'entrance');
    const station=u=>u/Math.hypot(...b.p[23].map((x,i)=>x-b.p[24][i]));
    near(sample(23,station(16.72),3.43),12.37,'stack cap');
    for(const u of [15.86,17.58])near(sample(23,station(u),3.43),10,'clear roof');
    const coping=ts.filter(t=>t.p.some(v=>Math.abs(v.y-base-10.34)<1e-5));
    assert.ok(coping.length>=b.p.length,'gymnasium coping');
  }else{
    assert.ok(ts.some(t=>t.key.includes('roofTerra')));
    if(id===1725)assert.ok(ts.some(t=>t.key==='roofFlatWhite'));
  }
  console.log(id,upper.toFixed(2),ts.length);
}

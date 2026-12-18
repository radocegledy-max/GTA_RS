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
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));
const V=THREE.Vector3;
const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
function section(id,j){
  const tiles=id===2937?['2_0','2_1']:['2_0'];
  const b=models.find(q=>q.i===id),before=structuredClone(b),base=b.yg+.14;
  const bucket=new BucketBuilder(),grid=new SpatialCollisionGrid(),tris=[],wall=[];
  buildLoD3Buildings([b],dem,mats,bucket,grid,survey);
  assert.deepEqual(b,before);
  for(const [key,q] of bucket.buckets){
    assert.ok(q.pos.every(Number.isFinite));
    for(let k=0;k<q.idx.length;k+=3)
      tris.push({key,t:[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))});
  }
  const [x,z]=b.p[j],[a,c]=b.p[(j+1)%b.p.length],len=Math.hypot(a-x,c-z);
  const dx=(a-x)/len,dz=(c-z)/len,edge=id+'_'+j;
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
      const X0=X(k)-bx-x,Z0=Z(k)-bz-z,y=Y(k)-base;
      const u=X0*dx+Z0*dz,v=Z0*dx-X0*dz;
      if(u>0&&u<len&&v> -9&&v<1&&y>0&&y<13){
        const blueCast=data[36+8*size+k]-data[36+6*size+k];
        wall.push([u,v,y,blueCast,data[36+6*size+k]]);
      }
    }
  }
  const check=(u,y,material,depth)=>{
    const ray=new THREE.Ray(new V(x+dx*u-dz*1.35,base+y,z+dz*u+dx*1.35),new V(dz,0,-dx));
    let distance=Infinity,key=null;
    for(const {t,key:k} of tris){
      const hit=ray.intersectTriangle(...t,true,new V());
      if(hit&&ray.origin.distanceTo(hit)<distance){distance=ray.origin.distanceTo(hit);key=k;}
    }
    const message=[edge,u,y,key,distance].join(' ');
    assert.equal(key,material,message);
    assert.ok(Math.abs(distance-1.35-depth)<.002,message);
  };

  const inside=(u,d)=>grid.contains(x+u*dx-d*dz,z+u*dz+d*dx);
  return {check,wall,edge,inside,len,b,base,tris};
}

const {check,wall,b,base,tris,inside}=section(2937,0);
assert.equal(b.h,4.32);
assert.equal(b.surveyRidge,7.74);
assert.equal(b.estimate.source,'scan');
for(const [mid,low,high,width] of [[2.32,1.58,3.10,.64],[6.71,1.58,3.10,.64],
  [1.96,4.67,5.25,.25],[2.82,4.67,5.25,.25]]){
  const upper=low>4;
  const sample=wall.filter(([u,v])=>Math.abs(mid-u)<width&&Math.abs(v)<.39);
  const dark=sample.filter(([,v,h,,r])=>h>low&&h<high&&r<199);
  const white=sample.filter(([,,h])=>h>3.32&&h<4.2);
  assert.ok(dark.length>=(upper?7:33),mid+' '+dark.length);
  const depth=median(white.map(q=>q[1]))-median(dark.map(q=>q[1]));
  assert.ok(depth>(upper?.02:.09)&&depth<.29,[mid,depth].join(' '));
  if(upper)check(mid,4.83,'winGlassModern',.077);
  else {
    for(const x of [mid-.37,mid+.37])for(const h of [2.28,2.88])check(x,h,'winGlassModern',.177);
    check(mid,2.22,'plasterClean',.13);
    check(mid+.29,2.58,'plasterClean',.12);
    assert.ok(inside(mid,-.4)&&!inside(mid,.54));
  }
}
check(2.42,5.78,'plasterClean',0);
check(4.62,1.41,'plasterClean',-.146);
check(8.13,.62,'plasterClean',-.083);
section(2937,1).check(6.34,2.82,'winGlassModern',.145);
const roof=tris.filter(({key})=>/^(rs_)?roof/.test(key)&&key!=='roofSoffit');
const area=roof.reduce((sum,{t:[a,c,d]})=>sum+Math.abs((c.x-a.x)*(d.z-a.z)-(c.z-a.z)*(d.x-a.x))*.5,0);
assert.ok(Math.abs(area-103.14)<.001,area);
assert.equal(roof.length,16);
const [x0,z0]=b.p[0],[x1,z1]=b.p[1];
const dx=(x1-x0)/Math.hypot(x1-x0,z1-z0),dz=(z1-z0)/Math.hypot(x1-x0,z1-z0);
const samples=[];
for(const [u,v,h] of wall){
  if(v>-.32||v< -7.9||u<.44||u>8.68||h<4.5||h>=7.8||Math.hypot(u-5,v+6.8)<1)continue;
  const ray=new THREE.Ray(new V(x0+u*dx-v*dz,base+12,z0+u*dz+v*dx),new V(0,-1,0));
  let value=-Infinity;
  for(const {t} of roof){
    const hit=ray.intersectTriangle(...t,false,new V());
    if(hit)value=Math.max(value,hit.y-base);
  }
  assert.ok(Number.isFinite(value));
  samples.push(Math.abs(h-value));
}
samples.sort((a,b)=>a-b);
const p95=samples[Math.floor(samples.length*.95)];
assert.ok(samples.length>2000&&p95<.23,[samples.length,p95].join(' '));
const heads=wall.filter(([u,v,y])=>Math.hypot(u-5.05,v+6.92)<.37&&y>8.8);
assert.ok(heads.length>30);
const top=Math.max(...heads.map(q=>q[2]));
const modelTop=Math.max(...tris.flatMap(({t})=>t.map(q=>q.y-base)));
assert.ok(Math.abs(top-modelTop)<.08,[top,modelTop].join(' '));
const corner=section(2924,10);
for(const x of [2.48,7.37]){
  for(const h of [2.34,3.38,5.87,6.81])corner.check(x-.16,h,'plasterClean',.049);
  // Narrow gaps between slats still expose the recessed glass.
  corner.check(x-.16,2.21+3*1.83/23+.012,'sashPane',.166);
}
corner.check(5.2,2.46,'plasterClean',0);
corner.check(10.08,4.4,'plasterClean',-.16);
assert.equal(corner.b.surveyRidge,11.28);
console.log({roof:roof.length,area,samples:samples.length,p95,heads:heads.length,top,modelTop});

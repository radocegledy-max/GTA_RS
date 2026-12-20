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
const b=models.find(q=>q.i===1724),p=structuredClone(b.p);
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));
assert.deepEqual(b.p,p);
const bucket=new BucketBuilder(),grid=new SpatialCollisionGrid(),before=structuredClone(b);
buildLoD3Buildings([b],dem,mats,bucket,grid,survey);
assert.deepEqual(b,before);
const tris=[],V=THREE.Vector3,base=b.yg+.14;
for(const [key,q] of bucket.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  for(let k=0;k<q.idx.length;k+=3){
    const t=[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]));
    if(t.some(p=>p.y>base-.1)&&t.some(p=>p.y<base+15))tris.push({key,t,rgb:q.col.slice(q.idx[k]*3,q.idx[k]*3+3)});
  }
}
const cloud=[];
for(const name of ['-10_12','-11_12']){
  const data=gunzipSync(asset('scan-tiles/t_'+name+'.srf.gz'));
  assert.equal(data.toString('ascii',0,4),'SRF1');
  const size=data.readUInt32LE(4);
  const [X,Y,Z]=[0,1,2].map(j=>{
    const lo=data.readFloatLE(8+j*4),step=data.readFloatLE(20+j*4)/65535;
    let val=0;
    return k=>lo+((val=(val+data.readUInt16LE(36+2*(j*size+k)))&65535)*step);
  });
  for(let k=0;k<size;k++){
    const x=X(k)-bx,z=Z(k)-bz,y=Y(k)-base;
    if(y>11.8&&y<21)cloud.push([x,z,y,data[36+6*size+k],data[36+7*size+k],data[36+8*size+k]]);
  }
}
{
  const j=2;
  const [x,z]=p[j],[a,c]=p[j+1],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  const wall=cloud.map(([u,v,y,r,g,b])=>[(u-x)*dx+(v-z)*dz,(v-z)*dx-(u-x)*dz,y,r,g,b])
    .filter(([u,v])=>u>0&&u<L&&v> -2.35&&v<1.6);
  const hit=(u,y,key,depth)=>{
    const ray=new THREE.Ray(new V(x+dx*u-dz*2,base+y,z+dz*u+dx*2),new V(dz,0,-dx));
    let distance=Infinity,name=null,rgb;
    for(const t of tris){
      const target=ray.intersectTriangle(...t.t,true,new V());
      if(target&&ray.origin.distanceTo(target)<distance){
        distance=ray.origin.distanceTo(target);
        name=t.key;rgb=t.rgb;
      }
    }
    if(depth===-1.17)assert.ok(rgb[0]>3*Math.max(rgb[1],rgb[2]));
    assert.equal(name,key,'material at '+[j,u,y]);
    assert.ok(Math.abs(distance-2-depth)<.055,'depth at '+[j,u,y,distance-2]);
  };
  const reference=b.h-7.61;
  const brackets=[12.95,18.94,24.93,30.92,36.91,42.90,48.89];
  for(const s of [reference,reference+3.04]){
    const raw=s+6.01;
    const red=wall.filter(([,v,h,r,g,b])=>r>1.5*Math.max(g,b)&&Math.abs(v-1.17)<.21&&h>raw+.72&&h<raw+1.4);
    const rear=wall.filter(([,v,h])=>Math.abs(v+.41)<.25&&h>raw+1.68&&h<raw+2.86);
    console.log('RS_1724',s,{front:red.length,back:rear.length});
    assert.ok(red.length>140&&rear.length>80);
    for(const mid of [2.26,5.23,8.55,11.31])hit(mid-.2,s+1.41,'winGlassModern',-.98);
    for(const u of brackets.slice(0,-1)){
      assert.ok(red.some(x=>x[0]>u&&x[0]<u+5.99));
      assert.ok(rear.some(x=>x[0]>u&&x[0]<u+5.99));
      hit(u+3,s+.12,'plasterClean',-1.16);
      hit(u+1.8,s+.97,'plasterClean',-1.17);
      hit(u+1.8,s+1.426,'anthraciteMetal',-1.2);
      hit(u+1.8,s+2.24,'winGlassModern',.41);
      hit(u+4.49,s+2.24,'winGlassModern',.41);
      hit(u+5.71,s+2.04,'plasterClean',-.045);
      hit(u+2.84,s+2.04,'plasterClean',.29);
    }
  }
  for(const u of [3.28,24.82,47.26])hit(u,12.83,'plasterClean',-1.23);
  for(const u of brackets.slice(0,-1)){
    hit(u+1.8,2.50,'winGlassModern',.17);
    hit(u+1.8,5.25,'winGlassModern',.17);
  }
}

{
  const [x,z]=p[3],[a,c]=p[0],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  const wall=cloud.map(([u,v,y])=>[(u-x)*dx+(v-z)*dz,(v-z)*dx-(u-x)*dz,y]);
  const hit=(u,y,key,depth)=>{
    const ray=new THREE.Ray(new V(x+dx*u-dz,base+y,z+dz*u+dx),new V(dz,0,-dx));
    let best=Infinity,material;
    for(const {t,key} of tris){
      const pt=ray.intersectTriangle(...t,false,new V());
      if(pt&&pt.distanceTo(ray.origin)<best){best=pt.distanceTo(ray.origin);material=key;}
    }
    assert.equal(material,key,[u,y]);
    assert.ok(Math.abs(best-1-depth)<.003,[u,y,best-1,depth]);
  };
  const med=vs=>vs.map(q=>q[1]).sort((a,b)=>a-b)[Math.floor(vs.length/2)];
  const upper=wall.filter(([,v,y])=>y>16.36&&y<17.93&&Math.abs(v)<.6);
  const face=upper.filter(([u])=>u>6.1&&u<8.34);
  const post=upper.filter(([u])=>Math.abs(u-9.72)<.19);
  assert.ok(face.length>=73&&post.length>=10);
  assert.ok(Math.abs(med(face)-med(post)-.51)<.01);
  for(const drop of [0,3.04]){
    const y=b.h-2.57-drop;
    const jamb=wall.filter(([u,v,h])=>Math.abs(u-10.9)<.13&&v<-.11&&v>-.61&&Math.abs(h-y-6.01)<.73);
    assert.ok(jamb.length>=4,[drop,jamb.length]);
    for(const u of [9.18,10.48])hit(u,y,'winGlassModern',.54);
    hit(9.72,y,'trimWhite',.508);
    for(const u of [6.8,8.43,11.02,13.85])hit(u,y,'plasterClean',0);
  }
  for(const [u,v,w,count] of [[6.73,-.74,.17,3],[16.38,-.90,.24,5]]){
    const stack=wall.filter(([s,t,h])=>Math.abs(s-u)<.12&&Math.abs(t-v)<.14&&h>20.2);
    assert.ok(stack.length>=count);
    assert.ok(Math.abs(Math.max(...stack.map(q=>q[2]))-20.74)<.01);
    hit(u,b.h+.97,'anthraciteMetal',-v-w/2);
  }
  console.log('RS_1724 end',face.length,'wall returns,',post.length,'on recessed post');
}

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
const b=models.find(q=>q.i===2827),p=structuredClone(b.p);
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
    if(t.some(p=>p.y>base+1.6)&&t.some(p=>p.y<base+8))tris.push({key,t});
  }
}
const cloud=[];
for(const name of ['-1_6','-2_6','-2_7']){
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
    if((y>7.5&&y<9.72)||(y>4&&y<15.5&&x< -91&&z>524))cloud.push([x,z,y]);
  }
}
for(const [j,n] of [[26,12],[31,5],[0,10],[1,0],[34,0]]){
  const [x,z]=p[j],[a,c]=p[(j+1)%p.length],D=Math.hypot(a-x,c-z);
  const dx=(a-x)/D,dz=(c-z)/D;
  const wall=cloud.map(([u,v,y])=>[(u-x)*dx+(v-z)*dz,(v-z)*dx-(u-x)*dz,y])
    .filter(([u,v])=>u>0&&u<D&&v> -2.2&&v<.6);
  const sample=(u,y)=>{
    const ray=new THREE.Ray(new V(x+dx*u-dz*2,base+y,z+dz*u+dx*2),new V(dz,0,-dx));
    let distance=Infinity,key=null;
    for(const t of tris){
      const hit=ray.intersectTriangle(...t.t,true,new V());
      if(hit&&ray.origin.distanceTo(hit)<distance){distance=ray.origin.distanceTo(hit);key=t.key;}
    }
    return {key,depth:distance-2};
  };
  if(j===0){
    // Isolate the first pass by depth. The dark slit, spandrel
    // and high lights must remain distinct over the full length.
    for(const mid of [1.57,4.49,7.49,10.52,13.50,16.49,19.46,22.43,25.39,28.27]){
      for(const [lo,hi,y] of [[7.21,7.92,2.88],[8.65,11.31,5.58]]){
        const recessed=wall.filter(([u,v,h])=>Math.abs(u-mid)<1.12&&v< -1.7&&h>lo&&h<hi);
        assert.ok(recessed.length>5,[mid,lo,recessed.length]);
        for(const offset of [-.61,.61]){
          const hit=sample(mid+offset,y);
          assert.equal(hit.key,'winGlassModern');
          assert.ok(Math.abs(hit.depth-.34)<.001);
        }
        assert.equal(sample(mid,y).key,'trimWhite');
      }
      for(const y of [2.07,3.55,7.44])assert.equal(sample(mid,y).key,'plasterClean');
    }
    const uprights=wall.filter(([,v,h])=>h>7.2&&h<7.99&&v> -1.45&&v< -1.17);
    for(let i=1;i<n;i++){
      assert.ok(uprights.some(([u])=>Math.abs(u-i*2.99)<.35),'missing pier '+i);
      assert.equal(sample(i*2.99,5.4).key,'plasterClean');
    }
    console.log('RS_2827',j,{uprights:uprights.length});
    continue;
  }
  if(j===1||j===34){
    for(const y of [2.58,5.7])for(let u=1;u<D-1;u+=.67)
      assert.equal(sample(u,y).key,'plasterClean');
    assert.ok(wall.filter(([,v,h])=>Math.abs(v)<.5&&h>6.4&&h<12.5).length>600);
    continue;
  }
  const posts=wall.filter(([,v,y])=>v> -1.45&&v<-.35&&y>8.34&&y<8.90).map(p=>p[0]);
  const top=wall.filter(([,v,y])=>v>-.7&&v<0&&y>9.6&&y<9.72);
  assert.ok(top.length>12);
  let runs=0,glass=false;
  for(let u=.01;u<D;u+=.05){
    const hit=sample(u,3.87);
    if(hit.key==='winGlassModern'){
      assert.ok(Math.abs(hit.depth-.165)<.001);
      if(!glass){
        runs++;
        assert.ok(posts.some(t=>Math.abs(t-(u-.155))<.20),'missing left post '+j+' '+u);
      }
      glass=true;
    }else if(glass){
      assert.ok(posts.some(t=>Math.abs(t-(u+.155))<.20),'missing right post '+j+' '+u);
      glass=false;
    }
  }
  assert.equal(runs,n);
  const u=j===26?2.12:6.84;
  assert.equal(sample(u,3.42).key,'plasterClean');
  assert.equal(sample(u,4.37).key,'plasterClean');
  assert.equal(sample(u,3.58).key,'winFrameDark');
  if(j===31)assert.equal(sample(17,3.87).key,'plasterClean');
  console.log('RS_2827',j,{runs,returns:posts.length});
}

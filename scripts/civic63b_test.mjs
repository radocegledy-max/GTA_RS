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
for(const [id,tiles,edges] of [
  [2115,['-1_6','0_6'],[4]], [4502,['-8_-4'],[0,1,4,5]]
]){
  const b=models.find(q=>q.i===id),before=structuredClone(b),base=b.yg+.14;
  const bucket=new BucketBuilder(),grid=new SpatialCollisionGrid(),tris=[],cloud=[];
  buildLoD3Buildings([b],dem,mats,bucket,grid,survey);
  assert.deepEqual(b,before);
  for(const [key,q] of bucket.buckets){
    assert.ok(q.pos.every(Number.isFinite));
    for(let k=0;k<q.idx.length;k+=3)
      tris.push({key,t:[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))});
  }
  const xs=b.p.map(q=>q[0]),zs=b.p.map(q=>q[1]);
  const x0=Math.min(...xs)-2,x1=Math.max(...xs)+2,z0=Math.min(...zs)-2,z1=Math.max(...zs)+2;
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
      const x=X(k)-bx,z=Z(k)-bz,y=Y(k)-base;
      if(x>x0&&x<x1&&z>z0&&z<z1&&y>0&&y<11)cloud.push([x,z,y,data[36+6*size+k]]);
    }
  }
  for(const j of edges){
    const [x,z]=b.p[j],[a,c]=b.p[(j+1)%b.p.length],len=Math.hypot(a-x,c-z);
    const dx=(a-x)/len,dz=(c-z)/len,edge=id+'_'+j;
    const wall=cloud.map(([u,v,y,r])=>[(u-x)*dx+(v-z)*dz,(v-z)*dx-(u-x)*dz,y,r])
      .filter(([u,v])=>u>0&&u<len&&v> -2.35&&v<3);
    const check=(u,y,material,depth)=>{
      const ray=new THREE.Ray(new V(x+dx*u-dz*1.35,base+y,z+dz*u+dx*1.35),new V(dz,0,-dx));
      let distance=Infinity,key=null;
      for(const {t,key:k} of tris){
        const hit=ray.intersectTriangle(...t,true,new V());
        if(hit&&ray.origin.distanceTo(hit)<distance){distance=ray.origin.distanceTo(hit);key=k;}
      }
      const message=[edge,u,y,key,distance].join(' ');
      assert.equal(key,material,message);
      if(depth!==undefined)assert.ok(Math.abs(distance-1.35-depth)<.002,message);
    };
    if(edge==='2115_4'){
      assert.equal(b.h,3.78);
      assert.equal(b.surveyRidge,4.64);
      assert.equal(survey.surveyViews[edge][0],'1776945901.746523.jpg');
      for(const mid of [2.1,5.7,9.3,12.93,16.6,20.31,24.09,27.61,31.11]){
        check(mid+.23,1.3,'plasterClean',.105);
        check(mid+.23,2.7,mid<22?'plasterClean':'winGlassModern',mid<22?.105:.086);
      }
      const panels=tris.filter(({t})=>t.some(p=>Math.abs(p.y-base-4.64)<.00001)
        &&t.some(p=>Math.abs(p.y-base-4.21)<.00001));
      assert.equal(panels.length,2*145);
      for(let k=0;k<15;k++){
        const end=2.17+2.194*k;
        const upper=wall.filter(([u,v,y])=>Math.abs(u-end)<.68&&y>4.49&&y<4.8&&v>-.83&&v<.2);
        assert.ok(upper.length>=2,'unconfirmed high edge '+k);
        const row=panels.filter(({t})=>t.some(p=>Math.abs((p.x-x)*dx+(p.z-z)*dz-end)<.001));
        assert.equal(row.length,k===0?10:20);
      }
    }else if(edge==='4502_0'){
      for(const u of [8.18,10.69,17.11]){
        check(u,2.9,'winGlassModern',2.10);
        check(u,1.6,'plasterClean',1.95);
        check(u,.21,'plasterClean',0);
        check(u,4.76,'plasterClean',0);
      }
      check(2.4,1.63,'plasterClean',0);
      check(23.6,1.63,'plasterClean',0);
      const back=wall.filter(([u,v,y])=>u>3&&u<22.9&&v> -2.15&&v< -1.75&&y>1&&y<3.8);
      assert.ok(back.length>500);
      for(const level of [.49,4.28]){
        const count=wall.filter(([u,v,y])=>u>3&&u<22.9&&v> -1.63&&v<-.39&&Math.abs(y-level)<.15).length;
        assert.ok(count>130);
      }
    }else if(edge==='4502_4'){
      for(const u of [2.21,5.04,8.35,14.23,17.07]){
        check(u+.21,2.48,'winGlassModern',1.05);
        check(u+.21,3.43,'winGlassModern',1.05);
        check(u,.83,'plasterClean',.9);
      }
      check(11.25,.98,'winGlassModern',1.05);
      check(11.25,4.52,'plasterClean',0);
      const back=wall.filter(([u,v,y])=>u>.32&&u<18.36&&v> -1.37&&v<-.74&&y>1&&y<3.8);
      assert.ok(back.length>500);
    }else if(edge==='4502_1'){
      for(const u of [4.34,9.13,17.7,18.89])check(u,3.08,'winGlassModern',.15);
    }else if(edge==='4502_5'){
      for(const u of [15.49,17.23,18.56])check(u,2.97,'winGlassModern',.15);
      check(11.21,2.97,'plasterClean',0);
    }
    console.log(edge,wall.length,'returns');
  }
}

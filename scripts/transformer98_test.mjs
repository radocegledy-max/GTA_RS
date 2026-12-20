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
{ const id=4043,tiles=['-22_-3'],edges=[0,2];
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
      .filter(([u,v])=>u>0&&u<len&&v> -2&&v<3);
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
    const median=vs=>vs.map(q=>q[1]).sort((a,b)=>a-b)[Math.floor(vs.length/2)];
    const section=(l,r)=>wall.filter(([u,v,y])=>u>l&&u<r&&v> -1.7&&v<.45&&y>.61&&y<3.05);
    const back=j===0?section(1.08,3.52):section(6.18,8.75);
    const plaster=section(4.1,5.51),d=j===0?.84:.80;
    assert.ok(back.length>=59&&plaster.length>=37);
    assert.ok(Math.abs(median(plaster)-median(back)-d)<.07);
    for(const u of j===0?[1.23,3.3]:[6.43,7.46,8.52]){
      check(u,1.475,'plasterClean',d-.04);
      check(u,1.54,'anthraciteMetal',d);
    }
    check(5.3,1.8,'plasterClean',0);
    if(j===0){
      check(2.28,1.54,'plasterClean',d);
      check(2.585,2.08,'plasterClean',d-.0255);
      check(7.84,1.53,'plasterClean',-.091);
    }else{
      for(const u of [1.91,3.74]){
        check(u,1.76,'plasterClean',-.12);
        check(u,1.82,'anthraciteMetal',-.08);
      }
      check(2.77,1.78,'plasterClean',0);
    }
    console.log(edge,'recess',d,'m, SRF1',back.length,plaster.length);
  }
}

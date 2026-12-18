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
  [3039,['-7_7'],[1,3]]
]){
  const b=models.find(q=>q.i===id),before=structuredClone(b),base=b.yg+.14;
  const bucket=new BucketBuilder(),grid=new SpatialCollisionGrid(),tris=[],cloud=[];
  buildLoD3Buildings([b],dem,mats,bucket,grid,survey);
  assert.deepEqual(b,before);
  for(const [key,q] of bucket.buckets){
    assert.ok(q.pos.every(Number.isFinite));
    for(let k=0;k<q.idx.length;k+=3)
      tris.push({key,color:new THREE.Color().fromArray(q.col,q.idx[k]*3).getHexString(),t:[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))});
  }
  const xs=b.p.map(q=>q[0]),zs=b.p.map(q=>q[1]);
  const x0=Math.min(...xs)-5,x1=Math.max(...xs)+5,z0=Math.min(...zs)-5,z1=Math.max(...zs)+5;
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
      if(x>x0&&x<x1&&z>z0&&z<z1&&y>0&&y<14.5)cloud.push([x,z,y,data[36+6*size+k]]);
    }
  }
  for(const j of edges){
    const [x,z]=b.p[j],[a,c]=b.p[(j+1)%b.p.length],len=Math.hypot(a-x,c-z);
    const dx=(a-x)/len,dz=(c-z)/len,edge=id+'_'+j;
    const wall=cloud.map(([u,v,y,r])=>[(u-x)*dx+(v-z)*dz,(v-z)*dx-(u-x)*dz,y,r])
      .filter(([u,v])=>u>0&&u<len&&v> -2.55&&v<4.2);
    const check=(u,y,material,depth)=>{
      const ray=new THREE.Ray(new V(x+dx*u-dz*2.5,base+y,z+dz*u+dx*2.5),new V(dz,0,-dx));
      let distance=Infinity,key=null,color=null;
      for(const {t,key:k,color:hex} of tris){
        const hit=ray.intersectTriangle(...t,true,new V());
        if(hit&&ray.origin.distanceTo(hit)<distance){distance=ray.origin.distanceTo(hit);key=k;color=hex;}
      }
      const message=[edge,u,y,key,distance].join(' ');
      assert.equal(key,material,message);
      if(depth!==undefined)assert.ok(Math.abs(distance-2.5-depth)<.002,message);
      return color;
    };
    const pos=(u,d)=>[x+dx*u-dz*d,z+dz*u+dx*d];
    const down=(u,d,originY,expected)=>{
      const [x,z]=pos(u,d),ray=new THREE.Ray(new V(x,base+originY,z),new V(0,-1,0));
      const hits=tris.map(t=>ray.intersectTriangle(...t.t,true,new V())).filter(Boolean);
      assert.ok(hits.length&&Math.abs(Math.max(...hits.map(p=>p.y-base))-expected)<.003,[u,d,hits.map(p=>p.y-base)]);
    };
    if(j===1){
      for(const mid of [11.70,12.20]){
        const count=wall.filter(([u,v,y])=>Math.abs(mid-u)<.13&&v>.49&&v<.78&&y>.77&&y<4.2).length;
        assert.ok(count>=9,[mid,count]);
        for(const y of [.86,2.1,3.8])check(mid,y,'anthraciteMetal',-.674);
      }
      check(11.95,2.355,'anthraciteMetal',-.666);
      check(11.95,2.45,'plasterClean',0);
      assert.ok(grid.contains(...pos(11.95,.64)));
      assert.ok(!grid.contains(...pos(11.95,.92)));
    }else{
      // Raw SRF1 heights use the local pavement .48 m above datum.
      const count=(l,r,s,t,h)=>wall.filter(([u,v,y])=>u>l&&u<r&&v>s&&v<t&&Math.abs(y-h)<.12).length;
      for(const [l,r,h] of [[5.50,7.36,.96],[7.56,7.83,.8],[7.83,8.06,.64],[8.07,8.76,.48]]){
        const n=count(l,r,.05,1.58,h);
        console.log(edge,l,r,h,n,'returns');
        assert.ok(n>0,[edge,l,r,n]);
      }
      assert.ok(count(4.9,8.56,.04,.57,3.84)>=7);
      assert.ok(count(4.9,8.56,1.48,1.78,3.52)>=7);
      for(const [u,h] of [[5.6,.48],[7.38,.48],[7.63,.32],[7.89,.16]])down(u,.79,1.95,h);
      for(const d of [.45,1.56])down(6.52,d,3.75,3.36-.32*d/1.74);
      check(6.39,1.89,'anthraciteMetal',-.05);
      check(6.56,1.89,'shopGlass',.24);
      assert.ok(grid.contains(...pos(7.88,1.12)));
      assert.ok(!grid.contains(...pos(8.22,1.12)));
      assert.equal(grid.ceilings.length,1);
      assert.ok(Math.abs(grid.ceilings[0].y-base-2.95)<.002);
    }
    console.log(edge,'measured access details OK');
  }
}

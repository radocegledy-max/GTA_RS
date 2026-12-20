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
  [5043,['1_-3'],[0,2,6,7,9]]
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
      const ray=new THREE.Ray(new V(x+dx*u-dz*1.26,base+y,z+dz*u+dx*1.26),new V(dz,0,-dx));
      let distance=2.14,key=null,color=null;
      for(const {t,key:k,color:hex} of tris){
        const hit=ray.intersectTriangle(...t,true,new V());
        if(hit&&ray.origin.distanceTo(hit)<distance){distance=ray.origin.distanceTo(hit);key=k;color=hex;}
      }
      const message=[edge,u,y,key,distance].join(' ');
      assert.equal(key,material,message);
      if(depth!==undefined)assert.ok(Math.abs(distance-1.26-depth)<.002,message);
      return color;
    };
    if(j===0){
      for(const [x,d] of [[1.24,.25],[2.64,.22],[4.21,.27]]){
        assert.equal(check(x,3.06,'plasterClean'),'645d63');
        assert.equal(check(x,4.45,'plasterClean'),'93919a');
        check(x,5.9,'winGlassModern',d);
      }
      check(6.51,5.63,'plasterClean',0);
      check(6.51,6.53,'winGlassModern',.26);
      check(9.04,5.85,'winGlassModern',.28);
      check(11.47,2.56,'winGlassModern',.33);
      check(16.32,5.85,'winGlassModern',.15);
      check(16.32,2.65,'plasterClean',0);
      check(1.93,9.54,'anthraciteMetal',.259);
      check(1.93,9.69,null);
      check(14.62,7.89,null);
      check(.21,7.86,'plasterClean',0);
      assert.ok(wall.filter(([a,b,y])=>a>1.8&&a<12&&Math.abs(b-.38)<.35&&y>7.23&&y<7.68).length>39);
    }
    if(j===2){
      check(3.42,5.71,'winGlassModern',.15);
      check(5.41,7.82,null);
    }
    if(j===6||j===7){
      check(2.42,3.98,'plasterClean',0);
      check(2.42,5.68,null);
    }
    if(j===7){
      check(6.78,3.08,'plasterClean',-.4);
      assert.ok(wall.filter(([a,b,y])=>a>5.6&&a<7.7&&b> -1.35&&b<-.95&&y>2.65&&y<3.56).length>14);
      assert.ok(wall.filter(([a,b,y])=>a>1&&a<7.7&&b> -1.82&&b< -1.33&&y>3.74&&y<4.42).length>32);
    }
    if(j===9){
      check(.77,9.34,'plasterClean',-.865);
      check(1.71,7.94,'plasterClean',0);
      assert.ok(wall.filter(([a,b,y])=>a>.25&&a<1.17&&b> -1.36&&b<-.68&&y>8.34&&y<9.5).length>20);
    }
    console.log(edge,wall.length,'SRF1 returns');
  }
  const [x,z]=b.p[0],[a,c]=b.p[1],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  for(const [u,v,h] of [[-.94,8,4.34],[3.17,11.86,4.34],[8.46,7,7.53],[.26,4.56,8.23]]){
    const hits=[];
    const ray=new THREE.Ray(new V(x+dx*u+dz*v,base+12,z+dz*u-dx*v),new V(0,-1,0));
    for(const {t,key} of tris)if(key.includes('roof')){
      const hit=ray.intersectTriangle(...t,true,new V());
      if(hit)hits.push(hit.y-base);
    }
    assert.equal(hits.length,1,[u,v,hits]);
    assert.ok(Math.abs(hits[0]-h)<.002,[u,v,hits]);
  }
}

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
  [3082,['-5_8','-4_8'],[1,17]]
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
      const ray=new THREE.Ray(new V(x+dx*u-dz*3.2,base+y,z+dz*u+dx*3.2),new V(dz,0,-dx));
      let distance=Infinity,key=null,color=null;
      for(const {t,key:k,color:hex} of tris){
        const hit=ray.intersectTriangle(...t,true,new V());
        if(hit&&ray.origin.distanceTo(hit)<distance){distance=ray.origin.distanceTo(hit);key=k;color=hex;}
      }
      const message=[edge,u,y,key,distance].join(' ');
      assert.equal(key,material,message);
      if(depth!==undefined)assert.ok(Math.abs(distance-3.2-depth)<.002,message);
      return color;
    };
    // The full-length high strip in SRF1 sits in front of the
    // footprint, but only one end continues down to grade.
    const west=j===1,front=west?1.84:1.98;
    const [left,right]=west?[1.1,11.50]:[8.3,17.92];
    const over=wall.filter(([u,v,y])=>u>left&&u<right&&y>7.90&&y<9.09&&Math.abs(v-front)<.22);
    const setBack=wall.filter(([u,v,y])=>u>left&&u<right&&y>1.22&&y<3.86&&Math.abs(v)<.29);
    const forward=wall.filter(([u,v,y])=>(west?u>12.2:u>1.48&&u<7.64)&&y>1.22&&y<3.74&&Math.abs(v-front)<.31);
    assert.ok(over.length>40&&setBack.length>32&&forward.length>36,[edge,over.length,setBack.length,forward.length]);
    const mid=west?6.41:13.66;
    assert.ok(wall.filter(([u,v,y])=>Math.abs(u-mid)<.42&&v>1.12&&v<1.78&&y>1.18&&y<3.8).length>=4);
    const sample=west?5.76:11.44;
    const pos=(u,d)=>[x+dx*u-dz*d,z+dz*u+dx*d];
    const point=(u,d)=>{const [x,z]=pos(u,d);return {x,z};};
    assert.ok(grid.contains(...pos(mid,1.31)));
    assert.ok(grid.contains(...pos(west?14.16:4.2,1)));
    assert.ok(!grid.contains(...pos(sample,1)));
    assert.ok(!grid.contains(...pos(sample,front+.18)));
    assert.ok(Math.abs(grid.ceilingAlong(point(sample,.5),point(sample,2.52))-base-3.19)<.002);
    check(sample,2.34,'plasterClean',0);
    check(sample,4.05,'plasterClean',-front);
    check(mid,2.21,'plasterClean',-1.59);
    for(const axis of west?[8.17,11.16,14.18,16.84]:[3.42,5.84]){
      check(axis,6.11,'trimWhite',.138-front);
      for(const d of [-.47,.47])check(axis+d,6.11,'winGlassModern',.17-front);
    }
    const [X,Z]=pos(sample,1.34);
    for(const [key,dy,direction] of [['roofSoffit',3.19,1],['roofFlatWhite',8.32,-1]]){
      const ray=new THREE.Ray(new V(X,base+(direction===1?1:13),Z),new V(0,direction,0));
      const hits=tris.filter(t=>t.key===key).map(t=>ray.intersectTriangle(...t.t,true,new V())).filter(Boolean);
      assert.ok(hits.length&&hits.every(p=>Math.abs(p.y-base-dy)<.003),[j,key]);
    }
    console.log(edge,'high / set-back / low facade samples',over.length,setBack.length,forward.length);
  }
}

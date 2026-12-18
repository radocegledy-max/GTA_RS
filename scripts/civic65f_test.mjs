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
    if(t.some(p=>p.y>base+7.82)&&t.some(p=>p.y<base+12))tris.push({key,t});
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
    if(y>12.85&&y<15.72)cloud.push([x,z,y]);
  }
}
const [x,z]=[-60.827,483.85275],L=Math.hypot(-27.1,59.5),dx=-27.1/L,dz=59.5/L;
const wall=cloud.map(([u,v,y])=>[(u-x)*dx+(v-z)*dz,(v-z)*dx-(u-x)*dz,y])
  .filter(([u,v])=>u>0&&u<L&&v> -5.3&&v<.35);
const hit=(u,y,key,depth)=>{
  const ray=new THREE.Ray(new V(x+dx*u-dz*1.3,base+y,z+dz*u+dx*1.3),new V(dz,0,-dx));
  let distance=Infinity,name=null;
  for(const t of tris){
    const target=ray.intersectTriangle(...t.t,true,new V());
    if(target&&ray.origin.distanceTo(target)<distance){
      distance=ray.origin.distanceTo(target);
      name=t.key;
    }
  }
  assert.equal(name,key,'material at '+[u,y]);
  assert.ok(Math.abs(distance-1.3-depth)<.002,'depth at '+[u,y,distance-1.3]);
};
const runs=[
  [1.07,2.98,4.78,6.58,8.33,10.13,11.93,13.73,15.58,17.32,18.93,20.77,22.62,24.13],
  [25.07,26.82,28.48,30.12,32.17,33.77,35.83,37.58,39.27,40.98,42.77,44.58,
    46.58,48.48,50.02,51.73,53.68,55.43,57.23,58.98,60.93,62.48,64.23]
];
for(const [y,plane,glass,low,high,minAxes] of [[8.61,0,.595,13.05,13.62,37],[10.63,4.595,4.76,15.11,15.54,32]]){
  const anchors=wall.filter(([,v,h])=>Math.abs(v+glass)<.35&&h>low&&h<high).map(a=>a[0]);
  let spans=0,axes=0;
  for(const posts of runs)for(const [j,u] of posts.entries()){
    if(anchors.some(t=>Math.abs(u-t)<.23))axes++;
    hit(u,y,'plasterClean',plane);
    if(!j)continue;
    const mid=(posts[j-1]+u)*.5;
    hit(mid,y,'winGlassModern',glass);
    hit(u-.13,y,'winFrameDark',glass+.015);
    if(!plane)hit(mid,8.07,'plasterClean',plane);
    hit(mid,plane?11.05:9.12,'plasterClean',plane);
    spans++;
  }
  hit(24.6,y,'plasterClean',plane);
  console.log('RS_2827',{y,spans,axes,returns:anchors.length});
  assert.equal(spans,35);
  assert.ok(axes>=minAxes);
}

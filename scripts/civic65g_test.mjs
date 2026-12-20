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
const b=models.find(q=>q.i===1725),p=structuredClone(b.p);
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
    if(t.some(p=>p.y>base-.1)&&t.some(p=>p.y<base+12))tris.push({key,t});
  }
}
const cloud=[];
for(const name of ['-11_12','-11_13','-10_13']){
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
    if(y>0&&y<9)cloud.push([x,z,y]);
  }
}
for(const j of [2,3,5]){
  const [x,z]=p[j],[a,c]=p[j+1],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  const wall=cloud.map(([u,v,y])=>[(u-x)*dx+(v-z)*dz,(v-z)*dx-(u-x)*dz,y])
    .filter(([u,v])=>u>0&&u<L&&v> -2.35&&v<1.6);
  const hit=(u,y,key,depth)=>{
    const ray=new THREE.Ray(new V(x+dx*u-dz*2,base+y,z+dz*u+dx*2),new V(dz,0,-dx));
    let distance=Infinity,name=null;
    for(const t of tris){
      const target=ray.intersectTriangle(...t.t,true,new V());
      if(target&&ray.origin.distanceTo(target)<distance){
        distance=ray.origin.distanceTo(target);
        name=t.key;
      }
    }
    assert.equal(name,key,'material at '+[j,u,y]);
    assert.ok(Math.abs(distance-2-depth)<.055,'depth at '+[j,u,y,distance-2]);
  };
  if(j===2){
    for(const u of [5.64,7.56,11.67,13.43])hit(u,6.11,'winGlassModern',.39);
    for(const u of [2.72,4.79,8.43,14.20,16.76])hit(u-.18,1.42,'shopGlass',.5);
    for(const u of [1.32,3.43,10.22,15.46,17.42,18.64])hit(u,6.10,'plasterClean',0);
    const solid=wall.filter(([u,v,y])=>u>14.45&&u<18.6&&Math.abs(v)<.25&&y>5.53&&y<6.69);
    assert.ok(solid.length>34);
  }else if(j===3){
    for(const u of [3.76,5.76,7.89,10.91,13.79])hit(u,6.14,'winGlassModern',1.50);
    for(const u of [3.70,5.73])hit(u,2.50,'winGlassModern',1.42);
    for(const u of [7.85,13.75]){
      hit(u-.18,1.43,'shopGlass',1.34);
      hit(u,2.80,'anthraciteMetal',u<8?.36:.03);
      const hood=wall.filter(([x,v,y])=>Math.abs(x-u)<.55&&v>-.83&&y>2.65&&y<2.97);
      assert.ok(hood.length>=2,'hood '+u);
    }
    for(const u of [1.33,4.82,6.84,9.44,12.12])hit(u,5.91,'plasterClean',1.10);
    hit(7,.43,'plasterClean',0);
    hit(7,8.56,'anthraciteMetal',0);
    const back=wall.filter(([,v,y])=>Math.abs(v+1.10)<.16&&y>3.64&&y<5.37);
    assert.ok(back.length>330);
  }else{
    const median=(rows,j=1)=>rows.map(q=>q[j]).sort((a,b)=>a-b)[Math.floor(rows.length/2)];
    for(const x of [7.39,13.37,19.35,25.33]){
      const facade=(a,b)=>wall.filter(([u,v,y])=>Math.abs(u-x)<2&&y>a&&y<b&&v> -1.55&&v<.47);
      const plaster=facade(3.76,4.76),bottom=facade(1.98,3.18),top=facade(5.16,6.83);
      assert.ok(plaster.length>=35&&bottom.length>=13&&top.length>=19);
      assert.ok(Math.abs(median(plaster)-median(bottom)-1.34)<.05);
      assert.ok(Math.abs(median(plaster)-median(top)-.39)<.05);
      const jamb=wall.filter(([u,v,y])=>u>x+2.01&&u<x+2.58&&v> -1.03&&v<-.33&&y>1.66&&y<3.12);
      assert.ok(jamb.length>=4&&Math.abs(median(jamb,0)-x-2.32)<.09);
      for(const [y,d] of [[2.34,1.34],[5.42,.39]]){
        for(const m of [-1.2,0,1.2])hit(x+m,y,'trimWhite',d-.032);
        for(const m of [-1.8,-.6,.6,1.8])hit(x+m,y,'winGlassModern',d);
      }
      hit(x+.46,6.20,'trimWhite',.337);
      hit(x+2.41,2.34,'plasterClean',0);
      hit(x+2.42,5.42,'winGlassModern',.39);
      hit(x+.34,4.14,'plasterClean',0);
    }
    const apron=wall.filter(([u,v,y])=>u>6.49&&u<9.5&&v> -1.11&&v<-.68&&y>1.05&&y<1.78);
    assert.ok(apron.length>20);
    hit(7.85,1.32,'plasterClean',1.01);
    hit(7.85,2.21,'winGlassModern',1.34);
    for(const u of [.99,2.95])for(const y of [2.41,6.14])hit(u,y,'winGlassModern',.28);
  }
  console.log('RS_1725',j,{returns:wall.length});
}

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
const b=models.find(q=>q.i===3111),p=structuredClone(b.p);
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
    if(t.some(p=>p.y>base-.1)&&t.some(p=>p.y<base+11.8))tris.push({key,t});
  }
}
const cloud=[];
{
  const data=gunzipSync(asset('scan-tiles/t_0_1.srf.gz'));
  assert.equal(data.toString('ascii',0,4),'SRF1');
  const size=data.readUInt32LE(4);
  const [X,Y,Z]=[0,1,2].map(j=>{
    const lo=data.readFloatLE(8+j*4),step=data.readFloatLE(20+j*4)/65535;
    let val=0;
    return k=>lo+((val=(val+data.readUInt16LE(36+2*(j*size+k)))&65535)*step);
  });
  for(let k=0;k<size;k++){
    const x=X(k)-bx,z=Z(k)-bz,y=Y(k)-base;
    if(x>10&&x<59&&z>96&&z<155&&y>-.15&&y<11.73)cloud.push([x,z,y]);
  }
}
for(const j of [1,31,36,38]){
  const [x,z]=p[j],[a,c]=p[(j+1)%p.length],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  const wall=cloud.map(([u,v,y])=>[(u-x)*dx+(v-z)*dz,(v-z)*dx-(u-x)*dz,y])
    .filter(([u,v])=>u>0&&u<L&&v> -2.35&&v<1.6);
  const hit=(u,y,key,depth)=>{
    const ray=new THREE.Ray(new V(x+dx*u-dz*2,base+y,z+dz*u+dx*2),new V(dz,0,-dx));
    const point=new V();
    let distance=Infinity,name=null;
    for(const t of tris){
      const target=ray.intersectTriangle(...t.t,true,point);
      if(target&&ray.origin.distanceTo(target)<distance){
        distance=ray.origin.distanceTo(target);
        name=t.key;
      }
    }
    assert.equal(name,key,'material at '+[j,u,y]);
    assert.ok(Math.abs(distance-2-depth)<.002,'depth at '+[j,u,y,distance-2]);
  };
  if(j===31){
    const axes=[2.05,3.8,6.11,7.88,11.14,12.86,15.14,16.87];
    const median=points=>{
      const values=points.map(q=>q[1]).sort((a,b)=>a-b);
      return (values[Math.floor(values.length/2)]+values[Math.floor((values.length-1)/2)])/2;
    };
    for(const [lo,hi,sill,depth] of [[3.86,5.85,3.64,.25],[8.33,10.31,8.26,.32]]){
      const section=wall.filter(([,v,h])=>Math.abs(v)<.9&&h>lo&&h<hi);
      const piers=section.filter(([x])=>axes.every(u=>Math.abs(u-x)>.82));
      const openings=section.filter(([x])=>axes.some(u=>Math.abs(u-x)<.44));
      assert.ok(Math.abs(median(piers)-median(openings)-depth)<.01);
      for(const u of axes){
        const inset=section.filter(([x])=>Math.abs(x-u)<.45);
        assert.ok(inset.length>=6&&median(piers)-median(inset)>.15,[u,lo,inset.length]);
        hit(u+.23,sill+.71,'sashPane',depth);
        hit(u,sill-.11,'plasterClean',-.136);
      }
      hit(9.51,lo+.71,'plasterClean',-.086);
      hit(9.13,lo+.71,'plasterClean',0);
    }
    hit(9.64,6.68,'plasterClean',-.13);
    hit(9.64,11.45,'plasterClean',-.31);
    continue;
  }
  const axes=j===1?[2.25,4.62,6.51,8.92,11.42,13.88,16.02,18.28]:
    j===36?[1.53,3.94,5.56,8.27,11.04,13.71,15.28,17.56]:[3.2,11.62];
  for(const u of axes){
    for(const sill of j===38?[3.72,7.74]:[3.66,7.76]){
      for(const delta of [-.69,0,.69])hit(u+delta,sill-.11,'plasterClean',-.136);
      hit(u+.27,sill+.67,'sashPane',.166);
    }
    hit(u,2.61,'plasterClean',-.24);
    hit(u,6.68,'plasterClean',-.13);
  }
  const median=(s,t)=>wall.filter(([u,v,h])=>u>1&&u<5.4&&v>-.3&&v<.52&&h>s&&h<t)
    .map(q=>q[1]).sort((a,b)=>a-b);
  const mid=list=>list[Math.floor(list.length/2)];
  const low=median(2.52,2.71),face=median(2.84,3.21);
  assert.ok(low.length>10&&face.length>10);
  assert.ok(mid(low)-mid(face)>.12,[j,mid(low),mid(face)]);
  if(j!==38){
    const high=median(11.44,11.55);
    assert.ok(mid(high)-mid(median(11.06,11.20))>.22,[j,mid(high)]);
    hit(7.46,11.45,'plasterClean',-.31);
    continue;
  }
  // Confirm all four step heights at the portal, the continuous
  // reveal above them and a collision only up to the lowest riser.
  for(const [y,v,top] of [[-.015,1.31,.04],[.10,1.01,.15],[.27,.68,.26],[.41,.36,.37]]){
    hit(7.46,y,'plasterClean',-v);
    const supports=wall.filter(([u,d,h])=>u>6.1&&u<8.8&&d>v-.32&&d<v+.03&&Math.abs(h-top)<.067);
    assert.ok(supports.length>2,[y,supports.length]);
  }
  const door=wall.filter(([u,v,y])=>u>6.45&&u<8.26&&v<-.33&&v>-.55&&y>.71&&y<4.96);
  assert.ok(door.length>120,door.length);
  for(const y of [2.26,2.61,3.55,4.42])hit(7.17,y,'sashPane',.45);
  for(const [v,solid] of [[.98,true],[1.41,false]]){
    assert.equal(grid.contains(x+7.46*dx-v*dz,z+7.46*dz+v*dx),solid);
  }
  console.log('RS_3111',{door:door.length,treads:4});
}

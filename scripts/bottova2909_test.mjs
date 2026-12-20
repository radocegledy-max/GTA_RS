import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {prepareBottova2909,roof2909} from '../src/engine/bottova2909.js';
import {BucketBuilder} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const asset=k=>file(new URL('../public/'+k,import.meta.url));
const read=k=>JSON.parse(asset('data/'+k+'.json'));
const models=read('rs-buildings-3d'),survey=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===2909),before=structuredClone(b),base=b.yg+.14;
const V=THREE.Vector3,bucket=new BucketBuilder(),rings=[],tris=[];
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
buildLoD3Buildings([b],dem,mats,bucket,{addPolygon(p){rings.push(p);}},survey);
assert.deepEqual(b,before);
assert.deepEqual(rings[0],b.p);
assert.equal(b.rf.m,'hip');
assert.equal(b.h,6.18);
assert.equal(b.surveyRidge,10.3532);
const {mesh,width}=b.bottova2909;
assert.deepEqual(mesh.wings.map(wing=>wing.length),[4,4,4,6,6,6,6,6,6]);
for(const reject of [{zbgis:true},{p:b.p.slice(0,9)},{ho:[b.p]}]){
  const other={...b,bottova2909:null,...reject};
  prepareBottova2909(other);
  assert.equal(other.bottova2909,null);
}
const roof=[];
for(const delta of [0,.45]){
  let covered=0,peak=-Infinity;
  roof2909({...b,h:b.h+delta},{
    addTri(k,a,c,d){
      covered+=area([a,c,d].map(([x,,z])=>[x,z]));
      peak=Math.max(peak,a[1],c[1],d[1]);
      if(!delta)roof.push([a,c,d].map(q=>new V(...q)));
    },addQuad(){}
  },b.h+delta,'roofTerra');
  assert.ok(Math.abs(covered-area(b.p))<1e-5);
  assert.ok(Math.abs(peak-10.35315068-delta)<1e-5);
}
for(const [key,q] of bucket.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  for(let k=0;k<q.idx.length;k+=3)
    tris.push({key,t:[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))});
}
function check(edge,u,y,mat,depth,offset=1.35){
  const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length],len=Math.hypot(a-x,c-z);
  const dx=(a-x)/len,dz=(c-z)/len;
  const ray=new THREE.Ray(new V(x+dx*u-dz*offset,base+y,z+dz*u+dx*offset),new V(dz,0,-dx));
  let distance=Infinity,key=null;
  for(const {t,key:k} of tris){
    const hit=ray.intersectTriangle(...t,true,new V());
    if(hit&&ray.origin.distanceTo(hit)<distance){distance=ray.origin.distanceTo(hit);key=k;}
  }
  const msg=[edge,u,y,key,distance].join(' ');
  assert.equal(key,mat,msg);
  if(depth!==undefined)assert.ok(Math.abs(distance-offset-depth)<.002,msg);
}


for(const u of [2.31,4.67,7.03,9.42])check(2,u+.21,3.07,'sashPane',.166);
for(const u of [3.65,5.88,8.31])check(2,u,3.07,'plasterClean',0);
const {x,z,tx:dx,tz:dz}=mesh;
const world=(u,v,h)=>new V(x+dx*u-dz*(v-width),h,z+dz*u+dx*(v-width));
for(const [u,v,h] of [[6.1,5.15,11.31],[15.42,5.02,11.15],[15.61,7.53,11.15]]){
  const ray=new THREE.Ray(world(u,v,base+12),new V(0,-1,0));
  let high=0;
  for(const {t,key} of tris){
    if(key!=='anthraciteMetal')continue;
    const hit=ray.intersectTriangle(...t,false,new V());
    if(hit)high=Math.max(high,hit.y-base);
  }
  assert.ok(Math.abs(high-h)<1e-5);
}
for(const [u,v,du,dv] of [[7.43,10.03,0,1],[14.17,9.96,0,1],[1.06,6.66,-1,0],
  [20.65,6.64,1,0],[7.97,2.96,0,-1],[13.74,2.88,0,-1]]){
  const point=world(u+.19*dv,v-.19*du,base+7.61);
  const from=world(u+.19*dv+du*.67,v-.19*du+dv*.67,base+7.61);
  const ray=new THREE.Ray(from,point.clone().sub(from).normalize());
  let distance=Infinity,material;
  for(const {t,key} of tris){
    const hit=ray.intersectTriangle(...t,true,new V());
    if(hit&&ray.origin.distanceTo(hit)<distance){distance=ray.origin.distanceTo(hit);material=key;}
  }
  assert.equal(material,'winGlassModern',[u,v,material].join(' '));
  assert.ok(Math.abs(distance-.624)<.002);
}
const [bx,bz]=read('rs-wall-alignment').registration.bias;
const errors=[],samples=[],absence=Array(4).fill(0),upper=Array(4).fill(0),flank=Array(4).fill(0);
const [ax,az]=b.p[2],[cx,cz]=b.p[3],L=Math.hypot(ax-cx,az-cz);
const ground=[],eaves=[],surface=[];
const faces=tris.filter(({t})=>t.some(p=>p.y-base>5.47)).map(({t})=>new THREE.Triangle(...t));
const target=new V();
for(const name of ['3_0','3_1']){
  const data=gunzipSync(asset('scan-tiles/t_'+name+'.srf.gz'));
  assert.equal(data.toString('ascii',0,4),'SRF1');
  const size=data.readUInt32LE(4);
  const [X,Y,Z]=[0,1,2].map(j=>{
    const lo=data.readFloatLE(8+j*4),step=data.readFloatLE(20+j*4)/65535;
    let val=0;
    return k=>lo+((val=(val+data.readUInt16LE(36+2*(j*size+k)))&65535)*step);
  });
  for(let k=0;k<size;k++){
    const xx=X(k)-bx-x,zz=Z(k)-bz-z,h=Y(k)-base;
    const u=xx*dx+zz*dz,v=zz*dx-xx*dz+width;


    if(v>width+.6&&v<width+4.1&&u>1&&u<20&&h>-.8&&h<.7)ground.push(h);
    if(Math.abs(v-width)<.35&&u>1&&u<20&&h>5.85&&h<7)eaves.push(h);
    const along=((xx+x-ax)*(cx-ax)+(zz+z-az)*(cz-az))/L;
    const depth=((zz+z-az)*(cx-ax)-(xx+x-ax)*(cz-az))/L;
    if(depth>-.6&&depth<.4&&along>.66&&along<10.67){
      for(const [j,centre] of [2.31,4.67,7.03,9.42].entries()){
        const d=Math.abs(along-centre);
        if(h>2.3&&h<4.4){
          if(d<.43)absence[j]++;
          if(d>.71&&d<1.10)flank[j]++;
        }else if(d<.43&&h>=4.55&&h<=5.7)upper[j]++;
      }
    }
    // Independent validation on every third 33 cm strip. Include
    // all warm-toned SRF1 returns in the measured roof height band.
    if(u<.01||u>=21.32||v<.08||v>=11.27||h<5.95||h>=10.72||Math.floor(u*3)%3!==0)continue;
    const rgb=36+size*6;
    if(data[rgb+k]-data[rgb+size+k]<=10)continue;
    samples.push(h);
    // Compare with the closest 3D triangle too. A vertical ray through
    // a chimney or dormer cheek cannot recover an intermediate height.
    const real=new V(xx+x,base+h-.16,zz+z);
    let distance=Infinity;
    for(const triangle of faces){
      triangle.closestPointToPoint(real,target);
      distance=Math.min(distance,target.distanceTo(real));
    }
    surface.push(distance);
    const ray=new THREE.Ray(new V(xx+x,15,zz+z),new V(0,-1,0));
    let y=-Infinity;
    for(const t of roof){
      const hit=ray.intersectTriangle(...t,false,new V());
      if(hit)y=Math.max(y,hit.y);
    }
    if(Number.isFinite(y))errors.push(Math.abs(h-.16-y));
  }
}
const median=q=>q.toSorted((a,c)=>a-c)[q.length>>1];
const close=errors.filter(e=>e<.3).length;
console.log({samples:samples.length,inside:errors.length,close,median:median(errors),
  absence,upper,flank,ground:median(ground),eaves:median(eaves)});
assert.equal(samples.length,1632);
assert.equal(errors.length,1616);
assert.ok(close>=1430&&median(errors)<.10);
for(let j=0;j<4;j++)assert.ok(absence[j]<=4&&upper[j]>=12&&flank[j]>=19);
const grade=ground.toSorted((a,c)=>a-c),cornice=eaves.toSorted((a,c)=>a-c);
assert.ok(grade[grade.length>>2]<.16&&median(grade)>.16);
assert.ok(cornice[3*cornice.length>>2]>=6.18);
const nearest=surface.filter(e=>e<.3).length;
console.log({nearest,surfaceMedian:median(surface)});
assert.ok(nearest>=1570&&median(surface)<.07);

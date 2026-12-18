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
const ids=[2087],plans=new Map(ids.map(i=>[i,structuredClone(models.find(b=>b.i===i).p)]));
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));

const close=(a,b,tol=.001)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
const median=list=>list.sort((a,b)=>a-b)[Math.floor(list.length/2)];
const V=THREE.Vector3;
for(const i of ids){
  const b=models.find(q=>q.i===i),p=plans.get(i),edge=7;
  assert.deepEqual(b.p,p);
  const [x,z]=p[edge],[a,c]=p[0],len=Math.hypot(a-x,c-z);
  const dx=(a-x)/len,dz=(c-z)/len,base=b.yg+.14;
  const u=Math.min(...p.map(([x,z])=>x*dx+z*dz)),v=Math.min(...p.map(([x,z])=>z*dx-x*dz));
  const points=[];
  for(const name of ['-1_2','-1_3']){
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
      const U=x*dx+z*dz-u,W=z*dx-x*dz-v;
      if(U> -4&&U<41&&W> -4&&W<18)points.push([U,W,y]);
    }
  }
  const bucket=new BucketBuilder(),grid=new SpatialCollisionGrid(),before=structuredClone(b);
  buildLoD3Buildings([b],dem,mats,bucket,grid,survey);
  assert.deepEqual(b,before);
  const triangles=[];
  for(const [key,q] of bucket.buckets){
    assert.ok(q.pos.every(Number.isFinite),i);
    for(let k=0;k<q.idx.length;k+=3)
      triangles.push([0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j])));
  }
  const roof=(U,W)=>{
    const x=(U+u)*dx-(W+v)*dz,z=(U+u)*dz+(W+v)*dx;
    assert.ok(grid.contains(x,z));
    const ray=new THREE.Ray(new V(x,base+20,z),new V(0,-1,0));
    return Math.max(...triangles.map(t=>(ray.intersectTriangle(...t,false,new V())?.y??-Infinity)-base));
  };

  // Two overlapping pavement levels also appear in the roof returns.
  // Compare their separation and test both against the single roof.
  const cells=new Map();
  for(const [x,z,y] of points){
    if(x<0||x>36||z<13.7||z>15.5||y<-.5||y>5.75)continue;
    const k=Math.floor(x)*100+Math.floor(z);
    if(!cells.has(k))cells.set(k,[[],[]]);
    if(Math.abs(y)<.5)cells.get(k)[0].push(y);
    if(Math.abs(y-5.28)<.5)cells.get(k)[1].push(y);
  }
  const pairs=[...cells.values()].filter(([lo,hi])=>lo.length>=2&&hi.length>=2);
  assert.ok(pairs.length>=30);
  const gap=median(pairs.map(([lo,hi])=>median(hi)-median(lo)));
  close(gap,5.28,.2);
  const first=points.filter(([x,z,y])=>x>33&&x<34.75&&z>3.74&&z<6.85&&y>16);
  const top=roof(33.91,4.85),strip=roof(37.32,1.16);
  const lower=first.filter(p=>p[2]<21),upper=first.filter(p=>p[2]>21);
  assert.ok(lower.length>=80&&upper.length>=12);
  close(Math.max(...lower.map(p=>p[2])),top,.10);
  close(Math.max(...upper.map(p=>p[2]))-gap,top,.26);
  for(const u of [36,36.8]){
    const face=points.filter(([x,z,y])=>x>u&&x<u+.8&&Math.abs(z-1.84)<.14&&y>15.65);
    assert.ok(face.length>=8);
    const elevations=face.map(p=>p[2]).sort((a,b)=>a-b);
    close(elevations[Math.floor(.9*elevations.length)],strip,.12);
  }
  close(roof(32,4.85),15.18,.18);
  close(roof(35.1,4.85),15.18,.18);
  assert.ok(triangles.flat().every(p=>p.y<=base+top+.001));
  console.log({i,pairs:pairs.length,gap,top,strip});
}

import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {prepareSvatoplukova4704,shell4704} from '../src/engine/svatoplukova4704.js';
import {renderCivicRoof58} from '../src/engine/civicRoofs58.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const asset=k=>file(new URL('../public/'+k,import.meta.url));
const read=k=>JSON.parse(asset('data/'+k+'.json'));
const models=read('rs-buildings-3d'),survey=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===4704),before=structuredClone(b),base=b.yg+.14;
const V=THREE.Vector3,bucket=new BucketBuilder(),rings=[],tris=[];
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
buildLoD3Buildings([b],dem,mats,bucket,{addPolygon(p){rings.push(p);}},survey);
assert.deepEqual(b,before);

const shell=shell4704(b),grid=new SpatialCollisionGrid();
assert.equal(b.p.length,10);
assert.equal(shell.p.length,8);
assert.deepEqual(rings,[shell.p]);
grid.addPolygon(shell.p);
assert.ok(grid.contains(-260.098,-206.008),'street return');
assert.ok(!grid.contains(-246.764,-225.685),'rear court');
const lot=read('rs-parcels').find(q=>q.id==='852422_64/2.C');
assert.ok(lot.buildings.includes(b.i));
const cadastral=lot.rings[0];
assert.ok(Math.abs(area(shell.p)-area(cadastral))<.5);
for(const [x,z] of cadastral){
  let nearest=Infinity;
  for(let i=0;i<shell.p.length;i++){
    const [u,v]=shell.p[i],[a,c]=shell.p[(i+1)%shell.p.length],dx=a-u,dz=c-v;
    const t=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz)));
    nearest=Math.min(nearest,Math.hypot(x-u-t*dx,z-v-t*dz));
  }
  assert.ok(nearest<.09,x+' '+z+' distance '+nearest);
}
const bu=lot.stavby.find(r=>r.ref==='435C14CE-CCD6-4043-AD7F-1B4EA02079F4');
assert.equal(bu.h,10);
assert.equal(b.h,7.5);
assert.ok(Math.abs(b.surveyRidge+b.yg-b.y0-bu.h)<1e-6);
for(const changes of [{zbgis:true},{p:b.p.slice(0,9)},{ho:[b.p]},{c:'house'},{airborneRoof:{}}]){
  const other={...b,svatoplukova4704:null,rf:{m:'mansard'},...changes};
  prepareSvatoplukova4704(other);
  assert.equal(shell4704(other),other);
}
for(const delta of [0,.45]){
  let covered=0,peak=-Infinity;
  renderCivicRoof58({...shell,h:b.h+delta},{
    addTri(k,a,c,d){
      covered+=area([a,c,d].map(([x,,z])=>[x,z]));
      peak=Math.max(peak,a[1],c[1],d[1]);
    },addQuad(){}
  },b.h+delta,'roofTerra');
  assert.ok(Math.abs(covered-area(shell.p))<1e-5);
  assert.ok(Math.abs(peak-b.surveyRidge-delta)<1e-5);
}
for(const [key,q] of bucket.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  for(let k=0;k<q.idx.length;k+=3)
    tris.push({key,t:[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))});
}

function surface(x,z){
  const ray=new THREE.Ray(new V(x,base+15,z),new V(0,-1,0));
  let highest=0,key;
  for(const {t,key:k} of tris){
    const hit=ray.intersectTriangle(...t,true,new V());
    if(hit&&hit.y-base>highest){highest=hit.y-base;key=k;}
  }
  return {highest,key};
}
assert.equal(surface(-246.764,-225.685).highest,0);
for(const [x,z] of [[-264.0675,-210.4273],[-257.2489,-216.4083]])
  assert.ok(Math.abs(surface(x,z).highest-b.surveyRidge)<.002);
// Brightness peaks in GKÚ / NLC HRES, 600px, game XZ extent
// [-285,-248]..[-225,-188]. No street photograph here.
const peaks=[[175,381],[181,388],[194,403],[200,410],[213,424],[219,431],
  [187,356],[198,346],[204,340],[222,325],[238,311],[252,298],[259,293],
  [279,275],[287,268],[293,263],[307,250],[315,244],[320,321],[327,315],
  [334,308],[348,296],[355,290]];
for(const [px,pz] of peaks){
  const {highest,key}=surface(-285+.1*(px+.5),-248+.1*(pz+.5));
  assert.equal(key,'winGlassModern',px+' '+pz+' '+highest);
  assert.ok(highest>b.h&&highest<b.surveyRidge);
}
console.log('4704',area(shell.p).toFixed(2),'m², 23 roof lights, open rear court, occupied street return');

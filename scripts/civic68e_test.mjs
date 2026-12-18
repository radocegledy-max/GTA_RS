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
const ids=[3668],plans=new Map(ids.map(i=>[i,structuredClone(models.find(b=>b.i===i).p)]));
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));

const close=(a,b,tol=.001)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
const median=list=>list.sort((a,b)=>a-b)[Math.floor(list.length/2)];
const V=THREE.Vector3;
for(const i of ids){
  const b=models.find(q=>q.i===i),p=plans.get(i),base=b.yg+.14;
  assert.deepEqual(b.p,p);
  const bucket=new BucketBuilder(),grid=new SpatialCollisionGrid(),before=structuredClone(b);
  buildLoD3Buildings([b],dem,mats,bucket,grid,survey);
  assert.deepEqual(b,before);
  const triangles=[];
  for(const [key,q] of bucket.buckets){
    assert.ok(q.pos.every(Number.isFinite),i);
    for(let k=0;k<q.idx.length;k+=3)
      triangles.push([key,...[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))]);
  }
  const cache=new Map();
  function wall(edge,end=(edge+1)%p.length){
    if(cache.has(edge))return cache.get(edge);
    assert.ok(survey.photoKeys.includes(i+"_"+edge));
    const [x,z]=p[edge],[a,c]=p[end],L=Math.hypot(a-x,c-z);
    const dx=(a-x)/L,dz=(c-z)/L;
    // Inspect the first surface from outside, not merely the existence
    // of a glass quad that an opaque roof skirt could still be hiding.
    const hit=(u,y,material,d)=>{
      const offset=2.69;
      const ray=new THREE.Ray(new V(x+u*dx-dz*offset,base+y,z+u*dz+dx*offset),new V(dz,0,-dx));
      let best=Infinity,kind;
      const target=new V();
      for(const [k,P,Q,R] of triangles){
        if(!ray.intersectTriangle(P,Q,R,false,target))continue;
        const t=target.distanceTo(ray.origin);
        if(t<best){best=t;kind=k;}
      }
      assert.equal(kind,material,[i,edge,u,y,kind].join('/'));
      close(best-offset,d,.003);
    };
    const points=[],tiles=new Set();
    for(let j=0;j<=L+1;j++)for(const d of [1.8,0,-2.1])
      tiles.add(Math.floor((x+j*dx-dz*d+bx)/80)+'_'+Math.floor((z+j*dz+dx*d+bz)/80));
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
        const sx=X(k)-bx-x,sz=Z(k)-bz-z,y=Y(k)-base;
        const u=sx*dx+sz*dz,v=sz*dx-sx*dz;
        if(u>0&&u<L&&v> -2.45&&v<2.8)points.push([u,v,y]);
      }
    }
    cache.set(edge,{hit,points});
    return cache.get(edge);
  }

  const {hit,points}=wall(1);
  const [x,z]=p[1],[a,c]=p[2],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  const at=(u,v)=>[x+u*dx-v*dz,z+u*dz+v*dx];
  const group=(l,r,s,t,d,e)=>points.filter(([u,v,y])=>u>l&&u<r&&y>s&&y<t&&v>d&&v<e);
  // Pass 47. Check the high landing and fall of the hood relative to
  // its pavement. The two lower passes also see the same sloping hood.
  const pavement=group(3.2,8.35,-.3,-.08,1.8,2.4),landing=group(4.62,6.21,.71,.89,.06,1.22);
  assert.ok(pavement.length>=19&&landing.length>=13);
  const grade=median(pavement.map(q=>q[2])),ground=dem.surfaceAt(...at(5.76,0))-base;
  close(median(landing.map(q=>q[2]))-grade,.38-ground,.055);
  const hoodBack=group(4.18,8.6,3.27,3.56,.12,.65),hoodEdge=group(4.18,8.6,3.12,3.28,1.73,2.39);
  assert.ok(hoodBack.length>=18&&hoodEdge.length>=25);
  close(median(hoodEdge.map(q=>q[2]))-grade,2.78-ground,.08);
  assert.ok(median(hoodBack.map(q=>q[2]))>median(hoodEdge.map(q=>q[2]))+.14);
  assert.ok(group(4.64,8.84,2.31,2.65,1.72,2.39).length>30);
  const entry=group(5.18,6.39,.9,2.61,-.95,-.47);
  assert.ok(entry.length>32);
  close(median(entry.map(q=>q[1])),-.74,.06);
  hit(6.09,1.61,'shopGlass',.727);
  hit(5.34,2.18,'shopGlass',.727);
  hit(5.35,5.84,'winGlassModern',.457);
  hit(5.35,5.54,'plasterClean',.47);
  hit(5.91,.25,'plasterClean',-1.57);
  hit(6.93,2.71,'plasterClean',-2.39);
  hit(6.93,3.06,'anthraciteMetal',-.04*2.39/.32);
  for(const u of [4.9,6.37,7.53]){
    assert.ok(grid.contains(...at(u,1.49)));
    assert.ok(!grid.contains(...at(u,1.7)));
  }
  for(const u of [4.41,7.98])assert.ok(!grid.contains(...at(u,1.1)));
}
console.log('Verified Družstevná stair landing, door recess, sloped canopy and collision.');

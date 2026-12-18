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
const ids=[4657,5579,4844,2907],plans=new Map(ids.map(i=>[i,structuredClone(models.find(b=>b.i===i).p)]));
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
      const offset=1.79;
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
        if(u>0&&u<L&&v> -2.45&&v<1.8)points.push([u,v,y]);
      }
    }
    cache.set(edge,{hit,points});
    return cache.get(edge);
  }

  if(i===4657){
    const {hit,points}=wall(8);
    const group=(l,r,s,t,d,e)=>points.filter(([u,v,y])=>u>l&&u<r&&y>s&&y<t&&v>d&&v<e);
    const pavement=group(.5,8,.15,.41,.8,1.78),slab=group(5,8.5,2.29,2.46,-.2,.82);
    assert.ok(pavement.length>=30&&slab.length>=25);
    close(median(slab.map(q=>q[2]))-median(pavement.map(q=>q[2])),2.12,.1);
    const hood=group(4.3,8.56,4.92,5.21,-.19,.88);
    assert.ok(hood.length>=15);
    close(median(hood.map(q=>q[2]))-median(pavement.map(q=>q[2])),4.67,.08);
    hit(6.32,.93,'plasterClean',-.012);
    hit(6.32,2.05,'plasterClean',-1.28);
    hit(6.32,3.54,'shopGlass',.63);
    hit(6.32,4.71,'plasterClean',-1.71);
    hit(2.42,1.18,'plasterClean',-1.28);
    hit(2.42,1.67,'plasterClean',-.012);
    const [x,z]=p[8],[a,c]=p[9],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
    const touch=(u,v)=>grid.resolve({x:x+u*dx-v*dz,z:z+u*dz+v*dx},.18).hit;
    for(const u of [-.9,1.86,5.87,8.29]){
      assert.ok(touch(u,1.4));
      assert.ok(!touch(u,1.85));
    }
    const bank=wall(3);
    for(let k=0;k<7;k++){
      const u=3.43+2.98*k;
      bank.hit(u,4.7,'trimWhite',.258);
      bank.hit(u-.55,4.17,'winGlassModern',.29);
      bank.hit(u+.55,4.17,'winGlassModern',.29);
    }
  }else if(i===5579){
    const {hit,points}=wall(0);
    const section=(b,t)=>points.filter(([u,,y])=>u>2.44&&u<3.23&&y>b&&y<t).map(q=>q[1]);
    const sill=section(1.11,1.72),pane=section(1.94,2.37);
    assert.ok(sill.length>=10&&pane.length>=8);
    close(median(sill)-median(pane),.16,.045);
    hit(2.79,2.2,'winGlassModern',.16);
    for(const u of [2.28,3.38])hit(u,2.2,'plasterClean',-.012);
  }else if(i===4844){
    const {hit}=wall(4);
    hit(1.74,1.1,'plasterClean',.209);
    hit(1.74,1.67,'shopGlass',.24);
    hit(1.74,2.85,'anthraciteMetal',.079);
    for(const edge of [10,14]){
      const q=wall(edge);
      q.hit(2.45,1.295,'plasterClean',.052);
      q.hit(2.14,1.43,'winGlassModern',.23);
      q.hit(2.14,3.4,'plasterClean',-.15);
      q.hit(2.14,5.32,'winGlassModern',.25);
    }
  }else{
    const {hit}=wall(7);
    for(const u of [1.01,3.17,5.37,7.59,9.74]){
      hit(u,2.35,'plasterClean',.238);
      hit(u+.25,2.35,'winGlassModern',.27);
      hit(u-.22,3.11,'plasterClean',.217);
    }
    const side=wall(9);
    for(const u of [2.71,3.39])side.hit(u,2.52,'plasterClean',.238);
    for(const u of [2.41,3.05,3.73])side.hit(u,2.52,'winGlassModern',.27);
  }
}
console.log('Verified raised entrance, office and historic windows, hotel return, and cellar grilles.');

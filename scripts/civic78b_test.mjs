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
const ids=[2774],plans=new Map(ids.map(i=>[i,structuredClone(models.find(b=>b.i===i).p)]));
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

  const {hit,points}=wall(12);
  for(const x of [5.72,9.17,12.61,16.06,23.74,28.29,31.39]){
    const recess=points.filter(([u,d,y])=>Math.abs(u-x)<1.32&&d<-.17&&d>-.7&&y>5.45&&y<7.8);
    assert.ok(recess.length>60,x);
    const us=recess.map(p=>p[0]);
    close((Math.min(...us)+Math.max(...us))/2,x,.135);
    close(Math.max(...us)-Math.min(...us),2.22,.27);
    hit(x+.99,6.42,'sashPane',.26);
    hit(x-.245,6.42,'trimWhite',.1885);
    hit(x+1.16,6.42,'plasterClean',0);
  }
  for(const x of [5.72,9.17,12.61,16.06,28.29,31.39]){
    const recess=points.filter(([u,d,y])=>Math.abs(u-x)<1.24&&d<-.17&&d>-.7&&y>1.46&&y<4.2);
    assert.ok(recess.length>72,x);
    const low=x>25;
    close(median(recess.map(p=>p[2]))-.22,low?2.54:2.86,.24);
    hit(x+.73,1.82,low?'sashPane':'plasterClean',low?.32:0);
    hit(x+.73,3.54,low?'plasterClean':'sashPane',low?0:.32);
    hit(x+.73,2.4,'sashPane',.32);
    const grille=x===5.72||x===12.61;
    hit(x+.48,2.4,grille?'anthraciteMetal':'sashPane',grille?-.043:.32);
  }
  hit(18.9,1.21,'sashPane',.4);
  hit(19.43,2.64,'anthraciteMetal',-.81);
  hit(19.39,4.51,'trimWhite',.1585);
  hit(19.39,4.72,'sashPane',.23);
  hit(26.4,4.77,'trimWhite',-.067);
}
console.log('2774_12: calibrated openings, grilles and three-part staircase window at the underpass');

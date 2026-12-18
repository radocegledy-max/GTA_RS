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
const ids=[2413,3155],plans=new Map(ids.map(i=>[i,structuredClone(models.find(b=>b.i===i).p)]));
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));

const close=(a,b,tol=.001)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
const median=list=>list.sort((a,b)=>a-b)[Math.floor(list.length/2)];
const V=THREE.Vector3;
for(const i of ids){
  const b=models.find(q=>q.i===i),p=plans.get(i),edge=i===2413?1:0;
  assert.deepEqual(b.p,p);
  const [x,z]=p[edge],[a,c]=p[edge+1],len=Math.hypot(a-x,c-z);
  const dx=(a-x)/len,dz=(c-z)/len,base=b.yg+.14;
  const u=Math.min(...p.map(([x,z])=>x*dx+z*dz)),v=Math.min(...p.map(([x,z])=>z*dx-x*dz));
  const points=[];
  for(const name of i===2413?['2_-1','2_-2']:['5_7']){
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
      if(U> -4&&U<15&&W> -4&&W<11)points.push([U,W,y]);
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
  if(i===2413){
    close(Math.max(...triangles.flat().map(p=>p.y-base)),bu[i].h+b.y0-b.yg);
    // Compare pitch on each half independently. The median intercept
    // removes any locally constant offset without moving a single point.
    const slope=(roof(5.41,3.8)-roof(5.41,.4))/3.4;
    for(const sign of [-1,1]){
      const group=points.filter(([u,v,y])=>sign*(u-5.4)>0&&v>.12&&v<4.55&&u>v+1&&u<9.83-v&&y>8.5);
      assert.ok(group.length>=240);
      const offsets=group.map(([,v,y])=>y-slope*v),bias=median(offsets);
      assert.ok(offsets.filter(x=>Math.abs(x-bias)<.15).length>.89*offsets.length);
      const meanBand=(a,c)=>median(group.filter(([,v])=>v>=a&&v<c).map(([,v,y])=>y-slope*v));
      close(meanBand(.15,.95),meanBand(2.45,3.65),.1);
    }
    assert.equal(b.r,'roofBrownTile');
  }else{
    // Independent front and side pavement samples anchor the three
    // high rims. The low edge is 1.12 m below their common level.
    const mask=f=>points.filter(([x,z])=>f(x,z)).map(p=>p[2]);
    for(const band of [
      (x,z)=>x>1&&x<10&&z<-.8&&z> -2.6,
      (x,z)=>x>11.8&&x<13.4&&z>.5&&z<4.6]){
      // Foreground objects occupy much of each strip. Sample just the
      // lowest return per 0.6 m cell instead of weighting them by density.
      const foot=new Map();
      for(const [x,z,y] of points){
        if(!band(x,z))continue;
        const k=Math.floor(x/.6)*100+Math.floor(z/.6);
        foot.set(k,Math.min(y,foot.get(k)??Infinity));
      }
      assert.ok(foot.size>=18);
      close(median([...foot.values()]),1,.09);
    }
    for(const [samples,hit] of [
      [mask((x,z)=>x>1&&x<10&&Math.abs(z)<.4),roof(5.4,.09)],
      [mask((x,z)=>x>10.7&&x<11.4&&z>.4&&z<4.7),roof(10.98,3)],
      [mask((x,z)=>x>1&&x<10&&Math.abs(z-5.14)<.37),roof(5.4,5.1)]]){
      const high=samples.filter(y=>Math.abs(y-1-hit)<.09);
      assert.ok(high.length>=12,hit+' '+high.length);
    }
    close(roof(5.4,.1),6.72);
    close(roof(5.4,5.1),5.6,.02);
    close(roof(5.4,2.4),(roof(5.4,.6)+roof(5.4,4.2))/2);
    assert.ok(roof(5.4,.6)>roof(5.4,2.4)&&roof(5.4,2.4)>roof(5.4,4.2));
  }
  console.log(i,b.h,b.surveyRidge,points.length);
}

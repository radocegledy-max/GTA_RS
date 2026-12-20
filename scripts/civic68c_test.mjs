import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
import {renderSchoolFront} from '../src/engine/schoolFronts.js';
import {BucketBuilder} from '../src/engine/city.js';

const asset=k=>file(new URL('../public/'+k,import.meta.url));
const read=k=>JSON.parse(asset('data/'+k+'.json'));
const models=read('rs-buildings-3d'),survey=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const [bx,bz]=read('rs-wall-alignment').registration.bias;
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const V=THREE.Vector3;
for(const [id,j,mid,top] of [
  [2910,5,2.77,12.64],[2910,17,2.79,12.49],[2910,11,3.10,16.01],
  [4801,91,7.38,21.6],[2909,1,18.66,6.18]
]){
  const b=models.find(q=>q.i===id),[x,z]=b.p[j],[a,c]=b.p[(j+1)%b.p.length];
  const L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L,base=b.yg+.14;
  assert.ok(survey.photoKeys.includes(id+'_'+j));
  const bucket=new BucketBuilder(),before=structuredClone(b);
  assert.ok(renderSchoolFront(b,j,bucket,base,dem));
  assert.deepEqual(b,before);
  const tris=[];
  let peak=-Infinity;
  for(const [key,q] of bucket.buckets){
    assert.ok(q.pos.every(Number.isFinite));
    for(let k=0;k<q.idx.length;k+=3){
      const ps=[0,1,2].map(n=>new V().fromArray(q.pos,3*q.idx[k+n]));
      tris.push([key,...ps]);
      for(const p of ps)peak=Math.max(peak,p.y-base);
    }
  }
  assert.ok(Math.abs(peak-top)<.002,[id,j,peak,top]);
  function hit(u,y,key,d){
    const ray=new THREE.Ray(new V(x+dx*u-dz*1.6,base+y,z+dz*u+dx*1.6),new V(dz,0,-dx));
    const point=new V();
    let found,depth=Infinity;
    for(const [name,A,B,C] of tris){
      if(!ray.intersectTriangle(A,B,C,false,point))continue;
      const t=point.distanceTo(ray.origin)-1.6;
      if(t<depth){depth=t;found=name;}
    }
    assert.equal(found,key,[id,j,u,y]);
    assert.ok(Math.abs(depth-d)<.002,[id,j,u,y,depth,d]);
  }
  if(id===2909){
    hit(18.64,4.78,'plasterClean',-.18);
    hit(16.42,3.22,'plasterClean',-.15);
    for(const u of [8.03,10.28,12.52,14.69])hit(u+.21,3.07,'sashPane',.166);
    continue;
  }
  // Check real points near the front peak, excluding the ridge behind.
  const X=x+dx*mid+dz*.46,Z=z+dz*mid-dx*.46;
  const tile='t_'+Math.floor((X+bx)/80)+'_'+Math.floor((Z+bz)/80);
  const data=gunzipSync(asset('scan-tiles/'+tile+'.srf.gz'));
  assert.equal(data.toString('ascii',0,4),'SRF1');
  const size=data.readUInt32LE(4);
  const [U,H,W]=[0,1,2].map(n=>{
    const lo=data.readFloatLE(8+n*4),step=data.readFloatLE(20+n*4)/65535;
    let val=0;
    return k=>lo+((val=(val+data.readUInt16LE(36+2*(n*size+k)))&65535)*step);
  });
  let support=0;
  for(let k=0;k<size;k++){
    const sx=U(k)-bx-x,sz=W(k)-bz-z,y=H(k)-base;
    const u=sx*dx+sz*dz,d=sz*dx-sx*dz;
    if(Math.abs(u-mid)<.92&&Math.abs(y-top)<.26&&d>-.83&&d<0)support++;
  }
  assert.ok(support>=4,[id,j,support]);
  hit(mid,top-.045,'plasterClean',-.27);
  if(id===4801){
    for(const u of [2.62,12.48]){
      hit(u+.21,3.23,'sashPane',.27);
      hit(u+.45,4.67,'plasterClean',0);
      hit(u+.45,4.56,'plasterClean',-.062);
      hit(u+.39,9.52,'sashPane',.24);
    }
  }else if(j===11){
    hit(3.12,11.49,'plasterClean',-.19);
    hit(3.12,6.17,'plasterClean',-.46);
    for(const u of [2.24,3.12,4])hit(u,8.75,'sashPane',.166);
  }
}
console.log('Verified four measured gables, entrance lights, arched surround and decorative end panel.');

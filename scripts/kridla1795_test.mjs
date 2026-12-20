import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {renderCampusRoof} from '../src/engine/campusRoofs.js';
import {DemField} from '../src/engine/dem.js';
import {BucketBuilder} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const asset=k=>file(new URL('../public/'+k,import.meta.url));
const read=k=>JSON.parse(asset('data/'+k+'.json'));
const models=read('rs-buildings-3d'),survey=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===1795),before=structuredClone(b),base=b.yg+.14;
for(const reject of [{square:true},{zbgis:true},{p:b.p.slice(0,19)},{ho:[b.p]}])
  assert.ok(!renderCampusRoof({...b,...reject}));
const V=THREE.Vector3,bucket=new BucketBuilder(),rings=[],tris=[],decks=new Set();
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
let covered=0;
let panels=0,holes=0,roofLights=0;
const collector={
  addQuad(k,a,c,d,e,...rest){
    if(k==='winGlassModern'&&rest[4][1]>.99&&Math.abs(a[1]-base-10.18)<.00001)roofLights++;
    bucket.addQuad(k,a,c,d,e,...rest);
  },
  addPanel(k,p,uv,indices,...rest){
    panels++;
    holes+=(p.length-4)/4;
    const tri=(i,j,m)=>new THREE.Triangle(...[i,j,m].map(x=>new V(...p[x]))).getArea();
    let target=0,actual=0;
    for(let i=0;i<p.length;i+=4){
      const size=tri(i,i+1,i+2)+tri(i+2,i+3,i);
      assert.ok(size>0);
      target+=i?-size:size;
    }
    for(let i=0;i<indices.length;i+=3)actual+=tri(indices[i],indices[i+1],indices[i+2]);
    assert.ok(Math.abs(target-actual)<1e-5);
    bucket.addPanel(k,p,uv,indices,...rest);
  }
};
collector.addTri=(k,a,c,d,...args)=>{
  if(['roofFlatWhite','rs_roofBitumen'].includes(k)){
    assert.equal(a[1],c[1]);assert.equal(a[1],d[1]);
    covered+=area([a,c,d].map(([x,,z])=>[x,z]));
    decks.add(+(a[1]-base).toFixed(2));
  }
  bucket.addTri(k,a,c,d,...args);
};
buildLoD3Buildings([b],dem,mats,collector,{addPolygon(p){rings.push(p);}},survey);
assert.deepEqual(b,before);
assert.deepEqual([panels,holes,roofLights],[30,111,10]);
assert.deepEqual(rings[0],b.p);
assert.equal(rings.length,2);
assert.ok(Math.abs(area(rings[1])-3.84*4.89)<.00001);
assert.ok(Math.abs(covered-area(b.p)-3.84*2.78)<.00001);
assert.deepEqual([...decks].sort((a,b)=>a-b),[8.36,9.46,9.87,11.66,13.2]);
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
check(5,5.03,5,'ssosSign1795',-.036);
check(5,9.94,6.6,'winGlassModern',.15);
// Above the lower wing the ray first hits the return 10.62 m behind it.
check(5,9.94,8.69,'plasterClean',10.6185);
check(19,5.14,4.82,'winGlassModern',.15);
check(12,9.85,9.6,'winGlassModern',.15);
check(12,20.23,1.76,'shopGlass',-2.63,5.8);
check(12,20.23,8.1,'plasterClean',-2.78,5.8);
check(12,20.23,3.65,'plasterClean',-5.08,5.8);

// Survey bands in the local frame of the photographed building.
// The projected vestibule also appears on the GKÚ HRES orthophoto.
const [bx,bz]=read('rs-wall-alignment').registration.bias;
const [x,z]=b.p[12],[a,c]=b.p[13],len=Math.hypot(a-x,c-z);
const dx=(a-x)/len,dz=(c-z)/len;
let door=0,stair=0,left=0,right=0,canopy=0,west=0,gym=0;
for(const name of ['-20_2','-19_2']){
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
    const u=xx*dx+zz*dz,v=xx*dz-zz*dx;
    if(u>17.9&&u<21.5&&v>-4.58&&v<-3.97){
      if(h>1.3&&h<3.86)door++;
      if(h>10.9&&h<13.2)stair++;
    }
    if(v>-4.22&&v<-1.71&&h>5.3&&h<12.88){
      if(u>17.36&&u<18.12)left++;
      if(u>21.13&&u<21.95)right++;
    }
    if(u>14.15&&u<21.75&&v>-6.85&&v<-6.32&&h>3.9&&h<4.96)canopy++;
    if(u>-13&&u<-12.1&&v>9&&v<35.5&&h>9&&h<9.46)west++;
    if(u>57.99&&u<58.87&&v>11&&v<32.3&&h>10.18&&h<10.77)gym++;
  }
}
console.log({door,stair,left,right,canopy,west,gym});
assert.ok(door>=120&&stair>=100&&left>=220&&right>=255&&canopy>=90&&west>=240&&gym>=60);

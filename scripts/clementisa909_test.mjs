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
const b=models.find(q=>q.i===909),before=structuredClone(b),base=b.yg+.14;
for(const reject of [{square:true},{zbgis:true},{p:b.p.slice(0,35)},{ho:[b.p]}])
  assert.ok(!renderCampusRoof({...b,...reject}));
const V=THREE.Vector3,bucket=new BucketBuilder(),rings=[],tris=[],decks=new Set();
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
let covered=0;
let panels=0,holes=0;
const collector={
  addQuad:bucket.addQuad.bind(bucket),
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
assert.deepEqual([panels,holes],[49,190]);
assert.deepEqual(rings[0],b.p);
assert.equal(rings.length,2);
assert.ok(Math.abs(area(rings[1])-9.4*.87)<.00001);
assert.ok(Math.abs(covered-area(b.p))<.00001);
assert.deepEqual([...decks].sort((a,b)=>a-b),[4.66,8.24,8.35,12.03,16.01]);
for(const [key,q] of bucket.buckets){
  assert.ok(q.pos.every(Number.isFinite));
  for(let k=0;k<q.idx.length;k+=3)
    tris.push({key,t:[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))});
}
function check(edge,u,y,mat,depth){
  const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length],len=Math.hypot(a-x,c-z);
  const dx=(a-x)/len,dz=(c-z)/len;
  const ray=new THREE.Ray(new V(x+dx*u-dz*1.35,base+y,z+dz*u+dx*1.35),new V(dz,0,-dx));
  let distance=Infinity,key=null;
  for(const {t,key:k} of tris){
    const hit=ray.intersectTriangle(...t,true,new V());
    if(hit&&ray.origin.distanceTo(hit)<distance){distance=ray.origin.distanceTo(hit);key=k;}
  }
  const msg=[edge,u,y,key,distance].join(' ');
  assert.equal(key,mat,msg);
  if(depth!==undefined)assert.ok(Math.abs(distance-1.35-depth)<.002,msg);
}
check(8,7.36,2.24,'shopGlass',4.6);
check(8,7.36,6.42,'winGlassModern',.15);
check(10,2.24,2.24,'shopGlass',6.86);
check(30,11.02,2.85,'winGlassModern',.15);
check(30,11.02,11.5,'plasterClean',0);
check(30,21.21,2.85,'winGlassModern',.15);
check(30,21.21,6.5,null);
check(13,14.18,6.6,'winGlassModern',.15);
check(13,14.18,9.3,null);

// Count SRF1 returns in two strips of the same façade on either
// side of the change in height. The front entrance is at the far
// side of the complex and has its own wall offset.
const [bx,bz]=read('rs-wall-alignment').registration.bias;
const [x,z]=b.p[30],[a,c]=b.p[31],len=Math.hypot(a-x,c-z);
const dx=(a-x)/len,dz=(c-z)/len;
let high=0,annex=0,over=0,doors=0,stairs=0,plant=0;
for(const name of ['-20_-1','-20_0','-20_1','-19_0']){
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
    if(v>.90&&v<1.46){
      if(u>2&&u<17&&h>16.22&&h<16.88)high++;
      if(u>19&&u<42){
        if(h>5.28&&h<5.96)annex++;
        if(h>6.25)over++;
      }
    }
    if(u>-3&&u<5){
      if(v>65.4&&v<66.6&&h>1.3&&h<4.2)doors++;
      if(v>70.2&&v<71.5&&h>.42&&h<.89)stairs++;
    }
    if(u>19&&u<23&&v>60&&v<66&&h>11&&h<12.5)plant++;
  }
}
console.log({high,annex,over,doors,stairs,plant});
assert.ok(high>=300&&annex>=155&&over===0&&doors>=475&&stairs>=130&&plant>=360);

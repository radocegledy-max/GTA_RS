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
useMeasuredHeights(models,bu,survey.facades,read('rs-height-estimates'));
const V=THREE.Vector3;
const median=values=>values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
function section(id,j){
  const tiles=['2_-3','3_-3'];
  const b=models.find(q=>q.i===id),before=structuredClone(b),base=b.yg+.14;
  const bucket=new BucketBuilder(),grid=new SpatialCollisionGrid(),tris=[],wall=[];
  buildLoD3Buildings([b],dem,mats,bucket,grid,survey);
  assert.deepEqual(b,before);
  for(const [key,q] of bucket.buckets){
    assert.ok(q.pos.every(Number.isFinite));
    for(let k=0;k<q.idx.length;k+=3)
      tris.push({key,t:[0,1,2].map(j=>new V().fromArray(q.pos,3*q.idx[k+j]))});
  }
  const [x,z]=b.p[j],[a,c]=b.p[(j+1)%b.p.length],len=Math.hypot(a-x,c-z);
  const dx=(a-x)/len,dz=(c-z)/len,edge=id+'_'+j;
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
      const X0=X(k)-bx-x,Z0=Z(k)-bz-z,y=Y(k)-base;
      const u=X0*dx+Z0*dz,v=Z0*dx-X0*dz;
      if(u>0&&u<(id===5361?len:len+2)&&v> -2.55&&v<3&&y>0&&y<(id===5361?13:17)){
        const blueCast=data[36+8*size+k]-data[36+6*size+k];
        wall.push([u,v,y,blueCast]);
      }
    }
  }
  const check=(u,y,material,depth)=>{
    const ray=new THREE.Ray(new V(x+dx*u-dz*1.35,base+y,z+dz*u+dx*1.35),new V(dz,0,-dx));
    let distance=Infinity,key=null;
    for(const {t,key:k} of tris){
      const hit=ray.intersectTriangle(...t,true,new V());
      if(hit&&ray.origin.distanceTo(hit)<distance){distance=ray.origin.distanceTo(hit);key=k;}
    }
    const message=[edge,u,y,key,distance].join(' ');
    assert.equal(key,material,message);
    assert.ok(Math.abs(distance-1.35-depth)<.002,message);
  };

  const inside=(u,d)=>grid.contains(x+u*dx-d*dz,z+u*dz+d*dx);
  return {check,wall,edge,inside,len};
}

// Nine independent axes, read directly from the registered colour cloud.
// The original cadastral wall stays fixed. Compare the recess depths
// relative to its observed masonry plane.
const {check,wall,edge}=section(5361,1);
const axes=[1.43,3.68,5.93,8.17,10.43,12.67,14.91,17.15,19.39];
let count=0;
for(const mid of axes){
  const samples=wall.filter(([u,v])=>Math.abs(u-mid)<.55&&v>-1.9&&v< -1.15);
  const masonry=median(samples.filter(([,,y])=>(y>4.18&&y<5.24)||(y>8.12&&y<9.3)).map(q=>q[1]));
  assert.ok(Math.abs(masonry+1.43)<.065);
  for(const [low,high,rail] of [[1.7,3.9,2.25],[5.55,7.88,6.25],[9.6,11.94,10.21]]){
    const pane=samples.filter(([,,y])=>y>low&&y<high);
    const glass=pane.map(q=>q[1]);
    assert.ok(median(pane.map(q=>q[3]))>12);
    assert.ok(glass.length>27);
    assert.ok(Math.abs(masonry-median(glass)-.25)<.08);
    check(mid,rail+.35,'winGlassModern',.25);
    check(mid,rail,'plasterClean',.26);
    check(mid,high+.11,'plasterClean',0);
    if(mid<19)check(mid+1.12,rail+.35,'plasterClean',0);
    count++;
  }
}
assert.equal(count,27);
console.log(edge,wall.length,'returns,',count,'verified bays');

// Rear clinic wing. Estimate the longitudinal shift independently from
// both ends of the registered wall and verify masonry between the rows.
{
  const {check,wall,edge,inside,len}=section(2405,2);
  const surface=wall.filter(([,v,y])=>Math.abs(v)<.17&&y>2&&y<15);
  const along=surface.map(([u])=>u).sort((a,b)=>a-b);
  const left=along[Math.floor(along.length*.005)];
  const right=along[Math.floor(along.length*.995)]-len;
  const shift=(left+right)/2;
  assert.ok(along.length>1000&&Math.abs(shift-1.44)<.12&&Math.abs(left-right)<.19,[left,right].join(' '));
  let hits=0;
  for(const [mid,v] of [[1.9,0],[5.51,.76],[9.24,0]]){
    const strip=wall.filter(([u,d])=>Math.abs(u-mid-shift)<.88&&Math.abs(d-v)<.4);
    for(const [y,spandrel] of [[3.71,2.38],[7.54,5.49],[11.41,9.51],[15.19,13.33]]){
      const glass=strip.filter(q=>Math.abs(q[2]-y)<.62);
      const plaster=strip.filter(q=>Math.abs(q[2]-spandrel)<.57);
      const depth=median(plaster.map(q=>q[1]))-median(glass.map(q=>q[1]));
      const expected=y>14?.09:.18;
      assert.ok(glass.length>10&&plaster.length>10,edge);
      assert.ok(Math.abs(depth-expected)<.09,[mid,y,depth].join(' '));
      assert.ok(Math.abs(median(plaster.map(q=>q[1]))-v)<.08);
      if(y>14)assert.ok(median(glass.map(q=>q[3]))>40);
      for(const side of [-.51,.51])check(mid+side,y,'winGlassModern',expected-v);
      check(mid,spandrel,'plasterClean',-v);
      hits++;
    }
    assert.equal(inside(mid,.54),v>0);
    assert.ok(!inside(mid,.85));
  }
  for(const u of [4.1,7])assert.ok(inside(u,.7));
  for(const u of [3.9,7.23])assert.ok(!inside(u,.49));
  assert.equal(hits,12);
  console.log(edge,wall.length,'returns,',hits,'verified bays');
}

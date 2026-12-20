import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {createReformedChurch} from '../src/engine/landmarks.js';

const read=file=>readFileSync(new URL('../public/'+file,import.meta.url));
const json=file=>JSON.parse(read(file));
const dem=new DemField(json('data/rimavska-sobota-dem.json'));
const mats=new Proxy({},{get:(cache,k)=>cache[k]??=new THREE.MeshStandardMaterial({name:k})});
const church=createReformedChurch(dem,mats);
church.updateMatrixWorld(true);
const inverse=church.matrixWorld.clone().invert();
const local=(x,y,z)=>{
  const p=new THREE.Vector3(x,y,z).applyMatrix4(inverse);
  p.z+=18;
  return p;
};

// Use the emitted surfaces, including the front plaster and projecting
// metalwork. A vertical ray through a wall would miss that wall.
const window=new THREE.Box3(new THREE.Vector3(-11,12.5,2),new THREE.Vector3(11,21.5,4.4));
const tris=[];
for(const mesh of church.children){
  const pos=mesh.geometry.attributes.position;
  assert.equal(mesh.geometry.index,null);
  for(let i=0;i<pos.count;i+=3){
    const verts=[0,1,2].map(n=>{
      const p=new THREE.Vector3().fromBufferAttribute(pos,i+n).applyMatrix4(mesh.matrixWorld);
      return local(p.x,p.y,p.z);
    });
    if(window.intersectsBox(new THREE.Box3().setFromPoints(verts)))
      tris.push(new THREE.Triangle(...verts));
  }
}
const hit=new THREE.Vector3();
const error=p=>{
  let d=Infinity;
  for(const t of tris)d=Math.min(d,t.closestPointToPoint(p,hit).distanceToSquared(p));
  return Math.sqrt(d);
};
const summary=a=>{
  a.sort((x,y)=>x-y);
  return {n:a.length,median:a[a.length>>1],p95:a[Math.floor(.95*a.length)],max:a.at(-1)};
};

// Aerial LAS points in two fixed strips. Opposite slopes are evaluated
// separately. Keep every return in the strip, even vertical face returns.
const {origin,step,stride,file}=json('airborne/index.json');
const buf=gunzipSync(read('airborne/'+file));
const strips=[[],[]];
for(let i=0;i<buf.length;i+=stride){
  const x=origin[0]+step*buf.readUInt16LE(i),z=origin[2]+step*buf.readUInt16LE(i+4);
  if(x < -370 || x > -340 || z < -40 || z > -12)continue;
  const p=local(x,origin[1]+step*buf.readUInt16LE(i+2),z);
  if(p.y<13.3||p.y>21.3||p.z<2.74||p.z>3.56||Math.abs(p.x)<4||Math.abs(p.x)>10.08)continue;
  strips[+(p.x>0)].push(error(p));
}
const air=strips.map(summary);
console.log('Airborne parapet strips',air);

// Reproduce the old 12.51 m flower-shop diagnostic to explain the
// site mismatch, without changing its outline or the review criteria.
const shop=json('data/rs-buildings-3d.json').find(b=>b.i===2020);
const {p:ring}=shop,shopTop=shop.yg+.14+12.51;
function inside(x,z){
  let ok=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [u,v]=ring[i],[a,b]=ring[j];
    if((v>z)!==(b>z)&&x<u+(a-u)*(z-v)/(b-v))ok=!ok;
    const dx=a-u,dz=b-v,t=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz)));
    if(Math.hypot(x-u-t*dx,z-v-t*dz)<=.6)return false;
  }
  return ok;
}
// All high LAS echoes inside the same 60 cm setback above the
// florist. No upper limit, crop in church coordinates or colour filter.
// Measure to the neighbouring church mesh, including vertical faces.
const overShop=[];
for(let i=0;i<buf.length;i+=stride){
  const x=origin[0]+step*buf.readUInt16LE(i),z=origin[2]+step*buf.readUInt16LE(i+4);
  if(x < -372||x > -352||z < -40||z > -25)continue;
  const y=origin[1]+step*buf.readUInt16LE(i+2);
  if(y>shopTop+1.5&&inside(x,z))overShop.push(error(local(x,y,z)));
}
const highLAS=summary(overShop);
console.log('Airborne points over the florist, distance to the church',highLAS);
assert.equal(highLAS.n,105);
assert.ok(highLAS.median<.04&&highLAS.p95<.13&&highLAS.max<.22);

const [bx,bz]=json('data/rs-wall-alignment.json').registration.bias;
const street=[],cells=new Map();
for(const tile of json('scan-tiles/index.json').tiles){
  if(Math.abs(tile.cx+362)>62||Math.abs(tile.cz+33)>62)continue;
  const data=gunzipSync(read('scan-tiles/'+tile.file));
  assert.equal(data.toString('ascii',0,4),'SRF1');
  const n=data.readUInt32LE(4);
  const [X,Y,Z]=[0,1,2].map(j=>{
    const lo=data.readFloatLE(8+4*j),step=data.readFloatLE(20+4*j)/65535;
    let v=0;
    return k=>lo+((v=(v+data.readUInt16LE(36+2*(j*n+k)))&65535)*step);
  });
  for(let k=0;k<n;k++){
    const x=X(k)-bx,y=Y(k),z=Z(k)-bz;
    if(x<-372||x>-352||z<-40||z>-25||y<=shopTop+1.5||y>shopTop+5)continue;
    const c=36+6*n+k;
    if((data[c+n]>1.08*data[c]&&data[c+n]>1.10*data[c+2*n])||!inside(x,z))continue;
    const p=local(x,y,z);
    assert.ok(p.x< -4 && p.z>2.7 && p.z<3.6);
    const d=error(p);
    street.push(d);
    const key=Math.floor(x)*65536+Math.floor(z);
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(d);
  }
}
const ground=summary(street);
const supported=[...cells.values()].filter(a=>a.length>=2).map(summary);
console.log('Street scan above the shop',ground,'multi-hit cells',supported.length);
assert.ok(air[0].n>=125&&air[1].n>=105);
for(const strip of air)assert.ok(strip.median<.05&&strip.p95<.15&&strip.max<.23);
assert.equal(ground.n,339);
assert.equal(supported.length,9);
assert.ok(ground.median<.07&&ground.p95<.17&&ground.max<.23);
assert.ok(supported.every(q=>q.median<.16));

// Optional per-pass check driven by reformed_runs64.py. The independent
// tiles also contain the top of the parapet above the old 5 m ceiling.
if(process.argv[2]==='--independent'){
  const results=new Map();
  for(const [run,points] of JSON.parse(readFileSync(0,'utf-8'))){
    const near=[],upper=[],bins=new Set();
    for(const [x,y,z] of points){
      if(!inside(x,z)||y<=shopTop+1.5)continue;
      const d=error(local(x,y,z));
      if(y<=shopTop+5){
        near.push(d);
        bins.add(Math.floor(x)*65536+Math.floor(z));
      }else upper.push(d);
    }
    if(!near.length&&!upper.length)continue;
    const all=summary(near.concat(upper));
    console.log('Independent',run,'near',near.length,'above',upper.length,'cells',bins.size,all);
    results.set(run,{all,cells:bins.size});
    if(near.length>=50)assert.ok(bins.size>=6 && all.p95<.25,'Check registration in '+run);
  }
  for(const [run,count] of [[43,1448],[50,491]]){
    const {all,cells}=results.get(run);
    assert.equal(cells,9);
    assert.ok(all.n>=count && all.median<.11 && all.max<.4);
  }
}

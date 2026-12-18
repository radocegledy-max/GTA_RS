// Run with node scripts/square_roofs_test.mjs. These are geometric residuals
// to the same aerial survey used to fit the surfaces, not independent data.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {rowRoof} from '../src/engine/squareRoof.js';
import {squareProfiles} from '../src/engine/squareProfiles.js';

const read=file=>readFileSync(new URL('../public/'+file,import.meta.url));
const json=name=>JSON.parse(read('data/'+name+'.json'));
const models=json('rs-buildings-3d');
const input=[json('rs-bu'),json('rs-scan-facades').facades,json('rs-height-estimates')];
useMeasuredHeights(models,...input);
const selected=models.filter(b=>b.squareRoof);
assert.equal(selected.length,Object.keys(squareProfiles).length);
const saved=structuredClone(selected);
useMeasuredHeights(models,...input);
for(const [i,b] of selected.entries()){
  assert.deepEqual(b.squareRoof,saved[i].squareRoof);
  assert.equal(b.h,b.squareRoof.eave);
  assert.equal(b.surveyRidge,+b.squareRoof.top.toFixed(2));
}
function sample(b,delta){
  const triangles=[];
  let area=0,peak=-Infinity,windows=0;
  const builder={
    addTri(k,a,p,q,u,v,w){
      assert.ok([a,p,q,u,v,w].flat().every(Number.isFinite));
      const dx=p[0]-a[0],dz=p[2]-a[2],ex=q[0]-a[0],ez=q[2]-a[2];
      const det=dx*ez-ex*dz;
      assert.ok(Math.min(a[1],p[1],q[1])>=b.yg+.14+1-1e-5,'Above grade '+b.i);
      area+=Math.abs(det)*.5;
      peak=Math.max(peak,a[1],p[1],q[1]);
      triangles.push({a,p,q,dx,dz,ex,ez,det});
    },
    addQuad(k,a,p,q,r){
      assert.ok([a,p,q,r].flat().every(Number.isFinite));
      if(k==='sashPane')windows++;
      if(k==='plasterClean' && p[1]===a[1])
        assert.ok(q[1]>=a[1]-1e-5 && r[1]>=a[1]-1e-5,'Exposed side '+b.i);
    },
  };
  const top=b.yg+.14+b.h+delta;
  assert.ok(rowRoof(builder,{...b,h:b.h+delta},top,b.r,null));
  const footprint=Math.abs(b.p.reduce((s,[x,z],i)=>{
    const [u,v]=b.p[(i+1)%b.p.length];
    return s+x*v-z*u;
  },0)/2);
  assert.ok(Math.abs(area-footprint)<.00001,b.i+' area '+area+' vs '+footprint);
  assert.ok(Math.abs(peak-top-b.rise)<.0051,'Crest '+b.i);
  assert.equal(windows,b.squareRoof.dormers?.length??0);
  return triangles;
}
function surface(triangles,x,z){
  for(const {a,p,q,dx,dz,ex,ez,det} of triangles){
    const u=((x-a[0])*ez-(z-a[2])*ex)/det;
    const v=(dx*(z-a[2])-dz*(x-a[0]))/det;
    if(u>=-1e-7 && v>=-1e-7 && u+v<=1.0000001)
      return a[1]+u*(p[1]-a[1])+v*(q[1]-a[1]);
  }
  throw Error('Roof gap at '+x+', '+z);
}
function inside(ring,x,z){
  let yes=false;
  for(const [i,[u,v]] of ring.entries()){
    const [s,t]=ring[(i+1)%ring.length],dx=s-u,dz=t-v;
    const f=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz)));
    if((x-u-f*dx)**2+(z-v-f*dz)**2<.25)return false;
    if((v>z)!==(t>z)&&x<u+(z-v)*dx/dz)yes=!yes;
  }
  return yes;
}
const {file,stride,origin,step,count}=JSON.parse(read('airborne/index.json'));
const data=gunzipSync(read('airborne/'+file));
assert.equal(data.length,count*stride);
let all=[],faces=0;
for(const b of selected){
  sample(b,1.4);
  sample(b,2.5-b.h);
  const triangles=sample(b,0);
  faces+=triangles.length;
  const xs=b.p.map(p=>p[0]),zs=b.p.map(p=>p[1]);
  const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
  const errors=[];
  for(let i=0;i<data.length;i+=stride){
    if(data[i+6]!==1)continue;
    const x=data.readUInt16LE(i)*step+origin[0];
    if(x<x0||x>x1)continue;
    const z=data.readUInt16LE(i+4)*step+origin[2];
    if(z<z0||z>z1||!inside(b.p,x,z))continue;
    const y=data.readUInt16LE(i+2)*step+origin[1];
    errors.push(Math.abs(y-surface(triangles,x,z)));
  }
  errors.sort((a,b)=>a-b);
  const med=errors[Math.floor(errors.length/2)],within50=errors.filter(x=>x<.5).length/errors.length;
  console.log(b.i,b.h,b.surveyRidge,triangles.length,errors.length,med.toFixed(3),within50.toFixed(3));
  assert.ok(errors.length>1800 && med<.10 && within50>.68,'Roof fit '+b.i);
  all.push(...errors);
}
all.sort((a,b)=>a-b);
const median=all[Math.floor(all.length/2)],within50=all.filter(x=>x<.5).length/all.length;
console.log({roofs:selected.length,faces,points:all.length,median,within50});
assert.ok(selected.length===32 && median<.04 && within50>.90);

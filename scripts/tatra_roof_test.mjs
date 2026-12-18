// Run with node scripts/tatra_roof_test.mjs.
// Residuals are descriptive; these points also informed the roof sections.
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {applyFrontSurvey} from '../src/engine/squareElevations.js';
import {prepareTatraRoof,renderTatraRoof} from '../src/engine/tatraRoof.js';

const read=file=>readFileSync(new URL('../public/'+file,import.meta.url));
const models=JSON.parse(read('data/rs-buildings-3d.json'));
const b=models.find(m=>m.i===2178);
applyFrontSurvey([b]);
const old=structuredClone(b),other={i:2179};
prepareTatraRoof([other,b]);
prepareTatraRoof([b]);
assert.deepEqual(other,{i:2179});
assert.deepEqual(b,{...old,rise:19.75-old.h,surveyRidge:19.75});
assert.equal(renderTatraRoof(other),false);

const base=b.yg+.14;
function geometry(delta){
  const triangles=[];
  let total=0,returns=0;
  const builder={addQuad(key,a,c,d,e){
    if(key==='roofSoffit') {
      assert.equal(a[1],e[1]);
      assert.equal(c[1],d[1]);
      return;
    }
    assert.equal(key,'plasterClean');
    assert.ok([a,c,d,e].flat().every(Number.isFinite));
    assert.equal(a[1],base+b.h+delta);
    assert.ok(d[1]>=a[1]-1e-6 && e[1]>=a[1]-1e-6);
    returns++;
  }};
  const drawn=renderTatraRoof({...b,h:b.h+delta},builder,base+b.h+delta,(a,c,d)=>{
    assert.ok([a,c,d].flat().every(Number.isFinite));
    assert.ok(a[1]===c[1] || c[1]===d[1] || a[1]===d[1]);
    const dx=c[0]-a[0],dz=c[2]-a[2],ex=d[0]-a[0],ez=d[2]-a[2];
    const det=dx*ez-ex*dz;
    total+=Math.abs(det)*.5;
    triangles.push({a,c,d,dx,dz,ex,ez,det});
  });
  assert.ok(drawn && returns>0);
  assert.ok(Math.abs(total-1299.4769)<.001);
  const h=triangles.flatMap(({a,c,d})=>[a[1],c[1],d[1]]);
  assert.ok(Math.abs(Math.max(...h)-base-delta-19.75)<1e-6);
  assert.ok(Math.abs(Math.min(...h)-base-delta-8.52)<1e-6);
  return triangles;
}
const triangles=geometry(0);
geometry(1.2);

function surface(x,z){
  for(const {a,c,d,dx,dz,ex,ez,det} of triangles){
    const u=((x-a[0])*ez-(z-a[2])*ex)/det;
    const v=(dx*(z-a[2])-dz*(x-a[0]))/det;
    if(u>=-1e-7 && v>=-1e-7 && u+v<=1.0000001)
      return a[1]+u*(c[1]-a[1])+v*(d[1]-a[1]);
  }
  throw new Error('Uncovered roof at '+x+', '+z);
}
function inside(x,z) {
  let yes=false;
  for(let i=0;i<b.p.length;i++){
    const [x0,z0]=b.p[i],[x1,z1]=b.p[(i+1)%b.p.length];
    const dx=x1-x0,dz=z1-z0;
    const t=Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/(dx*dx+dz*dz)));
    if((x-x0-t*dx)**2+(z-z0-t*dz)**2<.25)return false;
    if((z0>z)!==(z1>z) && x<x0+(z-z0)*dx/dz)yes=!yes;
  }
  return yes;
}
const {file,stride,origin,step,count}=JSON.parse(read('airborne/index.json'));
const data=gunzipSync(read('airborne/'+file));
assert.equal(data.length,count*stride);
const errors=[];
for(let i=0;i<data.length;i+=stride) {
  if(data[i+6]===2)continue;
  const x=data.readUInt16LE(i)*step+origin[0],z=data.readUInt16LE(i+4)*step+origin[2];
  if(x < -259 || x > -199 || z < -131 || z > -78 || !inside(x,z))continue;
  const y=data.readUInt16LE(i+2)*step+origin[1];
  errors.push(Math.abs(y-surface(x,z)));
}
errors.sort((a,b)=>a-b);
const mean=errors.reduce((a,b)=>a+b,0)/errors.length;
const median=errors[Math.floor(errors.length*.5)],p90=errors[Math.floor(errors.length*.9)];
console.log({triangles:triangles.length,points:errors.length,mean,median,p90});
assert.ok(errors.length>23000 && median<.105 && mean<.34 && p90<.72);

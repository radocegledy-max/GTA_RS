import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {isCourt141} from '../src/engine/sobotkaCourt141.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=[],dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
const raw=[];addSobotka(models,raw,dem);
useMeasuredHeights(models,read('rs-bu'),{});
const b=models.find(q=>q.i===6285);
assert.ok(isCourt141(b));
assert.ok(!isCourt141({...b,p:b.p.slice().reverse()}));
const top=b.yg+.14+b.h,roof=[],rings=[],panels=[],caps=[],walls=[];
buildLoD3Buildings([b],dem,mats,{
  addPanel(){},
  addTri(k,a,c,d,s,t,u,n,col){
    if(k==='plasterClean'&&[a,c,d].every(p=>p[1]>=top))walls.push([a,c,d]);
    if(k==='roofSoffit')caps.push([a,c,d]);
    if(!k.toLowerCase().includes('roof')||k==='roofSoffit')return;
    assert.ok([a,c,d,s,t,u,n,col].flat().every(Number.isFinite));
    if(k!=="roofFlatWhite")assert.deepEqual(col,[1.105,1.606,1.841]);
    roof.push([a,c,d]);
  },
  addQuad(k,a,c,d,e,s,t,u,v,n,col){
    if(k!=='plasterClean'||!col)return;
    const p=[a,c,d,e];
    if([.047,.15,.83,.16].includes(col[0])&&n[1]>.6){
      assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);
      panels.push(p);
    }
  }
},{addPolygon(p){rings.push(p);}});
assert.equal(caps.length,32);
assert.equal(walls.length,18);
assert.equal(panels.length,7);
assert.equal(roof.length,23);
assert.deepEqual(rings,[b.p]);
// Every edge above the eave must meet exactly two faces.
const edges=new Map();
for(const tri of [...roof,...walls]){
  for(let i=0;i<3;i++){
    const a=tri[i],c=tri[(i+1)%3];
    if(Math.max(a[1],c[1])<=top+.110001)continue;
    const key=[a,c].map(q=>q.map(r=>r.toFixed(5)).join(',')).sort().join('/');
    edges.set(key,(edges.get(key)??0)+1);
  }
}
for(const [key,n] of edges)assert.equal(n,2,key);
const high=Math.max(...roof.flat().map(p=>p[1]));
assert.ok(panels.flat().every(p=>p[1]<high));
console.log('Sobôtka #6285: open southwest terrace and transverse ridge.');

import {SpatialCollisionGrid} from '../src/engine/city.js';
import {vehicleHull,driveStep,canOccupy} from '../src/engine/drivingCollision.js';
import {courtPlan141} from '../src/engine/sobotkaCourt141.js';
import west from '../src/data/sobotka.json' with {type:'json'};
const plan=west.find(q=>q.i===6285);
assert.deepEqual(plan.p,b.buFootprint);
assert.deepEqual(plan.p,raw[6285].buFootprint);
assert.deepEqual(b.p,raw[6285].p);
assert.equal(b.p.length,20);
assert.equal(b.buFootprint.length,22);
assert.deepEqual(b.p.slice(8),plan.p.slice(10));
assert.deepEqual(b.houseEntry,[8]);
assert.equal(courtPlan141({...plan,p:b.p}).p,b.p);
const grid=new SpatialCollisionGrid(),official=new SpatialCollisionGrid();
grid.addPolygon(rings[0]);
official.addPolygon(plan.p);

const disc=b.court141.disc;
assert.equal(disc.length,32);
for(const [x,y,z] of disc.flat()){
  assert.ok(!grid.contains(x,z));
  assert.ok(Math.abs(y-dem.heightAt(x,z)-.175)<.00001);
}
const [u,,v]=disc[0][0];
assert.ok(official.contains(u,v));
const tx=Math.cos(-.17),tz=Math.sin(-.17);
const x=(l,d)=>u+l*tx-d*tz,z=(l,d)=>v+l*tz+d*tx;
for(const direction of [1,-1]){
  const hull=vehicleHull({width:1.94,length:4.52});
  const car={pos:{x:x(0,8),y:0,z:z(0,8)},
    heading:-Math.atan2(tz,tx)+(direction>0?Math.PI:0),hull};
  const dist=()=>(car.pos.z-v)*tx-(car.pos.x-u)*tz;
  assert.equal(driveStep(grid,car,direction*7,0),0);
  assert.ok(Math.abs(dist()-1)<.01);
  assert.ok(official.contains(car.pos.x,car.pos.z));
  const impact=driveStep(grid,car,direction*8,0);
  assert.ok(impact>.9);
  assert.ok(Math.abs(dist()+29/12-hull.l)<.25);
  assert.ok(canOccupy(grid,car.pos.x,car.pos.z,car.heading,hull));
  const start=dist();
  driveStep(grid,car,-2*direction,0);
  assert.ok(dist()>start+1.9);
}
if(process.argv.includes('--report'))console.log(JSON.stringify({top,bu:b.buFootprint,p:b.p,e:b.rf.e,base:b.yg+.14,roof,panels,caps,high,disc}));

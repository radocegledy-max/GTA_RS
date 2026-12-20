import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {isWalk150} from '../src/engine/sobotkaWalk150.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=[],dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
const raw=[];addSobotka(models,raw,dem);
useMeasuredHeights(models,read('rs-bu'),{});
const b=models.find(q=>q.i===6141);
assert.ok(isWalk150(b));
assert.ok(!isWalk150({...b,p:b.p.slice().reverse()}));
const top=b.yg+.14+b.h,roof=[],rings=[],panels=[],caps=[],walls=[];
const aprons=[],center=b.walk150[0].map((x,i)=>(x+b.walk150[2][i])/2);
buildLoD3Buildings([b],dem,mats,{
  addPanel(){},
  addTri(k,a,c,d,s,t,u,n,col){
    if(k==='plasterClean'&&[a,c,d].every(p=>p[1]>=top))walls.push([a,c,d]);
    if(k==='roofSoffit')caps.push([a,c,d]);
    if(!k.toLowerCase().includes('roof')||k==='roofSoffit')return;
    assert.ok([a,c,d,s,t,u,n,col].flat().every(Number.isFinite));
    if(k!=="roofFlatWhite")assert.deepEqual(col,[2.156,2.326,1.861]);
    roof.push([a,c,d]);
  },
  addQuad(k,a,c,d,e,s,t,u,v,n,col){
    if((k==='sidewalk'||k==='plasterClean')&&n[1]>.99&&a[1]<top){
      const offset=i=>(a[i]+c[i]+d[i]+e[i])/4-center[i];
      if(Math.hypot(offset(0),offset(2))<1.12)aprons.push([a,c,d,e]);
    }
    if(k!=='plasterClean'||!col)return;
    const p=[a,c,d,e];
    if([.31,.185,.63,.89,.68].includes(col[0])&&n[1]>.6){
      assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);
      panels.push(p);
    }
  }
},{addPolygon(p){rings.push(p);}});
assert.deepEqual(aprons,[b.walk150]);
assert.equal(caps.length,37);
assert.equal(walls.length,12);
assert.equal(panels.length,6);
assert.equal(roof.length,40);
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
console.log('Sobôtka #6141: open southern path, two dormers and east return.');

import {SpatialCollisionGrid} from '../src/engine/city.js';
import {vehicleHull,driveStep,canOccupy} from '../src/engine/drivingCollision.js';
import {walkPlan150} from '../src/engine/sobotkaWalk150.js';
import west from '../src/data/sobotka.json' with {type:'json'};
const plan=west.find(q=>q.i===6141);
assert.deepEqual(plan.p,b.buFootprint);
assert.deepEqual(plan.p,raw[6141].buFootprint);
assert.deepEqual(b.p,raw[6141].p);
assert.equal(b.p.length,21);
assert.equal(b.buFootprint.length,25);
assert.deepEqual(b.p.slice(8),plan.p.slice(12));
assert.deepEqual(b.houseEntry,[7]);
assert.equal(walkPlan150({...plan,p:b.p}).p,b.p);
const grid=new SpatialCollisionGrid(),official=new SpatialCollisionGrid();
grid.addPolygon(rings[0]);
official.addPolygon(plan.p);

const walk=b.walk150;
assert.equal(walk.length,4);
for(const [x,y,z] of walk)assert.ok(Math.abs(y-dem.heightAt(x,z)-.141)<.00001);
const u=(walk[0][0]+walk[3][0])/2,v=(walk[0][2]+walk[3][2])/2;
const tx=Math.cos(.211),tz=Math.sin(.211);
const x=(l,d)=>u+l*tx-d*tz,z=(l,d)=>v+l*tz+d*tx;
for(const d of [.15,.6,1.4,2.45]){
  assert.ok(official.contains(x(0,d),z(0,d)));
  assert.ok(!grid.contains(x(0,d),z(0,d)));
  assert.ok(grid.contains(x(0,-d),z(0,-d)));
}
for(const direction of [1,-1]){
  const hull=vehicleHull({width:1.94,length:4.52});
  const car={pos:{x:x(0,8),y:0,z:z(0,8)},
    heading:-Math.atan2(tz,tx)+(direction>0?Math.PI:0),hull};
  const dist=()=>(car.pos.z-v)*tx-(car.pos.x-u)*tz;
  assert.equal(driveStep(grid,car,direction*5.5,0),0);
  assert.ok(Math.abs(dist()-2.5)<.01);
  assert.ok(official.contains(car.pos.x,car.pos.z));
  const impact=driveStep(grid,car,direction*8,0);
  assert.ok(impact>.9);
  assert.ok(Math.abs(dist()-hull.l)<.25);
  assert.ok(canOccupy(grid,car.pos.x,car.pos.z,car.heading,hull));
  const start=dist();
  driveStep(grid,car,-2*direction,0);
  assert.ok(dist()>start+1.9);
}
if(process.argv.includes('--report'))console.log(JSON.stringify({top,bu:b.buFootprint,p:b.p,e:b.rf.e,base:b.yg+.14,roof,panels,caps,high,walk,walls}));

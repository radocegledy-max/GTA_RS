import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {isDrive138} from '../src/engine/sobotkaDrive138.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=[],dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
const raw=[];addSobotka(models,raw,dem);
useMeasuredHeights(models,read('rs-bu'),{});
const b=models.find(q=>q.i===6242);
assert.ok(isDrive138(b));
assert.ok(!isDrive138({...b,p:b.p.slice().reverse()}));
const top=b.yg+.14+b.h,roof=[],rings=[],panels=[],caps=[],walls=[];
buildLoD3Buildings([b],dem,mats,{
  addPanel(){},
  addTri(k,a,c,d,s,t,u,n,col){
    if(k==='plasterClean'&&[a,c,d].every(p=>p[1]>=top))walls.push([a,c,d]);
    if(k==='roofSoffit')caps.push([a,c,d]);
    if(!k.toLowerCase().includes('roof')||k==='roofSoffit')return;
    assert.ok([a,c,d,s,t,u,n,col].flat().every(Number.isFinite));
    if(k!=="roofFlatWhite")assert.deepEqual(col,[1.202,2.664,4.793]);
    roof.push([a,c,d]);
  },
  addQuad(k,a,c,d,e,s,t,u,v,n,col){
    if(k!=='plasterClean'||!col)return;
    const p=[a,c,d,e];
    if([.86,.25,.32,.66,.12,.69,.73].includes(col[0])&&n[1]>.6){
      assert.ok(Math.abs(Math.hypot(...n)-1)<1e-6);
      panels.push(p);
    }
  }
},{addPolygon(p){rings.push(p);}});
assert.equal(caps.length,17);
assert.equal(walls.length,17);
assert.equal(panels.length,13);
assert.equal(roof.length,18);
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
console.log('Sobôtka #6242: open SE driveway, north gable and west cover.');

import {SpatialCollisionGrid} from '../src/engine/city.js';
import {vehicleHull,driveStep,canOccupy} from '../src/engine/drivingCollision.js';
import {drivePlan138,driveway138} from '../src/engine/sobotkaDrive138.js';
import {addMappedWalks} from '../src/engine/sobotkaWays.js';
import west from '../src/data/sobotka.json' with {type:'json'};
const plan=west.find(q=>q.i===6242);
assert.deepEqual(plan.p,b.buFootprint);
assert.deepEqual(plan.p,raw[6242].buFootprint);
assert.deepEqual(b.p,raw[6242].p);
assert.equal(b.p.length,8);
assert.equal(b.buFootprint.length,12);
assert.deepEqual(b.p.slice(2),plan.p.slice(2,8));
assert.deepEqual(b.homeDoors,{5:[2.5]});
assert.equal(drivePlan138({...plan,p:b.p}).p,b.p);
const grid=new SpatialCollisionGrid(),official=new SpatialCollisionGrid();
grid.addPolygon(rings[0]);
official.addPolygon(plan.p);
const links=[];
addMappedWalks({addQuad(k,...p){if(k==='sidewalk')links.push(p.slice(0,4));}},dem,mats,[{p:[]}]);
assert.ok(links.length>=3);
const [[ax,az],[cx,cz]]=driveway138.p;
const heading=Math.atan2(cx-ax,cz-az),sx=Math.sin(heading),sz=Math.cos(heading);
const x=t=>ax+sx*t,z=t=>az+sz*t;
assert.ok(official.contains(x(2.5),z(2.5)));
assert.ok(!grid.contains(x(2.5),z(2.5)));
assert.ok(grid.contains(x(-1),z(-1)));
// Approach the wall straight and again in reverse gear, including the
// last metre before the southern corner. Both bumpers must stop there.
for(const offset of [-1.4,0,1.40,2.25])for(const direction of [1,-1]){
  const hull=vehicleHull({width:1.94,length:4.52});
  const car={pos:{x:x(10)-sz*offset,y:0,z:z(10)+sx*offset},
    heading:heading+(direction>0?Math.PI:0),hull};
  const dist=()=>(car.pos.x-ax)*sx+(car.pos.z-az)*sz;
  for(let k=0;k<32;k++){
    driveStep(grid,car,direction*.2,0);
    assert.ok(canOccupy(grid,car.pos.x,car.pos.z,car.heading,hull));
  }
  assert.ok(Math.abs(dist()-3.6)<.01);
  assert.equal(official.contains(car.pos.x,car.pos.z),offset<2.25);
  const impact=driveStep(grid,car,12*direction,0);
  assert.ok(impact>.9);
  assert.ok(Math.abs(dist()-hull.l)<.24);
  assert.ok(!grid.contains(car.pos.x,car.pos.z));
  const d=dist();
  driveStep(grid,car,-2*direction,0);
  assert.ok(dist()>d+1.9);
}
// The southern corner must not block a path entirely outside the house.
for(const direction of [1,-1]){
  const hull=vehicleHull({width:1.94,length:4.52});
  const car={pos:{x:x(10)-sz*4.25,y:0,z:z(10)+sx*4.25},
    heading:heading+(direction>0?Math.PI:0),hull};
  assert.equal(driveStep(grid,car,direction*15,0),0);
  assert.ok(Math.abs((car.pos.x-ax)*sx+(car.pos.z-az)*sz+5)<.01);
}
console.log('SE driveway: both bumpers stop at the corrected wall, clear passage past the corner.');
if(process.argv.includes('--report'))console.log(JSON.stringify({top,bu:b.buFootprint,p:b.p,e:b.rf.e,base:b.yg+.14,roof,panels,caps,high,links}));

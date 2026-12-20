import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {localFacade47} from '../src/engine/retail47.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {docks,depotWall} from '../src/engine/sobotkaDepot.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const raw=get('rimavska-sobota-osm').buildings,atlas=get('rs-scan-facades');
addOutbuildings(models,raw,dem);
useMeasuredHeights(models,get('rs-bu'),atlas.facades,get('rs-height-estimates'));
const b=models.find(q=>q.i===6082),before=structuredClone(b),base=b.yg+.14;
for(const delta of [{i:0},{c:'house'},{p:b.p.slice(1)},{p:b.p.toReversed()}])
  assert.equal(depotWall({...b,...delta},4),false);
assert.deepEqual(docks,[12.6,15.6,18.6,21.6,24.6]);
const close=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' vs '+b);
const grid=new SpatialCollisionGrid(),mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
const frames=new Map([0,4,5].map(i=>[i,localFacade47(b,i,null,base)]));
const windows=[],parcels=[],doors=[];
let top=-Infinity;
function measure(k,p,col){
  assert.ok(p.flat().every(Number.isFinite));
  top=Math.max(top,...p.map(q=>q[1]-base));
  if(p.length!==4)return;
  for(const [i,f] of frames){
    const hw=p.map(([x,y,z])=>[(x-f.x)*f.a+(z-f.z)*f.c,y-base,(x-f.x)*f.n[0]+(z-f.z)*f.n[2]]);
    if(!hw.every(([u,y,d])=>u>0&&u<f.L&&d>.06&&d<.14))continue;
    const u=hw.reduce((n,r)=>n+r[0],0)/4;
    if(k==='shopGlass'&&hw.every(q=>Math.abs(q[2]-.072)<1e-4))windows.push([i,+u.toFixed(2)]);
    if(col?.[0]>.4&&col[1]<.04&&col[2]<.11){
      if(hw.every(q=>Math.abs(q[2]-.075)<1e-4&&q[1]>4.55))parcels.push([i,Math.min(...hw.map(q=>q[0]))]);
      if(hw.every(q=>Math.abs(q[2]-.073)<1e-4))doors.push([i,+u.toFixed(2)]);
    }
  }
}
buildLoD3Buildings([b],dem,mats,{
  antennaPass(){},
  addTri(k,a,c,d){measure(k,[a,c,d]);},
  addQuad(k,a,c,d,e,t1,t2,t3,t4,n,col){measure(k,[a,c,d,e],col);}
},grid,atlas);
assert.deepEqual(b,before);close(top,8.26);
const values=(pairs,i)=>pairs.filter(q=>q[0]===i).map(q=>q[1]).sort((a,b)=>a-b);
for(const [i,u]of [[4,24.67],[0,9.85]])close(Math.min(...values(parcels,i)),u);
assert.deepEqual(values(doors,4),docks);
assert.deepEqual(values(doors,0),[12.6,15.6]);
assert.deepEqual(values(windows,4),[9.48,14.06,18.64,23.13]);
assert.deepEqual(values(windows,5),[.99,4.14]);
const ceiling=(i,u,d)=>{
  const [x,z]=frames.get(i).at(u,d);return grid.ceilingAlong({x,z},{x,z})-base;
};
close(ceiling(4,4,.4),3.10);
close(ceiling(4,34,.91),3.43);
close(ceiling(0,4,.9),3.43);
close(ceiling(5,.9,.42),2.40);
assert.equal(ceiling(4,9,.5),Infinity);
assert.equal(ceiling(0,29,.5),Infinity);
assert.ok(grid.contains(...frames.get(4).at(21.6,-.2)));
assert.ok(!grid.contains(...frames.get(4).at(21.6,.2)));
console.log({id:b.i,doors,windows,top});

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepareWestCourt76,renderWestCourt76} from '../src/engine/westCourt76.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {localFacade47} from '../src/engine/retail47.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const raw=get('rimavska-sobota-osm').buildings,atlas=get('rs-scan-facades'),b=models.find(x=>x.i===5847);
const before=structuredClone(b),original=structuredClone(raw[b.i]);
addOutbuildings(models,raw,dem);
useMeasuredHeights(models,get('rs-bu'),atlas.facades,get('rs-height-estimates'));
assert.deepEqual(models.filter(q=>q.westCourt76).map(q=>q.i),[5847]);
assert.deepEqual(b.buFootprint,before.p);
assert.deepEqual(raw[b.i].buFootprint,original.p);
assert.deepEqual(raw[b.i].p,b.p);
assert.equal(raw[b.i].t,original.t);
assert.equal(b.p.length,b.f.length);
for(const k of ['i','yg','h','zbgis','calibrated'])assert.deepEqual(b[k],before[k]);
const after=structuredClone(b);prepareWestCourt76(models,raw);assert.deepEqual(b,after);
for(const delta of [{i:0},{h:4},{ho:[b.p]},{p:b.p.slice(1)},{rf:{m:'hip'}},{zbgis:''}]){
  const q={...before,...delta};
  prepareWestCourt76([q],null);assert.ok(!q.westCourt76);
  assert.equal(renderWestCourt76({...b,...delta}),false);
}
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
const base=b.yg+.14,grid=new SpatialCollisionGrid(),f=localFacade47(before,0,null,base);
const close=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' vs '+b);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
let top=-Infinity,total=0,panels=0,recess=0,glass=0;
const levels=new Set();
function measure(k,p){
  assert.ok(p.flat().every(Number.isFinite));
  top=Math.max(top,...p.map(q=>q[1]-base));
  const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
  assert.ok(y.sub(x).cross(z.sub(x)).length()>1e-8,'degenerate '+k);
  if(k.startsWith('roof')){
    total+=area(p.map(([x,,z])=>[x,z]));
    levels.add(+(p[0][1]-base).toFixed(2));
  }
  if(k==='shopGlass'){
    glass++;
    if(p.every(([x,,z])=>Math.abs((x-f.x)*f.n[0]+(z-f.z)*f.n[2]+10.432)<1e-4))recess++;
  }
}
buildLoD3Buildings([b],dem,mats,{
  antennaPass(){},
  addTri(k,a,c,d){measure(k,[a,c,d]);},
  addQuad(k,a,c,d,e){measure(k,[a,c,d,e]);},
  addPanel(k,p,uv,ix){
    panels++;
    let expected=Math.hypot(p[1][0]-p[0][0],p[1][2]-p[0][2])*(p[2][1]-p[0][1]),actual=0;
    for(let i=4;i<p.length;i+=4)expected-=Math.hypot(p[i+2][0]-p[i][0],p[i+2][2]-p[i][2])*(p[i+1][1]-p[i][1]);
    for(let i=0;i<ix.length;i+=3){
      const ps=ix.slice(i,i+3).map(j=>p[j]);measure(k,ps);
      const [x,y,z]=ps.map(q=>new THREE.Vector3(...q));actual+=y.sub(x).cross(z.sub(x)).length()*.5;
    }
    close(actual,expected);
  }
},grid,atlas);
close(area(b.buFootprint),121.5308);close(total,478.3735);close(total,area(b.p));
close(top,9.54);assert.deepEqual(levels,new Set([3.68,3.98,4.82,6.93]));
for(const [u,v]of [[-5.8,-1],[-1,4],[12,11],[17,9],[7,-10],[0,6],[8.17,9.15],[8.16,12.75]])
  assert.ok(grid.contains(...f.at(u,v)));
for(const [u,v]of [[7,4],[10,11],[9,13],[15,-12.1],[-6,3],[-1,7]])
  assert.ok(!grid.contains(...f.at(u,v)));
const point=(u,v)=>{const [x,z]=f.at(u,v);return {x,z};};
close(grid.ceilingAlong(point(7,4),point(7,8)),base+2.71);
close(grid.ceilingAlong(point(9,-11),point(9,-13)),base+2.87);
assert.equal(panels,14);assert.equal(recess,17);assert.equal(glass,58);
console.log({id:b.i,total,top,panels,recess,glass});

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepareYardWing66,renderYardWing66} from '../src/engine/yardWing66.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {localFacade47} from '../src/engine/retail47.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const raw=get('rimavska-sobota-osm').buildings,atlas=get('rs-scan-facades'),b=models.find(x=>x.i===4428);
const before=structuredClone(b),original=structuredClone(raw[4428].p);
addOutbuildings(models,raw,dem);
useMeasuredHeights(models,get('rs-bu'),atlas.facades,get('rs-height-estimates'));
assert.deepEqual(models.filter(q=>q.yardWing66).map(q=>q.i),[4428]);
assert.deepEqual(b.buFootprint,before.p);
assert.deepEqual(raw[4428].buFootprint,original);
assert.deepEqual(raw[4428].p,b.p);
assert.equal(b.p.length,b.f.length);
for(const k of ['i','c','yg','w','zbgis'])assert.deepEqual(b[k],before[k]);
const after=structuredClone(b);prepareYardWing66(models,raw,dem);assert.deepEqual(b,after);
for(const delta of [{i:0},{h:4},{ho:[b.p]},{p:b.p.slice(1)},{rf:{m:'flat'}}])
  assert.equal(renderYardWing66({...b,...delta}),false);
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
const base=b.yg+.14,grid=new SpatialCollisionGrid(),f=localFacade47(before,1,null,base);
const close=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' vs '+b);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
let top=-Infinity,total=0,slope=0,panels=0,recess=0;
function measure(k,p){
  assert.ok(p.flat().every(Number.isFinite));
  top=Math.max(top,...p.map(q=>q[1]-base));
  const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
  assert.ok(y.sub(x).cross(z.sub(x)).length()>1e-8,'degenerate '+k);
  if(/Roof|roof/.test(k)){
    total+=area(p.map(([x,,z])=>[x,z]));
    if(Math.max(...p.map(v=>v[1]))>base+3.6)slope++;
  }
  if(p.length===4&&p.every(([x,,z])=>Math.abs((x-f.x)*f.n[0]+(z-f.z)*f.n[2]+.61)<1e-4))recess++;
}
buildLoD3Buildings([b],dem,mats,{
  antennaPass(){},
  addTri(k,a,c,d){measure(k,[a,c,d]);},
  addQuad(k,a,c,d,e){measure(k,[a,c,d,e]);},
  addPanel(k,p,uv,ix){
    panels++;assert.equal(p.length,8);
    close(Math.hypot(p[4][0]-p[6][0],p[4][2]-p[6][2]),2.96);
    for(let i=0;i<ix.length;i+=3)measure(k,ix.slice(i,i+3).map(j=>p[j]));
  }
},grid,atlas);
close(area(b.buFootprint),20.60);close(total,169.54135);close(total,area(b.p));
close(top,3.62);close(b.h+b.rise,b.surveyRidge);
assert.equal(slope,4);assert.equal(panels,1);assert.equal(recess,1);
for(const u of [-15,-9,-3,2]){
  assert.ok(grid.contains(...f.at(u,-1)));
  assert.ok(!grid.contains(...f.at(u,1)));
}
assert.ok(grid.contains(...f.at(-9,-8)));
assert.ok(!grid.contains(...f.at(-3,-8)));
assert.ok(!grid.contains(...f.at(2,-5)));
console.log({id:b.i,total,top,slope,recess});

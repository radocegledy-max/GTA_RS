import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {localFacade47} from '../src/engine/retail47.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {renderPremisesWall67} from '../src/engine/premises67.js';
import {premisesBoards67} from '../src/engine/premisesBoards67.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const b=get('rs-buildings-3d').find(q=>q.i===2357),saved=structuredClone(b);
const dem=new DemField(get('rimavska-sobota-dem')),grid=new SpatialCollisionGrid();
const atlas=get('rs-scan-facades'),calibrate=()=>useMeasuredHeights([b],get('rs-bu'),atlas.facades,get('rs-height-estimates'));
calibrate();const after=structuredClone(b);calibrate();assert.deepEqual(b,after);
for(const k of ['i','c','p','f','yg','y0','r'])assert.deepEqual(b[k],saved[k]);
assert.equal(b.h,4.22);assert.equal(b.surveyRidge,4.64);assert.equal(b.estimate.source,'scan');
for(const delta of [{i:0},{p:b.p.slice(1)},{h:12},{square:true},{rf:{m:'shed'}},{zbgis:true},{ho:[b.p]}])
  assert.equal(renderPremisesWall67({...b,...delta},1),false);
const close=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' vs '+b);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
const base=b.yg+.14,mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
let top=-Infinity,total=0,panels=0,glass=0,pads=0;
const holes=[],front=localFacade47(b,9,null,base);
function inspect(k,p){
  assert.ok(p.flat().every(Number.isFinite));
  top=Math.max(top,...p.map(q=>q[1]-base));
  const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
  assert.ok(y.sub(x).cross(z.sub(x)).length()>1e-8,'degenerate '+k);
  if(k==='winGlassModern')glass++;
  if(p.every(q=>Math.abs(q[1]-base-.375)<.001)&&area(p.map(([x,,z])=>[x,z]))>2)pads++;
  if(/Roof|roof/.test(k)){
    total+=area(p.map(([x,,z])=>[x,z]));
    for(const q of p)close(q[1]-base,4.30);
  }
}
buildLoD3Buildings([b],dem,mats,{
  addTri(k,a,c,d){inspect(k,[a,c,d]);},
  addQuad(k,a,c,d,e){inspect(k,[a,c,d,e]);},
  addPanel(k,p,uv,ix){
    panels++;
    for(let i=4;i<p.length;i+=4)holes.push(p.slice(i,i+4));
    for(let i=0;i<ix.length;i+=3)inspect(k,ix.slice(i,i+3).map(j=>p[j]));
  }
},grid,atlas);
console.log({id:b.i,total,top,panels,holes:holes.length,pads,glass});
close(top,4.64);
for(const [low,high] of [[1.92,6.56],[2.08,6.72],[2.40,7.04]])close(top,high-low);
close(area(b.p),599.14);
close(total,area([b.p[0],b.p[1],b.p[2],b.p[5],b.p[6],[-384.97764706,462.07137255],...b.p.slice(9)]));
assert.equal(pads,2);assert.equal(panels,13);assert.equal(holes.length,10);assert.equal(glass,49);
assert.equal(holes.filter(p=>Math.abs(p[0][1]-base-.375)<.001).length,3);
// The only opening in the poster wall starts above all three panels.
const frontHoles=holes.filter(p=>p.every(([x,,z])=>Math.abs((x-front.x)*front.n[0]+(z-front.z)*front.n[2])<.001));
assert.equal(frontHoles.length,1);close(frontHoles[0][0][1]-base,2.39);
assert.equal(new Set(premisesBoards67.map(s=>s.id)).size,3);
for(const [i,s] of premisesBoards67.entries()){
  const [x,z]=front.at([1.32,3.78,6.27][i],.105);
  close(x,s.x);close(z,s.z);close(Math.sin(s.rotY),front.n[0]);close(Math.cos(s.rotY),front.n[2]);
  close(dem.heightAt(x,z)+s.yOff,base+1.23);
  assert.ok(s.builtin&&s.enabled&&s.gable&&!s.title&&!s.imageData);
  assert.ok(1.23+s.h/2+.12<2.39);
  assert.ok(grid.contains(...front.at(3.78,-.2))&&!grid.contains(...front.at(3.78,.5)));
}
for(const edge of [3,7]){
  const f=localFacade47(b,edge,null,base);
  assert.ok(grid.contains(...f.at(f.L/2,-.4))&&!grid.contains(...f.at(f.L/2,.4)));
}

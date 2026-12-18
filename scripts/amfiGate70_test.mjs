import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3,MeshStandardMaterial} from 'three';
import {prepareAmfiGate70,renderAmfiGate70} from '../src/engine/amfiGate70.js';
import {amfiBoard70 as slot} from '../src/engine/amfiBoard70.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=get('rs-buildings-3d'),raw=get('rimavska-sobota-osm').buildings,dem=new DemField(get('rimavska-sobota-dem'));
const ids=[4007,4015,4025,4030],original=new Map(ids.map(i=>[i,structuredClone(raw[i].p)]));
const atlas=get('rs-scan-facades'),survey=get('rs-bu'),heights=get('rs-height-estimates');
addOutbuildings(models,raw,dem);
useMeasuredHeights(models,survey,atlas.facades,heights);
const entries=models.filter(q=>q.amfiGate70).sort((a,b)=>a.i-b.i),after=structuredClone(entries);
assert.deepEqual(entries.map(q=>q.i),ids);
prepareAmfiGate70(entries,raw,dem);
useMeasuredHeights(entries,survey,atlas.facades,heights);
assert.deepEqual(entries,after);
const grid=new SpatialCollisionGrid(),mats=new Proxy({},{get:(t,k)=>t[k]??=new MeshStandardMaterial({name:k})});
const close=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' vs '+b);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
for(const b of entries){
  const i=b.i,large=i===4030||i===4007;
  assert.equal(b.c,'commercial');
  assert.equal(b.estimate.source,i===4007?'model':'scan');
  assert.equal(b.h,large?2.59:2.88);
  assert.deepEqual(raw[i].buFootprint,original.get(i));
  assert.deepEqual(raw[i].p,b.p);
  assert.equal(b.p.length,large?16:8);
  assert.equal(b.p.length,b.f.length);
  close(area(b.buFootprint),area(original.get(i)));
  if(i===4030)close(area(b.p),3.80*4*1.49);
  if(i===4007)close(area(b.p),4.14*4*1.66);
  for(const delta of [{i:0},{h:12},{square:true},{p:b.p.slice(1)},{ho:[b.p]},{rf:{m:'shed'}},{c:'garage'},{zbgis:true}])
    assert.equal(renderAmfiGate70({...b,...delta}),false);
  let faces=0,top=-Infinity,total=0,openings=0;
  const base=b.yg+.14;
  function check(k,p,n){
    faces++;
    assert.ok(p.flat().every(Number.isFinite));
    close(Math.hypot(...n),1);
    top=Math.max(top,...p.map(q=>q[1]-base));
    const [x,y,z]=p.map(q=>new Vector3(...q));
    assert.ok(y.sub(x).cross(z.sub(x)).length()>1e-8,'degenerate '+k);
    if(k==='roofFlatWhite'){
      total+=area(p.map(([x,,z])=>[x,z]));
      for(const q of p)close(q[1]-base,large?2.64:2.93);
    }
  }
  buildLoD3Buildings([b],dem,mats,{
    addTri(k,a,c,d,u,v,w,n){check(k,[a,c,d],n);},
    addQuad(k,a,c,d,e,u,v,w,t,n){check(k,[a,c,d,e],n);},
    addPanel(k,p,uv,ix,n){
      assert.equal(p.length,8);openings++;
      close(p[4][1]-base,.98);close(p[5][1]-base,2.04);
      close(Math.hypot(p[4][0]-p[6][0],p[4][2]-p[6][2]),i===4015?.72:.69);
      for(let j=0;j<ix.length;j+=3)check(k,ix.slice(j,j+3).map(t=>p[t]),n);
    }
  },grid,atlas);
  close(total,area(b.p));
  close(top,large?2.97:3.08);
  assert.equal(openings,large?0:1);
  assert.ok(faces>100);
  console.log({i,total,top,openings,faces});
}
const W=(u,v)=>[-1599.16641+.60843154*u-.79360636*v,-339.025752+.79360636*u+.60843154*v];
const E=(u,v)=>[-1474.70566+.96152395*u+.27472113*v,-253.069811-.27472113*u+.96152395*v];
for(const p of [W(0,-10),W(-1,-1),W(2.12,-6),W(2.12,-2),E(4.12,9.24),E(5,14),E(2,0)])assert.ok(grid.contains(...p));
for(const p of [W(0,-5),W(-1,2),W(3,-6),E(3,9.24),E(5,9.24),E(4,4)])assert.ok(!grid.contains(...p));
assert.ok(slot.enabled&&slot.builtin&&slot.gable&&!slot.title&&!slot.imageData);
const [x,z]=W(1.965,-5.27);close(slot.x,x);close(slot.z,z);
close(Math.sin(slot.rotY),-.60843154);close(Math.cos(slot.rotY),-.79360636);
close(dem.heightAt(x,z)+slot.yOff,dem.surfaceAt(...W(2.12,-5.27))+1.07);
assert.ok(slot.w+.24<7.65-.25&&slot.h+.24<1.745);

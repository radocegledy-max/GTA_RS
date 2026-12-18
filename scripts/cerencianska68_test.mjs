import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {DemField} from '../src/engine/dem.js';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {renderCerencianska68} from '../src/engine/cerencianska68.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=read('rimavska-sobota-osm').buildings;
const dem=new DemField(read('rimavska-sobota-dem')),scan=read('rs-scan-facades');
const plan=structuredClone(models.find(b=>b.i===4352).p);
addOutbuildings(models,raw,dem);
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===4352),base=b.yg+.14;
assert.deepEqual(b.p,plan);
assert.equal(b.h,15.09);
assert.equal(renderCerencianska68(b,2),false);
assert.equal(renderCerencianska68({...b,i:4417},4),false);
const [x0,z0]=b.p[0],[x1,z1]=b.p[3],L=Math.hypot(x1-x0,z1-z0);
const dx=(x1-x0)/L,dz=(z1-z0)/L;
const uvh=([x,h,z])=>[(x-x0)*dx+(z-z0)*dz,(x-x0)*dz-(z-z0)*dx,h-base];
const near=(x,y,e=.001)=>assert.ok(Math.abs(x-y)<e,x+' vs '+y);
const center=q=>[0,1,2].map(j=>q.reduce((s,p)=>s+p[j],0)/q.length);
const triangle=(a,b,c)=>new THREE.Triangle(...[a,b,c].map(q=>new THREE.Vector3(...q))).getArea();
let apertures=0;
const door=[],steps=[],rails=[],sides=[],cap=[],windows=[];
const collector={
  addQuad(key,a,c,d,e,t,u,v,w,n,tint){
    const p=[a,c,d,e],q=p.map(uvh),[x,z,h]=center(q);
    assert.ok(p.flat().every(Number.isFinite));
    assert.ok(triangle(a,c,d)>1e-8);
    if(key==='shopGlass')door.push(q);
    if(key==='winGlassModern')windows.push([x,z,h]);
    if(key==='plasterClean'&&n[1]>.99&&tint?.[0]===.42&&tint?.[1]===.39&&Math.abs(x-23.11)<.1)steps.push(q);
    if(key==='plasterClean'&&n[1]>.6&&n[1]<.99&&tint?.[0]===.20)sides.push(q);
    if(key==='plasterClean'&&n[0]*dz-n[2]*dx>.99&&tint?.[0]===.42&&tint?.[1]===.53)rails.push(q);
    if(key==='anthraciteMetal'&&n[1]>.99&&h>18.8)cap.push(q);
  },
  addPanel(key,p,uv,indices){
    assert.ok(p.flat().every(Number.isFinite));
    apertures+=p.length/4-1;
    let solid=0,actual=0;
    for(let i=0;i<p.length;i+=4){
      const size=triangle(p[i],p[i+1],p[i+2])+triangle(p[i],p[i+2],p[i+3]);
      assert.ok(size>.001);
      solid+=i===0?size:-size;
    }
    for(let i=0;i<indices.length;i+=3)actual+=triangle(...indices.slice(i,i+3).map(k=>p[k]));
    near(actual,solid,1e-6);
  }
};
for(const i of [3,4])assert.equal(renderCerencianska68(b,i,collector,base,dem),true);
assert.equal(door.length,1);
assert.equal(apertures,59);
assert.equal(windows.length,62);
assert.equal(windows.filter(([u,v,h])=>h>15.09&&v>1).length,4);
assert.equal(rails.length,13);
assert.equal(sides.length,2);
assert.equal(cap.length,1);
assert.ok(Math.max(...cap[0].map(q=>q[1]))>3.74);
const sill=Math.min(...door[0].map(q=>q[2]));
steps.sort((a,b)=>center(a)[1]-center(b)[1]);
assert.equal(steps.length,6);
near(sill,center(steps[0])[2]);
near(sill,1.04);
for(let i=1;i<steps.length;i++){
  const rise=center(steps[i-1])[2]-center(steps[i])[2];
  near(rise,.16,.01);
  // Projected v varies along the true edge. Pair the coincident corners.
  const prev=steps[i-1],next=steps[i];
  for(const [a,z] of [[prev[2],next[1]],[prev[3],next[0]]]){
    near(a[0],z[0],1e-6);
    near(a[1],z[1],1e-6);
  }
}
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
const grid=new SpatialCollisionGrid(),noop=()=>{};
buildLoD3Buildings([b],dem,mats,{addQuad:noop,addTri:noop,addPanel:noop},grid,scan);
for(const [u,v] of [[7.4,1.78],[18,2.98],[23,4.30],[27,2.98],[38,1.78]]){
  const at=d=>({x:x0+dx*u+dz*d,z:z0+dz*u-dx*d});
  assert.equal(grid.resolve(at(v),.32).hit,true,'entry '+u);
  assert.equal(grid.resolve(at(v+.5),.32).hit,false,'pavement '+u);
}
assert.deepEqual(b.p,plan);
console.log('Čerenčianska 221/24 verified 59 openings, 62 windows, 6 rises, 13 rail panels, 2 sloping sides and 5 collisions');
if(process.argv.includes('--report'))console.log(JSON.stringify({base,x0,z0,dx,dz,rails,steps,cap,door}));

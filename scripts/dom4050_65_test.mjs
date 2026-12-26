// v65: 4050 as the owner described it and our sources measure it: straight
// walls in render with banded rustication, white surrounds, three windows
// a row to the street and four along the church fence with the door between
// them on the ground floor, a hipped tiled roof with the stacks the lidar shows.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepare} from './nalezy63/prep.mjs';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {has4050_65,layout4050_65,roof4050_65,renderHouse4050_65} from '../src/engine/house4050_65.js';
const json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
const q=json('../src/data/house4050_65.json'),scan=json('../public/data/rs-scan-facades.json'),ads=json('../public/data/rs-ad-surfaces90.json');
const {models,dem}=prepare();
const b=models.find(m=>m.i===4050),base=b.yg+.14;

// Every number names its source; what no source shows is marked.
for(const k of ['planSrc','bandSrc','chimneySrc'])assert.ok(q[k].length>60,k);
for(const part of [q.wall,q.plinth,q.window,q.roof,...q.walls])assert.ok(part.src.length>60);
assert.ok(has4050_65(b));
assert.ok(Math.abs(b.h-q.h)<.01);

// The plan: four corners of the source ring, every other point of it a
// recess of at most 0.5 m behind the straight wall.
const dist=([x,z],[ax,az],[cx,cz])=>{
  const L=Math.hypot(cx-ax,cz-az),t=Math.max(0,Math.min(1,((x-ax)*(cx-ax)+(z-az)*(cz-az))/L/L));
  return Math.hypot(x-ax-t*(cx-ax),z-az-t*(cz-az));
};
const onPlan=p=>Math.min(...q.plan.map((a,i)=>dist(p,a,q.plan[(i+1)%4])));
assert.equal(q.plan.length,4);
for(const c of q.plan)assert.ok(b.p.some(p=>Math.hypot(p[0]-c[0],p[1]-c[1])<.01));
for(const p of b.p)assert.ok(onPlan(p)<.5);

// Openings. Long wall to the church fence: four upstairs; downstairs three
// and the door under the third upper window. Street wall: three and three.
const walls=layout4050_65(),[long,yard,party,street]=walls;
const {lower,upper,w,casing}=q.window,[cord0,cord1]=q.cordon,[crown0,crown1]=q.crown;
assert.ok(Math.abs(long.L-18.61)<.02&&Math.abs(street.L-12.17)<.02);
assert.ok(long.street&&street.street&&!yard.street&&!party.street);
const row=(wall,r)=>wall.cells.filter(c=>c.row===r);
assert.equal(row(long,'upper').length,4);
assert.equal(row(long,'lower').length,3);
assert.equal(row(street,'upper').length,3);
assert.equal(row(street,'lower').length,3);
assert.equal(party.cells.length,0);
// The fifth axis of v64 (17.2–17.6) had no evidence and is gone.
assert.ok(long.cells.every(c=>c.r<16));
const [du,dw,dh]=long.door;
assert.ok(row(long,'lower').some(c=>c.r<du-dw/2-casing*2)&&row(long,'lower').some(c=>c.l>du+dw/2+casing*2));
assert.ok(row(long,'lower').every(c=>c.r+casing<du-dw/2||c.l-casing>du+dw/2));
assert.ok(row(long,'upper').some(c=>Math.abs(c.u-du)<.2));
assert.ok(walls.every(x=>x===long||!x.door));
for(const wall of walls){
  const us=wall.cells.map(c=>c.u);
  for(const c of wall.cells){
    assert.ok(c.l-casing>.3&&c.r+casing<wall.L-.3);
    assert.ok(Math.abs(c.r-c.l-w)<1e-9);
    assert.deepEqual([c.b,c.t],c.row==='lower'?lower:upper);
  }
  for(const r of ['lower','upper']){
    const s=row(wall,r).map(c=>c.u).sort((a,c)=>a-c);
    for(let i=1;i<s.length;i++)assert.ok(s[i]-s[i-1]>w+2*casing+.3);
  }
  // Outward normals.
  assert.ok((wall.a[0]+667.5)*wall.n[0]+(wall.a[1]+331.5)*wall.n[1]>0);
}
// Unverified: the whole yard wall, and the one lower window behind the fence.
assert.ok(yard.cells.length===6&&yard.cells.every(c=>c.unverified));
assert.deepEqual(long.cells.filter(c=>c.unverified).map(c=>[c.row,c.u]),[['lower',14.8]]);
assert.ok(street.cells.every(c=>!c.unverified));
// Rows sit between plinth, string course and crown cornice.
const top=upper[1]+casing+q.window.pediment.frieze+.06+q.window.pediment.rise;
assert.ok(lower[0]>q.plinth.h+.5&&lower[1]+casing<cord0&&upper[0]-.1>cord1&&top<crown0&&crown1<q.h);

// The drawn house.
const mats=new Proxy({},{get:(c,k)=>c[k]??=new THREE.MeshStandardMaterial({name:String(k)})});
const polys=[],grid=new Proxy({},{get:(c,k)=>k==='addPolygon'?p=>polys.push(p):()=>{}});
const near=p=>Math.hypot(p[0]+667.5,p[2]+331.5)<16;
const seen={},panels=[],panes=[],roof=[],stacks=[];
const note=(k,v)=>{if(v.every(near))seen[k]=(seen[k]??0)+1;};
const g=buildLoD3Buildings([b],dem,mats,{
  addQuad(k,a,c,d,e,...rest){
    const v=[a,c,d,e];note(k,v);
    if(k==='sashPane')panes.push(v);
    if(k==='plasterClean'&&v.every(near)&&Math.min(...v.map(p=>p[1]))>base+q.h+.5)stacks.push(v);
  },
  addTri(k,a,c,d){note(k,[a,c,d]);if(k==='tile65')roof.push([a,c,d]);},
  addPanel(k,p,uv,index,n,rgb){note(k,p);if(k==='rustic65'||k==='rusticFaint65'||k==='plasterClean')panels.push({p,n,rgb});}
},grid,scan);
assert.ok(!seen.boards63);
// Rusticated render: two panels on each street wall (under and over the string course), one on each rear wall.
assert.equal(panels.length,6);
for(const {p,rgb} of panels){
  for(const v of p)assert.ok(onPlan([v[0],v[2]])<.16,'wall off the straight plan');
  // Ochre: red well above green above blue.
  assert.ok(rgb[0]>rgb[1]*1.5&&rgb[1]>rgb[2]*1.5);
}
const points=panels.reduce((n,{p})=>n+p.length,0);
// Six outlines, four more points where the door cuts the lower panel, one ring per window.
assert.equal(points,6*4+4+19*4);
// Joints of the rustication.
assert.ok(Math.abs(q.wall.joint-.31)<.02);
// Panes: 19, each in its row, set back behind the wall face of its wall.
assert.equal(panes.length,19);
for(const v of panes){
  const ys=v.map(p=>p[1]-base),lo=Math.min(...ys),hi=Math.max(...ys);
  assert.ok((Math.abs(lo-lower[0])<.01&&Math.abs(hi-lower[1])<.01)||(Math.abs(lo-upper[0])<.01&&Math.abs(hi-upper[1])<.01));
  for(const p of v)assert.ok(onPlan([p[0],p[2]])<.2);
}
// White surrounds and cornices; the plinth and the eaves soffit in plain render.
assert.ok(seen.trimWhite>19*20);
assert.ok(seen.plasterClean>=4*2+5+4);
// The paving along the three free walls stays.
assert.ok(seen.sidewalk>=3);
// Hip roof: eaves at the wall top, ridge at the lidar level, wider than the plan.
const {eave,ridge}=roof4050_65();
assert.equal(roof.length,6);
const ys=roof.flat().map(p=>p[1]-base);
assert.ok(Math.abs(Math.min(...ys)-q.h)<.01&&Math.abs(Math.max(...ys)-q.roof.ridge)<.01);
assert.ok(q.roof.ridge-q.h>3&&q.roof.ridge-q.h<4.5);
const size=(p,i)=>Math.hypot(p[(i+1)%4][0]-p[i][0],p[(i+1)%4][1]-p[i][1]);
assert.ok(Math.abs(size(eave,0)-20.1)<.15&&Math.abs(size(eave,1)-12.6)<.4);
const span=Math.hypot(ridge[1][0]-ridge[0][0],ridge[1][1]-ridge[0][1]);
assert.ok(span>5.5&&span<8);
// v73: three stacks; two views from the street showed the fourth body of the lidar to be a roof hatch. Each above the roof plane and under the survey crest.
assert.equal(q.chimneys.length,3);
assert.equal(stacks.length,3*2*6+6);
for(const {at:[x,z],top:crest} of q.chimneys){
  assert.ok(onPlan([x,z])>2.5);
  assert.ok(crest>q.roof.ridge-.6&&crest<=b.surveyRidge+.6);
  assert.ok(stacks.some(v=>v.every(p=>Math.hypot(p[0]-x,p[2]-z)<.8)&&Math.abs(Math.max(...v.map(p=>p[1]))-base-crest)<.01));
}
// Collider on the straight plan; one door leaf; no pane on the wall to the neighbour (v73: the view 4050_1 shows it blank, the four derived ones are gone).
const own=polys.filter(p=>p.every(v=>Math.hypot(v[0]+667.5,v[1]+331.5)<16));
assert.deepEqual(own,[q.plan]);
const m=new THREE.Matrix4(),pos=new THREE.Vector3(),rot=new THREE.Quaternion(),s=new THREE.Vector3();
const inst={};
g.traverse(o=>{
  if(!o.isInstancedMesh)return;
  for(let i=0;i<o.count;i++){
    o.getMatrixAt(i,m);m.decompose(pos,rot,s);
    if(Math.hypot(pos.x+667.5,pos.z+331.5)>16)continue;
    (inst[o.material?.name]??=[]).push(pos.clone());
  }
});
assert.equal(inst.shopDoorArch.length,1);
const doorAt=[long.a[0]+long.t[0]*du,long.a[1]+long.t[1]*du];
assert.ok(Math.hypot(inst.shopDoorArch[0].x-doorAt[0],inst.shopDoorArch[0].z-doorAt[1])<.2);
assert.equal(inst.winGlassModern,undefined);

// A ring that has moved is left to the general renderer.
assert.equal(renderHouse4050_65({...b,p:b.p.map(([x,z])=>[x+1,z])},{},dem,grid),false);
assert.ok(!has4050_65(models.find(m=>m.i===4190)));
// No advertising surface on or by this house.
for(const ad of ads)assert.ok(onPlan([ad.x,ad.z])>3,ad.id);
console.log('dom4050 v65 ok',seen);

// v63: the depot by the bridge (6535/5798/5809), the board cladding of 4050
// and the walls where a door or gate replaced a window (3126, 5082, 5083).
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepare} from './nalezy63/prep.mjs';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {streetHouseOpenings,streetHouseKeys} from '../src/engine/streetHouses.js';
import {depotFaces63,depotTint63,depotPanels63} from '../src/engine/depot63.js';
import {facadePaint63,facadeMaterial63,facadeBands63} from '../src/engine/facades63.js';
import {rows63,leaf63} from '../src/engine/doorSwaps63.js';
const json=p=>JSON.parse(readFileSync(new URL(p,import.meta.url)));
const depot=json('../src/data/depot63.json'),swaps=json('../src/data/door-swaps63.json'),clad=json('../src/data/facades63.json');
const scan=json('../public/data/rs-scan-facades.json'),ads=json('../public/data/rs-ad-surfaces90.json');
const {models,dem}=prepare();
const get=id=>models.find(b=>b.i===id);
const mats=new Proxy({},{get:(c,k)=>c[k]??=new THREE.MeshStandardMaterial({name:String(k)})});
const grid=new Proxy({},{get:()=>()=>{}});
const edge=(b,i)=>{const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length];return {x,z,a,c,L:Math.hypot(a-x,c-z)};};
const near=(b,[x,,z])=>b.p.some(([px,pz])=>Math.hypot(px-x,pz-z)<.01)||inside(b.p,x,z);
const inside=(p,x,z)=>p.reduce((c,[a,b],i)=>{const [d,e]=p[(i+1)%p.length];return (b>z)!==(e>z)&&x<a+(d-a)*(z-b)/(e-b)?!c:c;},false);
const lum=([r,g,b])=>.2126*r+.7152*g+.0722*b;

// Every entry names what it was read from.
for(const q of [depot.wall,...Object.values(depot.faces),...Object.values(depot.panels).flat(),
  ...Object.values(swaps.walls),...Object.values(clad.boards)])assert.ok(q.src?.length>20);

// --- depot ---------------------------------------------------------------
// The heights of yardDepot50 stay: the scan confirmed them.
const hall=get(6535);
assert.ok(hall?.yardDepot50);
for(const [id,eave,ridge] of [[6535,6.03,8.23],[5798,6.37,6.37],[5809,6.37,6.37]]){
  const b=get(id);
  assert.ok(Math.abs(b.yg+.14+b.h-eave)<.002&&Math.abs(b.yg+.14+b.surveyRidge-ridge)<.002,String(id));
  assert.equal(b.estimate.source,'scan');
  let highest=-Infinity;
  buildLoD3Buildings([b],dem,mats,{addPanel(){},addQuad(){},addTri(k,a,c,d){
    // Structures read from the air are drawn with any building; keep to this plan.
    if(k.endsWith('roofFlatWhite')&&[a,c,d].every(v=>near(b,v)))highest=Math.max(highest,a[1],c[1],d[1]);
  }},grid,scan);
  assert.ok(Math.abs(highest-ridge)<.002,id+' roof '+highest);
}
for(const key of depot.wall.edges){
  const [id,i]=key.split('_').map(Number),b=get(id);
  assert.ok(b.yardDepot50&&i<b.p.length&&!(b.f[i]&1),key);
  assert.ok(lum(depotTint63(key))<.2,key);
}
// The south-east gable is pale in the scan and stays so.
for(const key of ['6535_8','5798_1'])assert.equal(depotTint63(key),null);
{
  const key='6535_6',{L}=edge(hall,6),cells=depotFaces63(key),top=hall.yg+.14+hall.h;
  assert.ok(Math.abs(L-35.08)<.05);
  assert.equal(cells.filter(c=>c[4]!=='gate').length,15);
  assert.equal(cells.filter(c=>c[4]==='gate').length,1);
  for(const [j,[l,r,s,t]] of cells.entries()){
    assert.ok(l>.3&&r<L-.3&&l<r&&t<top-.3&&(s==null||s<t&&s>1));
    for(const [a,c,d,e] of cells.slice(0,j))assert.ok(l>=c+.05||r<=a-.05||(s??-9)>=e+.2||t<=(d??-9)-.2,key+' overlap '+j);
  }
  // The strip of eight panes stands over the gate.
  const gate=cells.find(c=>c[4]==='gate'),strip=cells.slice(0,8);
  assert.ok(strip.every(c=>c[0]>gate[0]-1.2&&c[1]<gate[1]+1.2&&c[2]>gate[3]+.3));
  for(const q of depotPanels63(key))assert.ok(q.l>gate[1]+3&&q.r<=L&&q.b<q.t);
  let glass=0,darkWalls=0,paleWalls=0;
  for(const id of [6535,5798,5809])buildLoD3Buildings([get(id)],dem,mats,{
    addQuad(k,a,c,d,e){assert.ok([a,c,d,e].flat().every(Number.isFinite));if(k==='winGlassModern')glass++;},
    addTri(){},
    addPanel(k,p,uv,index,n,rgb){if(lum(rgb)<.2)darkWalls++;else paleWalls++;}
  },grid,scan);
  assert.ok(glass>=25,glass);
  assert.equal(darkWalls,depot.wall.edges.length);
  assert.equal(paleWalls,2);
}

// --- 4050 ----------------------------------------------------------------
{
  const b=get(4050),q=clad.boards[4050];
  assert.equal(b.p.length,28);
  for(let i=0;i<28;i++){
    const on=q.edges.includes(i);
    assert.equal(facadeMaterial63(b,i),on?'boards63':undefined);
    assert.equal(!!facadePaint63(b,i),on);
    assert.equal(facadeBands63(b,i).length,on?2:0);
  }
  // The two long rear walls are on no picture.
  assert.ok(!q.edges.includes(14)&&!q.edges.includes(15));
  for(const [s,e,d] of q.bands)assert.ok(s<e&&e<b.h&&d>0&&d<.2);
  // A plan that has moved drops the entry.
  assert.equal(facadeMaterial63({...b,p:b.p.map(([x,z])=>[x+1,z])},1),undefined);
  assert.equal(facadeMaterial63({...get(4190)},1),undefined);
  let boards=0,plaster=0,bands=0;
  buildLoD3Buildings([b],dem,mats,{
    addQuad(k,a){if(k==='trimWhite')bands++;},addTri(){},
    addPanel(k){if(k==='boards63')boards++;else if(k==='plasterClean')plaster++;}
  },grid,scan);
  assert.equal(boards,q.edges.length);
  assert.ok(plaster>=1);
  assert.ok(bands>=q.edges.length*q.bands.length*3);
}

// --- doors and gates -------------------------------------------------------
const cellsOf=key=>{
  const [id,i]=key.split('_').map(Number),b=get(id),{x,z,a,c,L}=edge(b,i),base=b.yg+.14;
  const ground=u=>dem.surfaceAt(x+(a-x)/L*u,z+(c-z)/L*u)-base;
  return {b,i,L,cells:streetHouseOpenings(b,i,L,ground)};
};
for(const [key,q] of Object.entries(swaps.walls)){
  const {b,i,L,cells}=cellsOf(key),{x,z,a,c}=edge(b,i);
  assert.ok(Math.hypot(x-q.a[0],z-q.a[1])<.35&&Math.hypot(a-q.b[0],c-q.b[1])<.35,key);
  assert.ok(!(b.f[i]&1)&&b.c==='house',key);
  assert.ok(cells?.length,key);
  for(const [j,s] of cells.entries()){
    assert.ok(s.l>.05&&s.r<L-.05&&s.l<s.r&&s.b<s.t&&s.t<=b.h-.17,key);
    assert.ok(cells.slice(0,j).every(r=>s.l>=r.r||s.r<=r.l||s.b>=r.t||s.t<=r.b),key);
  }
  // No advertising surface hangs on a wall whose openings changed.
  for(const ad of ads){
    const t=((ad.x-x)*(a-x)+(ad.z-z)*(c-z))/L,off=Math.abs((ad.x-x)*(c-z)-(ad.z-z)*(a-x))/L;
    assert.ok(!(t>-1&&t<L+1&&off<1.5),key+' '+ad.id);
  }
}
{
  const {cells}=cellsOf('3126_2');
  assert.deepEqual(cells.map(c=>c.kind),['gate','gate','gate','gate']);
  assert.ok(cells.every(c=>Math.abs(c.r-c.l-2.2)<.01&&c.t===1.85));
}
{
  const {cells}=cellsOf('5083_0');
  assert.equal(cells.filter(c=>c.kind==='gate').length,1);
  assert.equal(cells.filter(c=>c.kind==='door').length,0);
  assert.equal(cells.filter(c=>c.kind==='window').length,5);
  const gate=cells.find(c=>c.kind==='gate');
  assert.ok(Math.abs(gate.l-.54)<.01&&Math.abs(gate.r-2.5)<.01&&gate.t===1.93);
  assert.ok(leaf63(get(5083),0,1.52));
}
{
  const {b,cells}=cellsOf('5082_2');
  assert.deepEqual(cells.map(c=>c.kind).sort(),['door','window','window','window']);
  assert.ok(leaf63(b,2,5.2)&&!leaf63(b,2,7.1)&&!leaf63(b,1,5.2));
  // The measured wall of the same house keeps its own rows.
  assert.ok(streetHouseKeys.includes('5082_1')&&!streetHouseKeys.includes('5082_2'));
  const rows=[[.75,2.15,2.01,1.22,6.21]];
  assert.equal(rows63(b,1,rows),rows);
}
// A wall that no longer runs between the two corners keeps its old rows.
{
  const b=get(3126),moved={...b,p:b.p.map(([x,z])=>[x+2,z])};
  assert.equal(rows63(moved,2,undefined),undefined);
  assert.equal(rows63(b,1,undefined),undefined);
}
// Whole buildings: the gate wall of 3126 draws no window any more.
{
  const b=get(3126),{x,z}=edge(b,2);
  let panels=0,holes=0;
  buildLoD3Buildings([b],dem,mats,{addQuad(){},addTri(){},addPanel(k,p){
    if(p[0][0]!==x||p[0][2]!==z)return;
    panels++;holes=(p.length-4)/4;
  }},grid,scan);
  assert.equal(panels,1);
  assert.equal(holes,4);
}
console.log('nalezy63 ok');

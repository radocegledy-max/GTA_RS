// v79: walls of halls, shops and blocks read from the street views (src/data/halls79.json, src/engine/halls79.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Matrix4} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {applyFootprintShifts54} from '../src/engine/footprintShifts54.js';
import {useAerialGround} from '../src/engine/aerialGround.js';
import {useAerialBuildings} from '../src/engine/aerialBuildings.js';
import {useRoofFixes53} from '../src/engine/roofFixes53.js';
import {useRoofFixes54} from '../src/engine/roofFixes54.js';
import {useHandModels56} from '../src/engine/handModels56.js';
import {useRoofFixes58} from '../src/engine/roofFixes58.js';
import {useDepot63} from '../src/engine/depot63.js';
import {useGymnasium60} from '../src/engine/gymnasium60.js';
import {useHouse1635} from '../src/engine/house1635_60.js';
import {useOutlines71} from '../src/engine/outlines71.js';
import {useRoofFixes67} from '../src/engine/roofFixes67.js';
import {useFloors73} from '../src/engine/floors73.js';
import {wall79,rest79,owns79,slots79,useHalls79} from '../src/engine/halls79.js';
import {owns76} from '../src/engine/facades76.js';
import data from '../src/data/halls79.json' with {type:'json'};
import data76 from '../src/data/facades76.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const atlas=read('rs-scan-facades'),models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
applyFootprintShifts54(models,dem);
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
useAerialGround(dem,models);useAerialBuildings(models);
for(const use of [useRoofFixes53,useRoofFixes54,useHandModels56,useRoofFixes58,useDepot63,useGymnasium60,useHouse1635,useOutlines71,useRoofFixes67])use(models);
useFloors73(models);
useHalls79(models);
const by=new Map();
for(const b of models){const id=b.partOf??b.i;by.set(id,[...(by.get(id)??[]),b]);}
const mats=new Proxy({},{get:(c,k)=>c[k]??=new MeshStandardMaterial({name:String(k)})});
const none=new Proxy({},{get:()=>()=>{}});
const WALLS=Object.entries(data.walls),EMPTY={walls:{},rest:{}};
const find=w=>{for(const b of by.get(+w[0].split('_')[0])??[]){const i=(b.p??[]).findIndex((p,j)=>wall79(b,j)===w[1]);if(i>=0)return {b,i};}return null;};

// The house path of the game redraws the ring of 3081, so two of its walls exist only there.
const REDRAWN=new Set(['3081_0','3081_8']);
// The restaurant 5942 has its own wall; here only the invented windows go.
const OWN=new Set(['5942_2']);

function draw(b,all=data){
  const q=new Map(),boxes=[],m=new Matrix4();
  const tri=(k,a,c,d,rgb)=>{for(const p of [a,c,d])assert.ok(p.every(Number.isFinite),b.i+' '+k);if(!q.has(k))q.set(k,[]);q.get(k).push({p:[a,c,d],rgb});};
  const rec={buckets:new Map(),bucket(k){let v=this.buckets.get(k);if(!v)this.buckets.set(k,v={pos:[],nrm:[],uv:[],col:[],idx:[]});return v;},
    addTri(k,a,c,d,u,v,w,n,rgb){tri(k,a,c,d,rgb);},
    addQuad(k,a,c,d,e,u,v,w,x,n,rgb){tri(k,a,c,d,rgb);tri(k,a,d,e,rgb);},
    addPanel(k,P,uv,ix,n,rgb){for(let i=0;i<ix.length;i+=3)tri(k,P[ix[i]],P[ix[i+1]],P[ix[i+2]],rgb);}};
  globalThis.__halls79=all;
  try{buildLoD3Buildings([b],dem,mats,rec,none,atlas).traverse(o=>{if(o.isInstancedMesh)for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);boxes.push([o.material.name,...m.elements.slice(12,15)]);}});}
  finally{delete globalThis.__halls79;}
  return {q,boxes};
}
// Boxes (glass, frames) in front of a stretch of a wall.
function near(boxes,b,i,l,r,y0,y1,name=/lass/i){
  const [x0,z0]=b.p[i],[x1,z1]=b.p[(i+1)%b.p.length],L=Math.hypot(x1-x0,z1-z0),t=[(x1-x0)/L,(z1-z0)/L],ys=b.yg+.14;
  return boxes.filter(([k,x,y,z])=>{
    const u=(x-x0)*t[0]+(z-z0)*t[1],d=Math.abs((x-x0)*t[1]-(z-z0)*t[0]);
    return name.test(k)&&u>l&&u<r&&d<.4&&y-ys>y0&&y-ys<y1;
  });
}

test('every entry is a real wall with a source, and its openings lie on it',()=>{
  assert.ok(WALLS.length>180);
  for(const e of WALLS){
    const [k,w]=e;
    if(!REDRAWN.has(k))assert.ok(find(e),k+' has no such wall');
    assert.match(w.src,/^(pohľad \d+_\d+|odhad)/,k);
    for(const q of [...w.win??[],...w.shop??[]]){
      assert.ok(q[2]>q[0]&&q[3]>q[1],k+' '+q);
      assert.ok(q[0]>-.7&&q[2]<w.L+.7,k+' '+q);
    }
    for(const [u,dw,h] of w.door??[])assert.ok(u>0&&u<w.L&&dw>.5&&dw<2.2&&h>=1.55,k+' door '+[u,dw,h]);
    const S=[...w.win??[],...w.shop??[]];
    S.forEach((p,i)=>S.slice(i+1).forEach(q=>assert.ok(p[0]>=q[2]||p[2]<=q[0]||p[1]>=q[3]||p[3]<=q[1],k+' windows overlap '+p+' | '+q)));
  }
  for(const [id,w] of Object.entries(data.rest)){assert.ok(by.has(+id),id);assert.match(w.src,/^(odhad|pohľad)/,id);}
});

test('no colour would be drawn black',()=>{
  for(const [k,w] of [...WALLS,...Object.entries(data.rest)])for(const s of JSON.stringify({...w,sign:0}).match(/#[0-9a-f]{6}/gi)??[])
    assert.ok(Math.max(...[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)))>=112,k+' '+s);
});

test('hand models and walls of the layer v76 are not taken over',()=>{
  const hand=JSON.parse(readFileSync(new URL('../src/data/houses74.json',import.meta.url))),own=new Set(Object.keys(hand.houses??hand));
  for(const [k] of WALLS){const id=k.split('_')[0];assert.ok(!own.has(id),k);assert.ok(![4224,2022,2119,4641,4642,4643,4050].includes(+id),k);}
  for(const [k,w] of WALLS)if(!w.keep&&data76.walls[k])assert.fail(k+' is in both layers');
});

test('advertising areas stay clear of openings, fields, signs and canopies',()=>{
  let seen=0;
  for(const s of read('rs-ad-surfaces90'))for(const e of WALLS){
    if(REDRAWN.has(e[0]))continue;
    const {b,i}=find(e),[k,w]=e,[x0,z0]=b.p[i],[x1,z1]=b.p[(i+1)%b.p.length],L=Math.hypot(x1-x0,z1-z0),tx=(x1-x0)/L,tz=(z1-z0)/L;
    const u=(s.x-x0)*tx+(s.z-z0)*tz,off=Math.abs((s.x-x0)*tz-(s.z-z0)*tx);
    if(off>1.2||w.keep&&!w.sign&&!w.canopy||u<-s.w/2||u>L+s.w/2||Math.abs(Math.sin(s.rotY)*tx+Math.cos(s.rotY)*tz)>.3)continue;
    seen++;
    const a=[u-s.w/2,s.yOff-s.h/2,u+s.w/2,s.yOff+s.h/2],ground=dem.surfaceAt(s.x,s.z)-b.yg-.14;a[1]+=ground;a[3]+=ground;
    // Windows of the photograph may lie under a planned board only where the game had windows before.
    const inside=[...w.win??[],...w.shop??[]].filter(q=>!(q[0]>=a[2]||q[2]<=a[0]||q[1]>=a[3]||q[3]<=a[1]));
    if(inside.length)assert.ok(near(draw(b,EMPTY).boxes,b,i,a[0]-.7,a[2]+.7,a[1]-.7,a[3]+.7).length>=inside.length*.9,k+' new windows under '+s.id);
    for(const q of [...w.loggia??[],...(w.sign??[]).map(([u,y,sw,sh])=>[u-sw/2,y-sh/2,u+sw/2,y+sh/2]),
      ...(w.canopy??[]).map(([l,r,y])=>[l,y-.2,r,y]),...(w.balcony??[]).map(([l,r,y])=>[l,y,r,y+1]),...(w.gate??[]).map(([l,r,t])=>[l,0,r,t]),...(w.door??[]).map(([m,dw,h])=>[m-dw/2,0,m+dw/2,h])])
      assert.ok(q[0]>=a[2]||q[2]<=a[0]||q[1]>=a[3]||q[3]<=a[1],k+' covers '+s.id+' '+q+' | '+a);
  }
  assert.ok(seen>=3);
});

test('every changed building is drawn, with the cladding that was read',()=>{
  for(const id of new Set([...WALLS.map(([k])=>+k.split('_')[0]),...Object.keys(data.rest).map(Number)])){
    const q=new Set();
    for(const b of by.get(id))for(const [k,v] of draw(b).q)if(v.length)q.add(k);
    for(const [k,w] of WALLS)if(+k.split('_')[0]===id&&!w.keep&&!OWN.has(k))
      assert.ok(q.has({plaster:'plaster79',sheet:'sheet79',sheetH:'sheet79',cassette:'cassette79',panel:'panel79',worn:'worn79',brick:'brick79',stone:'stone79'}[w.mat]),k+' '+w.mat);
  }
});

test('walls without windows on the photograph have none, and get them back without the layer',()=>{
  const blank=WALLS.filter(([k,w])=>!w.keep&&!w.win&&!w.shop&&!w.loggia&&!w.door&&!w.gate);
  assert.ok(blank.length>15);
  let invented=0;
  for(const e of blank){
    const {b,i}=find(e),now=draw(b).boxes;
    assert.equal(near(now,b,i,.3,e[1].L-.3,.3,b.h-.2).length,0,e[0]+' still has glass');
    invented+=near(draw(b,EMPTY).boxes,b,i,.3,e[1].L-.3,.3,b.h-.2).length>0;
  }
  assert.ok(invented>10,'removed on '+invented);
});

test('signs of the shops stay on the walls drawn anew',()=>{
  for(const id of [4223,4076])for(const b of by.get(id)){
    const box=all=>(draw(b,all).q.get('plasterClean')??[]).filter(({rgb,p})=>p.every(v=>v[1]>b.yg+4.6)&&Math.max(...p.map(v=>v[1]))>b.yg+7.4).length;
    assert.ok(box(EMPTY)>0);assert.ok(box(data)>=box(EMPTY)*.9,id+' lost its signs');
  }
  const [k,w]=WALLS.find(([k])=>k==='561_7');
  assert.ok(w.sign.some(s=>s[4]==='REŠTAURÁCIA'),k);
  const all=WALLS.flatMap(([,w])=>w.sign??[]),slots=slots79();
  for(const s of all)assert.ok(slots.has(s.slice(4).join('|')),s[4]);
});

test('older openings are dropped only on the walls of this layer',()=>{
  const e=WALLS.find(([k,w])=>!w.keep&&!data.rest[k.split('_')[0]]&&by.get(+k.split('_')[0]).length===1);
  const {b,i}=find(e),mid=j=>{const [x,z]=b.p[j],[a,c]=b.p[(j+1)%b.p.length];return [(x+a)/2,(z+c)/2];};
  assert.ok(owns79(b,...mid(i)));assert.ok(owns76(b,...mid(i)));
  b.p.forEach((p,j)=>{if(!wall79(b,j)&&!rest79(b))assert.ok(!owns79(b,...mid(j)),e[0]+' / '+j);});
  const moved={...b,p:b.p.map(([x,z])=>[x+3,z+3])};
  assert.ok(b.p.every((p,j)=>!wall79(moved,j)));
});

test('the walls of 3081 in its redrawn ring are painted',()=>{
  const b=by.get(3081)[0],count=all=>{const q=draw(b,all).q;return JSON.stringify([...q].map(([k,v])=>[k,v.map(t=>t.rgb)]));};
  for(const k of REDRAWN){const walls={...data.walls};delete walls[k];assert.notEqual(count({...data,walls}),count(data),k);}
});

test('the derelict mill 4078 has openings on all its storeys',()=>{
  const b=by.get(4078)[0],i=b.p.findIndex((p,j)=>wall79(b,j)===data.walls['4078_9']);
  const rows=y=>near(draw(b).boxes,b,i,0,18,...y).length;
  for(const y of [[2,5],[8,10],[15,16.5],[19.3,21]])assert.ok(rows(y)>=6,'storey '+y);
  assert.equal(near(draw(b,EMPTY).boxes,b,i,0,18,15,21).length,0);
});

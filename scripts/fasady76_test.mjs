// v76: walls read from the street views (src/data/facades76.json, src/engine/facades76.js).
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
import {wall76,bays76,fit76,owns76} from '../src/engine/facades76.js';
import data from '../src/data/facades76.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const atlas=read('rs-scan-facades');
function town(fix){
  const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
  applyFootprintShifts54(models,dem);
  addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
  useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
  useAerialGround(dem,models);useAerialBuildings(models);
  for(const use of [useRoofFixes53,useRoofFixes54,useHandModels56,useRoofFixes58,useDepot63,useGymnasium60,useHouse1635,useOutlines71,useRoofFixes67])use(models);
  const count=fix?useFloors73(models):0;
  return {models,dem,count};
}
const now=town(true);
const by=t=>new Map(t.models.filter(b=>b.partOf==null).map(b=>[b.i,b]));

const NOW=new Map(now.models.filter(b=>b.partOf==null).map(b=>[b.i,b]));
const mats=new Proxy({},{get:(c,k)=>c[k]??=new MeshStandardMaterial({name:String(k)})});
const none=new Proxy({},{get:()=>()=>{}});
const WALLS=Object.entries(data.walls),ids=[...new Set(WALLS.map(([k])=>+k.split('_')[0]))];
const edge=(b,w)=>b.p.findIndex((p,i)=>wall76(b,i)===w);

// Faces and instanced boxes of one building, with or without the walls of v76.
function draw(b,all=data){
  class Rec{
    buckets=new Map();
    bucket(k){let q=this.buckets.get(k);if(!q)this.buckets.set(k,q={pos:[],nrm:[],uv:[],col:[],idx:[]});return q;}
    addTri(k,a,c,d,u,v,w,n,rgb){const q=this.bucket(k),at=q.pos.length/3;q.pos.push(...a,...c,...d);for(let i=0;i<3;i++){q.nrm.push(...(n??[0,1,0]));q.uv.push(0,0);q.col.push(...(rgb??[1,1,1]));}q.idx.push(at,at+1,at+2);}
    addQuad(k,a,c,d,e,u,v,w,x,n,rgb){this.addTri(k,a,c,d,u,v,w,n,rgb);this.addTri(k,a,d,e,u,w,x,n,rgb);}
    addPanel(k,P,uv,ix,n,rgb){for(let i=0;i<ix.length;i+=3)this.addTri(k,P[ix[i]],P[ix[i+1]],P[ix[i+2]],0,0,0,n,rgb);}
  }
  const rec=new Rec(),boxes=[],m=new Matrix4();
  globalThis.__facades76=all;globalThis.__rec76={};
  const root=buildLoD3Buildings([b],now.dem,mats,rec,none,atlas),drawn=globalThis.__rec76;
  delete globalThis.__facades76;delete globalThis.__rec76;
  root.traverse(o=>{if(o.isInstancedMesh)for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);boxes.push([o.material.name,...m.elements.slice(12,15)]);}});
  return {rec,boxes,drawn};
}
const parts=new Map();
for(const b of now.models)parts.set(b.i,[...(parts.get(b.i)??[]),b]);
const drawn=new Map(ids.map(id=>[id,draw(NOW.get(id)).drawn]));

test('every entry is a wall of a building, read from a photograph and inside the wall',()=>{
  assert.ok(WALLS.length>700);
  for(const [k,w] of WALLS){
    const b=NOW.get(+k.split('_')[0]);
    assert.ok(b,k);assert.ok(edge(b,w)>=0,k+' has no such wall');
    assert.match(w.src,/^pohľad \d+_\d+$|^odhad$/,k);
    for(const q of [...w.win??[],...w.shop??[],...w.blind??[],...w.loggia??[]]){
      assert.ok(q[2]>q[0]&&q[3]>q[1],k);
      assert.ok(q[0]>-.7&&q[2]<w.L+.7,k+' '+q);
    }
    const S=[...w.win??[],...w.shop??[]];
    S.forEach((p,i)=>S.slice(i+1).forEach(q=>assert.ok(p[0]>=q[2]||p[2]<=q[0]||p[1]>=q[3]||p[3]<=q[1],k+' windows overlap '+p+' | '+q)));
  }
});

test('no colour would be drawn black',()=>{
  for(const [k,w] of WALLS)for(const hex of JSON.stringify(w).match(/#[0-9a-f]{6}/g)??[])
    assert.ok(Math.max(...[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)))>=112,k+' '+hex);
});

test('buildings modelled by hand are left alone',()=>{
  const hand=JSON.parse(readFileSync(new URL('../src/data/houses74.json',import.meta.url)));
  const own=new Set(Object.keys(hand.houses??hand));
  for(const id of ids)assert.ok(!own.has(String(id)),id);
  for(const id of [4224,2022,2119,4641,4642,4643,4050])assert.ok(!ids.includes(id),id);
});

test('gates, doors, balconies, loggias, fields and dormers are all drawn',()=>{
  for(const [k,w] of WALLS){
    const id=+k.split('_')[0],r=drawn.get(id)[k];
    assert.ok(r,k+' is not drawn by the general wall path');
    for(const kind of ['gate','door','balcony','loggia','field','dormer'])
      if(w[kind]?.length)assert.ok(r[kind]>0,k+' '+kind);
  }
});

test('openings stay under the head of the wall as it is now',()=>{
  for(const [k,w] of WALLS){
    const b=NOW.get(+k.split('_')[0]);
    if(b.surveyWings)continue;
    for(const h of [b.h,b.h-1.5,b.h+2.8])for(const q of bays76({...b,h},edge(b,w),[])){
      assert.ok(q.t<=h-.11,k);assert.ok(q.b>=.37&&q.r-q.l>=.25&&q.t-q.b>=.27,k);
    }
  }
  assert.equal(fit76([1,4,2,5.2],4.2,9),null);
  assert.deepEqual(fit76([1,1,2,2.4],4,9),{l:1,b:1,r:2,t:2.4});
});

test('a wall without an entry and a moved plan keep the former windows',()=>{
  const former=[{l:1,r:2,b:1,t:2}],b=NOW.get(1676);
  const free=b.p.findIndex((p,i)=>!wall76(b,i));
  assert.equal(bays76(b,free,former),former);
  const moved={...b,p:b.p.map(([x,z])=>[x+3,z+3])};
  assert.ok(b.p.every((p,i)=>!wall76(moved,i)));
  const own=b.p.findIndex((p,i)=>wall76(b,i)),[x,z]=b.p[own],[a,c]=b.p[(own+1)%b.p.length];
  assert.ok(owns76(b,(x+a)/2,(z+c)/2));
});

test('advertising areas stay clear of new openings and paint',()=>{
  for(const s of read('rs-ad-surfaces90'))for(const [k,w] of WALLS){
    const b=NOW.get(+k.split('_')[0]),i=edge(b,w),[x0,z0]=b.p[i],[x1,z1]=b.p[(i+1)%b.p.length],L=Math.hypot(x1-x0,z1-z0),tx=(x1-x0)/L,tz=(z1-z0)/L;
    const u=(s.x-x0)*tx+(s.z-z0)*tz,off=Math.abs((s.x-x0)*tz-(s.z-z0)*tx);
    if(off>1.2||Math.abs(Math.sin(s.rotY)*tx+Math.cos(s.rotY)*tz)>.3)continue;
    const a=[u-s.w/2,s.yOff-s.h/2,u+s.w/2,s.yOff+s.h/2];
    for(const q of [...w.win??[],...w.shop??[],...w.loggia??[],...w.field??[],...(w.balcony??[]).map(([l,r,y])=>[l,y,r,y+1]),...(w.gate??[]).map(([l,r,t])=>[l,0,r,t]),...(w.door??[]).map(([m,dw,h])=>[m-dw/2,0,m+dw/2,h])])
      assert.ok(q[0]>=a[2]||q[2]<=a[0]||q[1]>=a[3]||q[3]<=a[1],k+' covers '+s.id);
  }
});

test('the layer changes what is drawn: a loggia, a gate and two tones',()=>{
  const b=NOW.get(1676),a=draw(b,{walls:{}}),c=draw(b);
  assert.deepEqual(a.drawn,{});
  assert.ok(c.drawn['1676_1'].balcony&&c.drawn['1676_1'].field);
  assert.ok(c.rec.buckets.get('plasterClean').idx.length>a.rec.buckets.get('plasterClean').idx.length);
});

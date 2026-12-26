import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {fences75,fenceItems75,fenceKeep75,buildFences75} from '../src/engine/fences75.js';
import data from '../src/data/fences75.json' with {type:'json'};
import {outlines71} from '../src/engine/outlines71.js';
import {applyRoadFits,streetProfile,streetWidthAt} from '../src/engine/roadFits.js';
import {addRsPaths} from '../src/engine/rsPaths.js';
import {DemField} from '../src/engine/dem.js';

const read=f=>JSON.parse(readFileSync(new URL('../'+f,import.meta.url)));
const raw=read('public/data/rs-fences90.json');
const len=l=>Math.hypot(l[2]-l[0],l[3]-l[1]);
const samples=l=>{const n=Math.max(2,Math.ceil(len(l)/.4));return Array.from({length:n+1},(_,i)=>[l[0]+(l[2]-l[0])*i/n,l[1]+(l[3]-l[1])*i/n]);};

test('each item is complete and names the view it was read from',()=>{
  const fills=new Set('bar orn mesh frame lat plank hor sheet corr conc wall hedge tarp cut pierced'.split(' '));
  assert.ok(fenceItems75.length>700);
  for(const e of fenceItems75){
    const id=JSON.stringify(e);
    assert.ok(e.l.length===4&&e.l.every(Number.isFinite)&&len(e.l)>.35&&len(e.l)<120,id);
    assert.ok(fills.has(e.f)&&e.h>=.5&&e.h+(e.m?.[0]??0)<=2.7,id);
    for(const c of [e.c,e.b,e.m?.[1],e.s?.c,e.s?.t])if(c!=null)assert.match(data.palette[c]??'',/^#[0-9a-f]{6}$/,id);
    assert.match(e.src,/^(\d+_\d+|owner)$/,id);
    if(e.i!=null)assert.ok(raw[e.i],id);
  }
});

test('only documented segments change, the rest of rs-fences90 is untouched',()=>{
  assert.equal(raw.length,data.of);
  const out=fences75(raw),keys=Object.keys(fenceKeep75);
  assert.deepEqual(Object.keys(data.keepSrc),keys);
  assert.ok(Object.values(data.keepSrc).every(s=>s.length));
  assert.equal(out.length,raw.length-keys.length+Object.values(fenceKeep75).reduce((n,k)=>n+k.length,0));
  const kept=new Set(out);
  raw.forEach((f,i)=>assert.equal(kept.has(f),!(i in fenceKeep75),'segment '+i));
  for(const [i,k] of Object.entries(fenceKeep75))for(const [a,b] of k)assert.ok(a>=0&&b<=1&&(b-a)*len(raw[i])>.5,'rest of '+i);
  assert.equal(fences75([]).length,0);
});

test('no item stands in a building',()=>{
  const plans=read('public/data/rs-buildings-3d.json').map(b=>outlines71[b.i]?.p??b.p),cells=new Map();
  for(const p of plans){
    const xs=p.map(q=>q[0]),zs=p.map(q=>q[1]);
    for(let i=Math.floor(Math.min(...xs)/40);i<=Math.floor(Math.max(...xs)/40);i++)for(let j=Math.floor(Math.min(...zs)/40);j<=Math.floor(Math.max(...zs)/40);j++){
      const k=i+','+j;if(!cells.has(k))cells.set(k,[]);cells.get(k).push(p);
    }
  }
  const depth=(p,x,z)=>{
    let hit=false,d=Infinity;
    for(let a=0,c=p.length-1;a<p.length;c=a++){
      const [xa,za]=p[a],[xc,zc]=p[c],dx=xc-xa,dz=zc-za,t=Math.max(0,Math.min(1,((x-xa)*dx+(z-za)*dz)/(dx*dx+dz*dz||1)));
      if((za>z)!==(zc>z)&&x<dx*(z-za)/dz+xa)hit=!hit;
      d=Math.min(d,Math.hypot(x-xa-t*dx,z-za-t*dz));
    }
    return hit?d:0;
  };
  const bad=fenceItems75.filter(e=>samples(e.l).some(([x,z])=>(cells.get(Math.floor(x/40)+','+Math.floor(z/40))??[]).some(p=>depth(p,x,z)>.2)));
  assert.deepEqual(bad.map(e=>[e.src,e.l]),[]);
});

test('no item stands on the carriageway or on the pavement beside it',()=>{
  const osm=read('public/data/rimavska-sobota-osm.json'),west=read('src/data/sobotka-roads.json'),mask=read('src/data/rs-sidewalk-mask90.json');
  for(const {id,p} of west.adjustments)osm.roads[id].p=p;
  osm.roads.push(...west.roads);applyRoadFits(osm);osm.walks=west.walks;addRsPaths(osm);
  const segs=[];
  osm.roads.forEach((r,i)=>{
    const [,w,sw,,car]=streetProfile(r);if(!car||r.tunnel)return;
    const m=mask[i],side=sw?(w>=7.2?1.85:1.45):0;
    for(let k=1;k<r.p.length;k++){
      const [a,b]=[r.p[k-1],r.p[k]];
      segs.push([a[0],a[1],b[0],b[1],Math.max(streetWidthAt(r,a[0],a[1],w),streetWidthAt(r,b[0],b[1],w))/2,!m||m[1]?side:0,!m||m[0]?side:0]);
    }
  });
  const bad=[];
  for(const e of fenceItems75){
    const [ax,az,bx,bz]=e.l,near=segs.filter(s=>Math.min(s[0],s[2])-9<Math.max(ax,bx)&&Math.max(s[0],s[2])+9>Math.min(ax,bx)&&Math.min(s[1],s[3])-9<Math.max(az,bz)&&Math.max(s[1],s[3])+9>Math.min(az,bz));
    if(samples(e.l).some(([x,z])=>near.some(([x0,z0,x1,z1,hw,L,R])=>{
      const dx=x1-x0,dz=z1-z0,t=Math.max(0,Math.min(1,((x-x0)*dx+(z-z0)*dz)/(dx*dx+dz*dz||1))),ex=x-x0-t*dx,ez=z-z0-t*dz;
      return Math.hypot(ex,ez)<hw+(ez*dx-ex*dz>0?L:R)-.1;
    })))bad.push([e.src,e.l]);
  }
  assert.deepEqual(bad,[]);
});

test('no advertising surface is behind an item',()=>{
  const ads=read('public/data/rs-ad-surfaces90.json');
  for(const e of fenceItems75)for(const [x,z] of samples(e.l))for(const a of ads){
    if(a.yOff-a.h/2>e.h+(e.m?.[0]??0)+.2)continue;
    const nx=Math.sin(a.rotY),nz=Math.cos(a.rotY),dx=x-a.x,dz=z-a.z,front=dx*nx+dz*nz;
    assert.ok(!(front>0&&front<4&&Math.abs(dx*nz-dz*nx)<a.w/2),a.id+' '+e.src);
  }
});

test('the church and the houses named by the owner have their fences',()=>{
  const church=fenceItems75.filter(e=>e.src==='4050_0');
  assert.ok(church.length>=3&&church.every(e=>e.s.c==='pink'&&e.s.t==='white'));
  assert.ok(church.some(e=>e.g&&e.o),'gate with balls');
  assert.ok(church.reduce((n,e)=>n+len(e.l),0)>12);
  const own=fenceItems75.filter(e=>e.src==='owner');
  assert.ok(own.some(e=>e.i===4901&&e.m[1]==='stone'&&e.s.c==='stone'));
  assert.ok(own.some(e=>e.i===4902&&e.c==='brown'));
});

test('the fences are a handful of merged meshes on the ground',()=>{
  const dem=new DemField(read('public/data/rimavska-sobota-dem.json')),mats={};
  for(const k of ['bar','orn','mesh','lat','hor','cut','pierced','plank','sheet','corr','stone','brick'])mats['f75'+k]=new THREE.MeshBasicMaterial();
  for(const k of ['plasterClean','concreteFence','fenceHedge'])mats[k]=new THREE.MeshBasicMaterial();
  const g=buildFences75(dem,mats);
  let tris=0;
  assert.ok(g.children.length<=16);
  for(const m of g.children){
    const p=m.geometry.attributes.position;tris+=m.geometry.index.count/3;
    assert.ok(p.array.every(Number.isFinite));
    for(let i=0;i<p.count;i+=97){
      const y=p.getY(i)-dem.heightAt(p.getX(i),p.getZ(i))-(dem.channelDepth?.(p.getX(i),p.getZ(i))??0);
      assert.ok(y>-1.2&&y<3.6,`${p.getX(i)},${p.getZ(i)}: ${y}`);
    }
  }
  assert.ok(tris<160000,`${tris} triangles`);
});

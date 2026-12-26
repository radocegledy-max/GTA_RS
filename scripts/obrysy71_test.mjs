// Plans corrected in v71 against the lidar samples stored with them.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import data from '../src/data/outlines71.json' with {type:'json'};
import structures from '../src/data/aerial-structures.json' with {type:'json'};
import {useOutlines71,shellsLeft71,fencesOutside71} from '../src/engine/outlines71.js';
import {useRoofFixes67} from '../src/engine/roofFixes67.js';

const get=k=>JSON.parse(readFileSync(new URL(`../public/data/${k}.json`,import.meta.url)));
const imp=p=>import('../src/engine/'+p);
async function prepare(){
  const {DemField}=await imp('dem.js'),dem=new DemField(get('rimavska-sobota-dem')),models=get('rs-buildings-3d');
  (await imp('footprintShifts54.js')).applyFootprintShifts54(models,dem);
  (await imp('outbuildings.js')).addOutbuildings(models,get('rimavska-sobota-osm').buildings,dem);
  (await imp('surveyHeights.js')).useMeasuredHeights(models,get('rs-bu'),get('rs-scan-facades').facades,get('rs-height-estimates'));
  (await imp('aerialGround.js')).useAerialGround(dem,models);(await imp('aerialBuildings.js')).useAerialBuildings(models);
  (await imp('roofFixes53.js')).useRoofFixes53(models);(await imp('roofFixes54.js')).useRoofFixes54(models);
  (await imp('handModels56.js')).useHandModels56(models);(await imp('roofFixes58.js')).useRoofFixes58(models);
  (await imp('depot63.js')).useDepot63(models);(await imp('gymnasium60.js')).useGymnasium60(models);(await imp('house1635_60.js')).useHouse1635(models);
  return models;
}
const area=p=>p.reduce((s,[x,z],i)=>{const [a,c]=p[(i+1)%p.length];return s+(x*c-a*z)/2},0);
const inside=(p,x,z)=>{let hit=false;for(let a=0,c=p.length-1;a<p.length;c=a++){const [xa,za]=p[a],[xc,zc]=p[c];if((za>z)!==(zc>z)&&x<(xc-xa)*(z-za)/(zc-za)+xa)hit=!hit}return hit};
const bare=p=>p.filter((q,i)=>{const r=p.at(i-1);return Math.hypot(q[0]-r[0],q[1]-r[1])>.005});
const plans=Object.entries(data.plans);
const models=await prepare(),old=new Map(models.filter(b=>b.partOf==null).map(b=>[b.i,{p:b.p.map(q=>[...q]),h:b.h,yg:b.yg,sw:structuredClone(b.sectionWindows)}]));
const fences=get('rs-fences90');
const untouched=[shellsLeft71(structures.shells),fencesOutside71(fences)];
const n=useOutlines71(models);useRoofFixes67(models);
const by=new Map(models.filter(b=>b.partOf==null).map(b=>[b.i,b]));

test('every plan finds its building and is applied once',()=>{
  assert.ok(plans.length>200);
  assert.equal(n,plans.length);
  assert.equal(useOutlines71(models),0);
  assert.equal(untouched[0],structures.shells);assert.equal(untouched[1],fences);
});

test('plans are simple, keep their direction and the walls that stay',()=>{
  for(const [i,e] of plans){
    const o=old.get(+i).p,b=by.get(+i),p=e.p,q=bare(p);
    assert.deepEqual(b.p,p,i);assert.equal(e.f.length,p.length,i);
    assert.ok(q.length>=4&&Math.abs(area(p))>10,i);
    assert.equal(Math.sign(area(p)),Math.sign(area(o)),i);
    assert.ok(e.lidar[1]<=.56*e.lidar[0],`${i} lidar ${e.lidar}`);
    for(let a=0;a<q.length;a++)for(let c=a+2;c<q.length;c++){
      if(a===0&&c===q.length-1)continue;
      const [A,B,C,D]=[q[a],q[a+1],q[c],q[(c+1)%q.length]],s=(u,v,w)=>(v[0]-u[0])*(w[1]-u[1])-(v[1]-u[1])*(w[0]-u[0]);
      assert.ok(!(s(A,B,C)*s(A,B,D)<-1e-6&&s(C,D,A)*s(C,D,B)<-1e-6),`${i} crosses itself`);
    }
    for(const j of e.keep){
      const u=[o[j],o[(j+1)%o.length]],v=[p[j],p[(j+1)%p.length]].map(([x,z])=>e.d?[x-e.d[0],z-e.d[1]]:[x,z]);
      const d=[u[1][0]-u[0][0],u[1][1]-u[0][1]],w=[v[1][0]-v[0][0],v[1][1]-v[0][1]];
      assert.ok((d[0]*w[0]+d[1]*w[1])/Math.hypot(...d)/Math.hypot(...w)>.98,`${i}_${j}`);
    }
  }
});

test('measured openings stay on the same wall',()=>{
  let count=0;
  for(const [i,e] of plans){
    const a=old.get(+i),b=by.get(+i);
    for(const [j,w] of Object.entries(a.sw??{})){
      count++;
      assert.deepEqual(b.sectionWindows?.[j],w,`${i}_${j}`);
      const o=a.p,shift=e.d??[0,0],c=(+j+1)%o.length;
      assert.ok(Math.hypot(e.p[j][0]-o[j][0]-shift[0],e.p[j][1]-o[j][1]-shift[1])<.61,`${i}_${j} start`);
      assert.ok(Math.hypot(e.p[(+j+1)%e.p.length][0]-o[c][0]-shift[0],e.p[(+j+1)%e.p.length][1]-o[c][1]-shift[1])<.61,`${i}_${j} end`);
      assert.ok(Math.abs(b.h-a.h)<.005,`${i} wall head`);
    }
  }
  assert.ok(count>0);
});

test('the roof covers the plan and passes through the stored samples of the scan',()=>{
  const all=[];
  for(const [i,e] of plans){
    const b=by.get(+i),m=e.r,at=k=>m.v.slice(3*k,3*k+3);let cover=0;
    assert.ok(b.yg===old.get(+i).yg&&b.h>=1.55&&b.h<14,i);
    const T=[];
    for(let k=0;k<m.t.length;k+=3){const t=[at(m.t[k]),at(m.t[k+1]),at(m.t[k+2])];assert.ok(t.flat().every(Number.isFinite),i);T.push(t);cover+=Math.abs(area(t.map(v=>[v[0],v[1]])))}
    assert.ok(Math.abs(cover/Math.abs(area(e.p))-1)<.012,`${i} cover ${cover/area(e.p)}`);
    for(const [x,z,y] of m.lidar.s){
      let top=-1;
      for(const [A,B,C] of T){
        const d=(B[0]-A[0])*(C[1]-A[1])-(C[0]-A[0])*(B[1]-A[1]);if(Math.abs(d)<1e-7)continue;
        const u=((x-A[0])*(C[1]-A[1])-(C[0]-A[0])*(z-A[1]))/d,v=((B[0]-A[0])*(z-A[1])-(x-A[0])*(B[1]-A[1]))/d;
        if(u>-1e-4&&v>-1e-4&&u+v<1.0001)top=Math.max(top,A[2]+u*(B[2]-A[2])+v*(C[2]-A[2]));
      }
      all.push(Math.abs(top-y));
    }
  }
  all.sort((a,b)=>a-b);
  assert.ok(all[all.length>>1]<.12,`median ${all[all.length>>1]}`);assert.ok(all[Math.floor(all.length*.9)]<.6,`p90 ${all[Math.floor(all.length*.9)]}`);
});

test('new ground is free: neighbours, other new plans and advertising surfaces',()=>{
  const ads=get('rs-ad-surfaces90');
  for(const [i,e] of plans){
    const o=old.get(+i).p,xs=e.p.map(q=>q[0]),zs=e.p.map(q=>q[1]),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
    for(const a of ads)assert.ok(!inside(e.p,a.x,a.z)||inside(o,a.x,a.z),`${i} covers ${a.id}`);
    const near=models.filter(b=>b.i!==+i&&b.partOf!==+i&&b.p?.some(([x,z])=>x>x0-9&&x<x1+9&&z>z0-9&&z<z1+9));
    let hit=0;
    for(let x=x0+.125;x<x1;x+=.25)for(let z=z0+.125;z<z1;z+=.25)
      if(inside(e.p,x,z)&&!inside(o,x,z)&&near.some(b=>inside(b.p,x,z)))hit+=.0625;
    assert.ok(hit<1.6,`${i} over a neighbour: ${hit} m2`);
  }
});

test('plain bodies and fences give way to the new walls',()=>{
  const left=shellsLeft71(structures.shells);
  assert.ok(left.length<structures.shells.length);
  for(const s of left)for(const k of s.v??[])assert.ok(k.every(Number.isFinite));
  const cut=Object.values(data.shells).flatMap(e=>e.b);
  for(const s of cut){
    const c=s.t?.map(t=>area(t.map(k=>s.v[k].slice(0,2)))).reduce((a,b)=>a+Math.abs(b),0);
    if(c)assert.ok(Math.abs(c-Math.abs(area(s.p)))<.3);
  }
  const f=fencesOutside71(fences);
  for(const [x,z,a,c] of f)for(const [i,e] of plans){
    if(Math.hypot(e.p[0][0]-x,e.p[0][1]-z)>60)continue;
    assert.ok(!inside(e.p,(x+a)/2,(z+c)/2),`fence in ${i}`);
  }
});

test('Dukelských hrdinov 36: hip roof with a gabled dormer to the street and one to the yard',()=>{
  const b=by.get(2869),e=data.plans[2869],p=bare(e.p);
  assert.ok(Math.abs(Math.abs(area(p))-156.6)<1);
  for(const q of [[255.1,820.21],[266.4,810.4],[259.9,802.8]])assert.ok(p.some(r=>Math.hypot(r[0]-q[0],r[1]-q[1])<.05));
  assert.ok(Math.abs(b.h-4.54)<.01);
  const v=[];for(let k=0;k<e.r.v.length;k+=3)v.push(e.r.v.slice(k,k+3));
  assert.ok(Math.abs(Math.max(...v.map(q=>q[2]))-8.78)<.05);
  // the gables stand on the walls 6.7 m above the ground, the eave is at 4.5 m
  const gable=(x,z)=>v.some(q=>Math.hypot(q[0]-x,q[1]-z)<1&&q[2]>6.5&&q[2]<7);
  assert.ok(v.filter(q=>q[2]>6.5&&q[2]<7).length>=2);
  assert.ok(gable(263.1,806.5)&&gable(261.4,814.8));
  assert.ok(e.r.lidar.fit<=12);
});

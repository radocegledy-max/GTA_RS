// v54: plans translated onto the building seen by the airborne scan and the
// 2024 orthophoto. Guards that a shift moves the whole plan and nothing else,
// and that no shifted building carries anything tied to its old position.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {applyFootprintShifts54,footprintShifts54} from '../src/engine/footprintShifts54.js';
import shifts from '../src/data/footprint-shifts54.json' with {type:'json'};
import infill from '../src/data/wall-infill.json' with {type:'json'};
import aerial from '../src/data/aerial-buildings.json' with {type:'json'};
import roofs53 from '../src/data/roof-fixes53.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL(`../public/data/${n}.json`,import.meta.url)));
const raw=read('rs-buildings-3d'),models=structuredClone(raw),dem=new DemField(read('rimavska-sobota-dem'));
const ads=read('rs-ad-surfaces90'),photo=read('rs-photo-walls'),fences=read('rs-fences90');
const applied=applyFootprintShifts54(models,dem);
const before=new Map(raw.map(b=>[b.i,b])),after=new Map(models.map(b=>[b.i,b]));
const ids=Object.keys(footprintShifts54).map(Number);
const inside=(p,[x,z])=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const [a,b]=p[i],[d,e]=p[j];if((b>z)!==(e>z)&&x<(d-a)*(z-b)/(e-b)+a)c=!c;}return c;};
const cross=(a,b,c,d)=>{const o=(p,q,r)=>Math.sign((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]));return o(a,b,c)!==o(a,b,d)&&o(c,d,a)!==o(c,d,b);};
const edges=p=>p.map((a,i)=>[a,p[(i+1)%p.length]]);
const centre=p=>[p.reduce((s,q)=>s+q[0],0)/p.length,p.reduce((s,q)=>s+q[1],0)/p.length];

test('every shift is a measured translation of one existing building',()=>{
  assert.equal(applied,ids.length);
  assert.ok(ids.length>=10);
  for(const id of ids){
    const s=footprintShifts54[id],d=Math.hypot(...s.d);
    assert.ok(before.has(id),`${id} exists`);
    assert.ok(d>=1.5&&d<=4.5,`${id} shift ${d}`);
    // Both sources: more of the plan on the scanned roof, better match of the photographed roof edges.
    assert.ok(s.lidar[1]>=s.lidar[0]+0.1&&s.lidar[1]>=0.85,`${id} scan`);
    assert.ok(s.ortho[1]>=1.1*s.ortho[0]&&s.ortho[1]>=0.75,`${id} photo`);
  }
});

test('shape, corner order and stored roof rings are kept',()=>{
  for(const id of ids){
    const a=before.get(id),b=after.get(id),[dx,dz]=footprintShifts54[id].d;
    assert.equal(a.p.length,b.p.length);
    a.p.forEach(([x,z],i)=>{assert.ok(Math.abs(b.p[i][0]-x-dx)<0.011&&Math.abs(b.p[i][1]-z-dz)<0.011,`${id} corner ${i}`);});
    assert.deepEqual(b.f,a.f);
    assert.equal(b.h,a.h);
    if(a.rf?.e)a.rf.e.forEach(([x,z],i)=>assert.ok(Math.abs(b.rf.e[i][0]-x-dx)<0.011&&Math.abs(b.rf.e[i][1]-z-dz)<0.011));
    assert.ok(Math.abs(b.yg-a.yg)<1.5&&b.y0<=b.yg);
  }
  // Nothing else moves and a second pass changes nothing.
  for(const b of raw)if(!footprintShifts54[b.i])assert.deepEqual(after.get(b.i),b);
  assert.equal(applyFootprintShifts54(models,dem),0);
});

test('a shifted plan meets no other plan and no fence',()=>{
  for(const id of ids){
    const p=after.get(id).p,[cx,cz]=centre(p);
    for(const o of models){
      if(o.i===id||!o.p?.length||Math.hypot(o.p[0][0]-cx,o.p[0][1]-cz)>120)continue;
      assert.ok(!o.p.some(q=>inside(p,q))&&!p.some(q=>inside(o.p,q)),`${id} overlaps ${o.i}`);
      for(const [a,b] of edges(p))for(const [c,d] of edges(o.p))assert.ok(!cross(a,b,c,d),`${id} crosses ${o.i}`);
    }
    for(const [x0,z0,x1,z1] of fences){
      if(Math.hypot(x0-cx,z0-cz)>80)continue;
      assert.ok(!inside(p,[x0,z0])&&!inside(p,[x1,z1]),`${id} fence end`);
      for(const [a,b] of edges(p))assert.ok(!cross(a,b,[x0,z0],[x1,z1]),`${id} fence`);
    }
  }
});

test('no advertising surface, photographed wall, infill or split roof hangs on a shifted plan',()=>{
  for(const id of ids){
    const [cx,cz]=centre(before.get(id).p);
    for(const a of ads)assert.ok(Math.hypot(a.x-cx,a.z-cz)>40,`${id} near ${a.id}`);
    assert.ok(!photo.looks[id],`${id} photo look`);
    assert.ok(!Object.keys(photo.walls).some(k=>k.startsWith(id+'_')),`${id} photo wall`);
    assert.ok(!infill[id],`${id} infill`);
    assert.ok(!aerial.gone.includes(id)&&!aerial.roofs[id]?.q,`${id} aerial parts`);
    // A fitted ridge is absolute; only level decks are allowed here.
    for(const q of roofs53.roofs[id]?.q??[])assert.equal(q.t,'f',`${id} fitted ridge`);
  }
  assert.equal(ads.length,100);
});

test('the shift runs on the raw plans before anything is derived',()=>{
  const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  const at=main.indexOf('applyFootprintShifts54(buildings3d, dem)');
  assert.ok(at>0&&at<main.indexOf('addOutbuildings(buildings3d')&&at<main.indexOf('useAerialGround(dem,buildings3d)'));
});

test('review list keeps the unapplied candidates apart',()=>{
  for(const id of Object.keys(shifts.review))assert.ok(!footprintShifts54[id]);
});

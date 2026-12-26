// v81: roofs with another form than the street views of 2026 show (src/data/roofs81a.json, src/engine/roofs81a.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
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
import {useRoofs77} from '../src/engine/roofs77.js';
import {useRoofs81a,roofs81a} from '../src/engine/roofs81a.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const atlas=read('rs-scan-facades'),ids=Object.keys(roofs81a);
function town(fix){
  const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
  applyFootprintShifts54(models,dem);
  addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
  useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
  useAerialGround(dem,models);useAerialBuildings(models);
  for(const use of [useRoofFixes53,useRoofFixes54,useHandModels56,useRoofFixes58,useDepot63,useGymnasium60,useHouse1635,useOutlines71,useRoofFixes67,useFloors73,useRoofs77])use(models);
  return {models,dem,count:fix?useRoofs81a(models):0};
}
const now=town(true),old=town(false);
const by=t=>new Map(t.models.filter(b=>b.partOf==null).map(b=>[b.i,b]));
const NOW=by(now),OLD=by(old);
const area=p=>Math.abs(p.reduce((s,[x,z],i)=>{const [a,c]=p[(i+1)%p.length];return s+x*c-a*z;},0))/2;
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);
const flat=f=>f.q.length===1&&f.q[0].t==='f';

test('every entry belongs to a drawn building and names its evidence',()=>{
  assert.equal(now.count,ids.length);
  for(const id of ids){
    const f=roofs81a[id];
    assert.ok(f.q.length&&f.src.length>20&&f.form,id);
    assert.ok(f.est||f.was?.length===3&&f.now?.length===3&&f.n>=20,id+' numbers');
  }
});

test('the measured roofs lie on the scan like the former ones or better',()=>{
  for(const id of ids){
    const f=roofs81a[id];
    if(!f.est)assert.ok(f.now[2]<=f.was[2]+1,id+' '+f.was+' > '+f.now);
  }
});

test('the step is wired after round 77 and before the garages',()=>{
  const s=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  const a=s.indexOf('useRoofs77(buildings3d)'),b=s.indexOf('useRoofs81a(buildings3d)'),c=s.indexOf('useGarages78(buildings3d');
  assert.ok(a>0&&b>a&&c>b);
});

test('the roof covers the plan and no part of it is under the wall of a plain house',()=>{
  for(const id of ids){
    const b=NOW.get(+id),f=roofs81a[id];
    assert.equal(b.h,f.h,id);
    if(flat(f)){assert.equal(b.rf.m,'flat',id);assert.ok(!b.roofMesh53&&!b.attic73?.length,id);continue;}
    const m=b.roofMesh53,low=Math.min(...m.v.map(v=>v[2]));
    assert.ok(m.v.flat().every(Number.isFinite),id);
    const s=m.t.reduce((s,t,k)=>m.steep[k]?s:s+Math.abs(cross(...t.map(j=>m.v[j])))/2,0);
    assert.ok(Math.abs(s-area(b.p))<Math.max(.05,area(b.p)*.004),id+' '+s+' '+area(b.p));
    assert.ok(low>1.5,id+' eave '+low);
    assert.ok(b.body73||low>=b.h-.03,id);
  }
});

test('gable windows lie under the new roof',()=>{
  for(const id of ids){
    const b=NOW.get(+id);
    for(const [e,l,,r,top] of b.attic73??[]){
      const [x,z]=b.p[e],[u,w]=b.p[(e+1)%b.p.length],n=Math.hypot(u-x,w-z);
      for(const d of [l,r]){
        const X=x+(u-x)*d/n,Z=z+(w-z)*d/n;let y=-Infinity;
        b.roofMesh53.t.forEach((t,k)=>{
          if(b.roofMesh53.steep[k])return;
          const [a,c,g]=t.map(j=>b.roofMesh53.v[j]),D=cross(a,c,g);if(Math.abs(D)<1e-9)return;
          const s=cross(a,[X,Z],g)/D,q=cross(a,c,[X,Z])/D;
          if(s>-.02&&q>-.02&&s+q<1.02)y=Math.max(y,a[2]+s*(c[2]-a[2])+q*(g[2]-a[2]));
        });
        assert.ok(!Number.isFinite(y)||top<=y+.05,id+' window '+top+' roof '+y);
      }
    }
  }
});

test('plans, paint, doors and all other buildings are untouched',()=>{
  const same=['p','f','sectionWindows','homeDoors','surveyGates','photoGates','gateCounts','garageEntry','houseEntry','sectionPaint','r','photoRoof','noEaves73','c'];
  for(const [i,b] of NOW){
    const a=OLD.get(i);
    if(roofs81a[i])for(const k of same)assert.deepEqual(b[k],a[k],i+' '+k);
    else assert.deepEqual(b,a,'building without an entry '+i);
  }
});

test('the changed buildings are drawn',()=>{
  const mats=new Proxy({},{get:(c,k)=>c[k]??=new MeshStandardMaterial({name:String(k)})}),none=new Proxy({},{get:()=>()=>{}});
  let n=0;
  const add=(k,...q)=>{n++;for(const v of q)assert.ok(v.every(Number.isFinite),k);};
  const builder=new Proxy({},{get:(_,m)=>m==='addTri'?(k,a,b,c)=>add(k,a,b,c):m==='addQuad'?(k,a,b,c,d)=>add(k,a,b,c,d):()=>{}});
  buildLoD3Buildings(ids.map(id=>NOW.get(+id)),now.dem,mats,builder,none,atlas);
  assert.ok(n>ids.length*50);
});

test('no advertising surface hangs on a changed wall',()=>{
  const none=new Set(JSON.parse(readFileSync(new URL('../src/data/overhang80.json',import.meta.url))).none.map(String));
  for(const id of ids){
    assert.ok(!none.has(id),id);
    const b=NOW.get(+id),a=OLD.get(+id);
    for(const s of read('rs-ad-surfaces90')){
      const d=Math.min(...b.p.map(([x,z],i)=>{
        const [u,w]=b.p[(i+1)%b.p.length],dx=u-x,dz=w-z,t=Math.max(0,Math.min(1,((s.x-x)*dx+(s.z-z)*dz)/(dx*dx+dz*dz||1)));
        return Math.hypot(s.x-x-t*dx,s.z-z-t*dz);
      }));
      assert.ok(d>1.5||b.h===a.h&&(s.yOff??0)+(s.h??0)/2<=b.h+.3,id+' '+s.id+' '+d.toFixed(1));
    }
  }
});

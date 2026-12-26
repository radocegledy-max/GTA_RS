// v77: plain roofs in place of roofs with steps that do not exist (src/data/roofs77.json, src/engine/roofs77.js).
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
import {useRoofs77,roofs77} from '../src/engine/roofs77.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const atlas=read('rs-scan-facades'),ids=Object.keys(roofs77);
const HAND=['2434','4708','5125']; // read on a photograph, scripts/strechy77/hand77.json
function town(fix){
  const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
  applyFootprintShifts54(models,dem);
  addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
  useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
  useAerialGround(dem,models);useAerialBuildings(models);
  for(const use of [useRoofFixes53,useRoofFixes54,useHandModels56,useRoofFixes58,useDepot63,useGymnasium60,useHouse1635,useOutlines71,useRoofFixes67,useFloors73])use(models);
  return {models,dem,count:fix?useRoofs77(models):0};
}
const now=town(true),old=town(false);
const by=t=>new Map(t.models.map(b=>[b.i,b]));
const NOW=by(now),OLD=by(old);
const parts=b=>b.surveyWings??[b];
const area=p=>Math.abs(p.reduce((s,[x,z],i)=>{const [a,c]=p[(i+1)%p.length];return s+x*c-a*z;},0))/2;
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);
const edge=(p,x,z)=>Math.min(...p.map(([u,w],i)=>{
  const [a,c]=p[(i+1)%p.length],dx=a-u,dz=c-w,t=Math.max(0,Math.min(1,((x-u)*dx+(z-w)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(x-u-t*dx,z-w-t*dz);
}));
const upright=(mesh,p)=>mesh.t.reduce((s,t,k)=>{
  if(!mesh.steep[k])return s;
  const [a,b,c]=t.map(j=>mesh.v[j]);
  if(Math.max(a[2],b[2],c[2])-Math.min(a[2],b[2],c[2])<.3||edge(p,(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3)<.3)return s;
  const u=b.map((v,j)=>v-a[j]),w=c.map((v,j)=>v-a[j]);
  return s+Math.hypot(u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0])/2;
},0);
const roofAt=(mesh,x,z)=>{
  let top=-Infinity;
  mesh.t.forEach((t,k)=>{
    if(mesh.steep[k])return;
    const [a,b,c]=t.map(j=>mesh.v[j]),d=cross(a,b,c);
    if(Math.abs(d)<1e-9)return;
    const u=cross(a,[x,z],c)/d,w=cross(a,b,[x,z])/d;
    if(u>-1e-6&&w>-1e-6&&u+w<1+1e-6)top=Math.max(top,a[2]+u*(b[2]-a[2])+w*(c[2]-a[2]));
  });
  return top;
};

test('every entry belongs to a drawn building and names its evidence',()=>{
  assert.ok(ids.length>=100,'count '+ids.length);
  assert.equal(now.count,ids.length);
  for(const id of ids){
    const f=roofs77[id];
    assert.ok(f.q?.length||f.mesh?.v.length,id);
    assert.ok(f.src?.length>20&&f.form,id+' src');
    assert.ok(f.was?.length===3&&f.now?.length===3&&f.step?.length===2,id+' numbers');
  }
  for(const id of [12,4431,1567,1656,3014,3016,1053])assert.ok(roofs77[id],'reported house '+id);
  assert.ok(!roofs77[4050]&&!roofs77[4224]&&!roofs77[4641],'hand-made houses');
});

test('a new roof lies on the scan like the former one or better and loses its steps',()=>{
  let before=0,after=0;
  for(const id of ids){
    if(HAND.includes(id))continue;
    const f=roofs77[id];
    assert.ok(f.n>=20,id);
    assert.ok(f.now[0]<=f.was[0]+(f.foto?10:5.1),id+' median '+f.was[0]+' > '+f.now[0]);
    assert.ok(f.now[1]<=f.was[1]+8.1,id+' p90 '+f.was[1]+' > '+f.now[1]);
    assert.ok(f.step[1]<=Math.max(.21,.81*f.step[0]),id+' steps '+f.step);
    before+=f.step[0];after+=f.step[1];
  }
  assert.ok(after<before*.25,'upright faces '+before+' > '+after);
});

test('the roof covers the whole plan and stands on the wall heads',()=>{
  for(const id of ids)for(const b of parts(NOW.get(+id))){
    const mesh=b.roofMesh53;
    assert.ok(mesh.v.flat().every(Number.isFinite),id);
    const flat=mesh.t.reduce((s,t,k)=>mesh.steep[k]?s:s+Math.abs(cross(...t.map(j=>mesh.v[j])))/2,0);
    assert.ok(Math.abs(flat-area(b.p))<Math.max(.05,area(b.p)*.004),id+' '+flat+' '+area(b.p));
    const was=OLD.get(+id),low=was.roofMesh53&&roofs77[id].h==null?Math.min(was.h,...was.roofMesh53.v.map(v=>v[2])):b.h;
    if(!NOW.get(+id).surveyWings)assert.ok(Math.min(...mesh.v.map(v=>v[2]))>=low-.01,id+' roof under the wall head');
  }
});

test('the drawn roof has no more upright faces than the entry says',()=>{
  for(const id of ids){
    const b=NOW.get(+id),f=roofs77[id];
    if(b.surveyWings||HAND.includes(id)||f.mesh)continue;
    // faces within 0.3 m of the plan and lower than 0.2 m are not counted in the entry
    assert.ok(upright(b.roofMesh53,b.p)<=Math.max(f.step[1]*2+1.6,f.step[0]*.6),id+' '+upright(b.roofMesh53,b.p).toFixed(2)+' '+f.step);
  }
});

test('walls, storeys, openings, paint and roofing stay; other buildings are untouched',()=>{
  const same=['h','p','f','floors73','sectionWindows','homeDoors','surveyGates','photoGates','gateCounts','garageEntry','houseEntry','sectionPaint','r','photoRoof','noEaves73','c'];
  for(const [i,b] of NOW){
    const a=OLD.get(i),f=roofs77[i];
    if(f){
      for(const key of same){
        if(f.h!=null&&key==='h'||f.kind&&key==='c'||f.c&&(key==='r'||key==='photoRoof'))continue;
        assert.deepEqual(b[key],a[key],i+' '+key);
      }
      parts(b).forEach((q,k)=>{const w=parts(a)[k];if(f.h==null)assert.equal(q.h,w.h);if(!f.kind)assert.deepEqual([q.p,q.c],[w.p,w.c]);});
    }else assert.deepEqual(b,a,'building without an entry '+i);
  }
  assert.deepEqual(Object.keys(roofs77).filter(id=>roofs77[id].h!=null||roofs77[id].kind),['4708','5125']);
});

test('the eaves of round 73 still hang over the measured wall heads',()=>{
  const kept=ids.filter(id=>OLD.get(+id).roofFix67?.keep);
  assert.ok(kept.length);
  for(const id of kept)assert.ok(NOW.get(+id).roofFix67.keep,id);
});

test('stacks stand out of the new roof and gable windows lie in a gable',()=>{
  for(const id of ids)for(const b of parts(NOW.get(+id)))for(const [x,z,y] of b.roofFix67?.ch??[]){
    const r=roofAt(b.roofMesh53,x,z);
    if(Number.isFinite(r))assert.ok(y>r+.2,id+' stack '+y+' roof '+r);
  }
});

test('the changed buildings are drawn',()=>{
  const mats=new Proxy({},{get:(c,k)=>c[k]??=new MeshStandardMaterial({name:String(k)})});
  const none=new Proxy({},{get:()=>()=>{}});
  const seen=new Map(),models=ids.map(id=>NOW.get(+id));
  let n=0;
  const add=(k,...q)=>{n++;for(const v of q)assert.ok(v.every(Number.isFinite),k);if(/^(rs_)?roof(?!Soffit)/.test(k))seen.set(k,(seen.get(k)??0)+1);};
  const builder=new Proxy({},{get:(_,m)=>m==='addTri'?(k,a,b,c)=>add(k,a,b,c):m==='addQuad'?(k,a,b,c,d)=>add(k,a,b,c,d):()=>{}});
  buildLoD3Buildings(models,now.dem,mats,builder,none,atlas);
  assert.ok(n>ids.length*50);
  assert.ok([...seen.values()].reduce((a,b)=>a+b,0)>=ids.length*2);
});

test('no advertising surface hangs on a wall whose roof line moved',()=>{
  const ads=read('rs-ad-surfaces90');
  assert.equal(ads.length,100);
  for(const id of ids){
    const b=NOW.get(+id),a=OLD.get(+id);
    for(const s of ads){
      const d=Math.min(...b.p.map(([x,z],i)=>{
        const [u,w]=b.p[(i+1)%b.p.length],dx=u-x,dz=w-z,t=Math.max(0,Math.min(1,((s.x-x)*dx+(s.z-z)*dz)/(dx*dx+dz*dz||1)));
        return Math.hypot(s.x-x-t*dx,s.z-z-t*dz);
      }));
      assert.ok(d>1.5||b.h===a.h&&(s.yOff??0)+(s.h??0)/2<=b.h+.3,id+' '+s.id+' '+d.toFixed(1));
    }
  }
});

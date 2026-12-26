// v81: roofs of another kind than on the street views of 2026 (src/data/roofs81b.json, src/engine/roofs81b.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Matrix4,MeshStandardMaterial} from 'three';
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
import {useRoofs81b,roofs81b} from '../src/engine/roofs81b.js';
import {useHalls79} from '../src/engine/halls79.js';
import {useFinish80} from '../src/engine/overhang80.js';
import {useGarages78} from '../src/engine/garages78.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const atlas=read('rs-scan-facades'),ids=Object.keys(roofs81b);
function town(fix){
  const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
  applyFootprintShifts54(models,dem);
  addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
  useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
  useAerialGround(dem,models);useAerialBuildings(models);
  for(const use of [useRoofFixes53,useRoofFixes54,useHandModels56,useRoofFixes58,useDepot63,useGymnasium60,useHouse1635,useOutlines71,useRoofFixes67,useFloors73,useRoofs77])use(models);
  const count=fix?useRoofs81b(models):0;
  for(const use of [useHalls79,useFinish80,useGarages78])use(models);
  return {models,dem,count};
}
const now=town(true),old=town(false);
const by=t=>new Map(t.models.map(b=>[b.i,b]));
const NOW=by(now),OLD=by(old);
const parts=b=>b.surveyWings??[b];
const area=p=>Math.abs(p.reduce((s,[x,z],i)=>{const [a,c]=p[(i+1)%p.length];return s+x*c-a*z;},0))/2;
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);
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
  assert.ok(ids.length>=30,'count '+ids.length);
  assert.equal(now.count,ids.length);
  for(const id of ids){
    const f=roofs81b[id];
    assert.ok(f.q?.length||f.b?.length>1||f.flat&&f.h>2,id);
    assert.ok(f.src?.length>20&&f.form,id+' src');
    assert.ok(/pohľad|bez fotky/.test(f.src)&&/sken/.test(f.src),id+' evidence');
    assert.ok(f.n>=20&&[...f.was,...f.now].every(Number.isFinite),id+' numbers');
  }
});

test('the step stands between useRoofs77 and the garages, which stay last',()=>{
  const main=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  const steps=[...main.matchAll(/^  (use\w+)\((?:dem,)?buildings3d\);/gm)].map(m=>m[1]);
  assert.equal(steps[steps.indexOf('useRoofs77')+1],'useRoofs81b');
  assert.equal(steps.at(-1),'useGarages78');
});

test('a new roof lies on the scan as well as the former one, or the entry says what the photograph gave',()=>{
  const mean=k=>ids.reduce((s,id)=>s+roofs81b[id][k][2],0)/ids.length;
  for(const id of ids){
    const f=roofs81b[id];
    if(!f.est&&!f.b)assert.ok(f.now[2]<=f.was[2]+1.5,id+' '+f.was+' > '+f.now);
    assert.ok(f.now[0]<=f.was[0]+5.1&&f.now[0]<30,id+' median');
  }
  assert.ok(mean('now')<mean('was')*.55,mean('was')+' > '+mean('now'));
});

test('the roof covers the whole plan and no part of it lies under the wall head',()=>{
  for(const id of ids)for(const b of parts(NOW.get(+id))){
    const mesh=b.roofMesh53;
    if(!mesh){assert.equal(b.rf.m,'flat',id);continue;}
    assert.ok(mesh.v.flat().every(Number.isFinite),id);
    const flat=mesh.t.reduce((s,t,k)=>mesh.steep[k]?s:s+Math.abs(cross(...t.map(j=>mesh.v[j])))/2,0);
    assert.ok(Math.abs(flat-area(b.p))<Math.max(.05,area(b.p)*.004),id+' '+flat+' '+area(b.p));
    if(roofs81b[id].h!=null||roofs81b[id].b)assert.ok(Math.min(...mesh.v.map(v=>v[2]))>=b.h-.01,id+' under the wall head');
  }
  for(const id of ids){
    const b=NOW.get(+id);
    if(roofs81b[id].b)assert.ok(Math.abs(parts(b).reduce((s,q)=>s+area(q.p),0)-area(b.p))<area(b.p)*.005,id+' bodies cover the plan');
  }
});

test('other buildings are untouched; plans and paint stay',()=>{
  for(const [i,b] of NOW){
    const a=OLD.get(i);
    if(!roofs81b[i]){assert.deepEqual(b,a,'building without an entry '+i);continue;}
    for(const key of ['p','f','c','x','yg','partOf'])assert.deepEqual(b[key],a[key],i+' '+key);
  }
});

test('no window hangs above its wall or cuts the roof',()=>{
  const mats=new Proxy({},{get:(c,k)=>c[k]??=new MeshStandardMaterial({name:String(k)})}),none=new Proxy({},{get:()=>()=>{}});
  let glass=0,roof=0;
  for(const id of ids){
    const b=NOW.get(+id),base=b.yg+.14,pane=[];
    const add=(k,...q)=>{
      for(const v of q)assert.ok(v.every(Number.isFinite),id+' '+k);
      if(/^(rs_)?roof(?!Soffit)/.test(k))roof++;
      if(/^(winGlass|sash|atticGlass)/.test(k))pane.push(q);
    };
    const builder=new Proxy({},{get:(_,m)=>m==='addTri'?(k,a,c,d)=>add(k,a,c,d):m==='addQuad'?(k,a,c,d,e)=>add(k,a,c,d,e):()=>{}});
    const root=buildLoD3Buildings([b],now.dem,mats,builder,none,atlas),m=new Matrix4();
    root?.traverse?.(o=>{
      if(!o.isInstancedMesh||!/^winGlass/.test(o.material?.name??''))return;
      for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);pane.push([m.elements.slice(12,15)]);}
    });
    for(const q of pane)for(const [x,y,z] of q){
      let best=null;
      for(const w of parts(b))w.p.forEach(([u,v],i)=>{
        const [a,c]=w.p[(i+1)%w.p.length],dx=a-u,dz=c-v,L=Math.hypot(dx,dz)||1,t=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/L/L));
        const d=Math.hypot(x-u-t*dx,z-v-t*dz);
        if(!best||d<best.d)best={d,w,x:u+t*dx,z:v+t*dz,n:[-dz/L,dx/L]};
      });
      if(best.d>.4)continue;
      glass++;
      const mesh=best.w.roofMesh53,s=[.02,-.02].map(k=>mesh?roofAt(mesh,best.x+k*best.n[0],best.z+k*best.n[1]):best.w.h);
      assert.ok(y-base<=Math.max(best.w.h,...s)+.02,id+' window at '+(y-base).toFixed(2)+' above '+Math.max(best.w.h,...s).toFixed(2));
    }
  }
  assert.ok(glass>300&&roof>ids.length*2,glass+' '+roof);
});

test('advertising surfaces keep the wall they hang on',()=>{
  const ads=read('rs-ad-surfaces90'),kept=JSON.parse(readFileSync(new URL('../src/data/overhang80.json',import.meta.url))).none;
  assert.equal(ads.length,100);
  for(const id of ids){
    const b=NOW.get(+id),a=OLD.get(+id);
    if(kept.includes(+id))assert.deepEqual([b.h,b.p,!!b.surveyWings],[a.h,a.p,!!a.surveyWings],id+' wall under an advertisement');
    for(const s of ads){
      const d=Math.min(...b.p.map(([x,z],i)=>{
        const [u,w]=b.p[(i+1)%b.p.length],dx=u-x,dz=w-z,t=Math.max(0,Math.min(1,((s.x-x)*dx+(s.z-z)*dz)/(dx*dx+dz*dz||1)));
        return Math.hypot(s.x-x-t*dx,s.z-z-t*dz);
      }));
      assert.ok(d>1.5||b.h===a.h,id+' '+s.id+' '+d.toFixed(1));
    }
  }
});

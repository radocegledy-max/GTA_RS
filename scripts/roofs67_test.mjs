// v67: roofs of family houses fitted to the airborne scan (DSM 0.5 m) where the earlier model kept
// the generic form of the inventory. Every entry is measured on its own building and carries the
// fit, the former deviation and six returns of the scan so that it can be checked without the scan.
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {applyFootprintShifts54} from '../src/engine/footprintShifts54.js';
import {useAerialGround} from '../src/engine/aerialGround.js';
import {useAerialBuildings} from '../src/engine/aerialBuildings.js';
import {useRoofFixes53,roofHeight53,roofMesh53} from '../src/engine/roofFixes53.js';
import {useRoofFixes54} from '../src/engine/roofFixes54.js';
import {useHandModels56} from '../src/engine/handModels56.js';
import {useRoofFixes58} from '../src/engine/roofFixes58.js';
import {useDepot63} from '../src/engine/depot63.js';
import {useGymnasium60} from '../src/engine/gymnasium60.js';
import {useHouse1635} from '../src/engine/house1635_60.js';
import {useRoofFixes67,roofFixes67,renderRoof67,roofAt67} from '../src/engine/roofFixes67.js';
import data from '../src/data/roof-fixes67.json' with {type:'json'};
import data67b from '../src/data/roof-fixes67b.json' with {type:'json'};
import data53 from '../src/data/roof-fixes53.json' with {type:'json'};
import data58 from '../src/data/roof-fixes58.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL(`../public/data/${n}.json`,import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
applyFootprintShifts54(models,dem);
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
useAerialGround(dem,models);
useAerialBuildings(models);
useRoofFixes53(models);
useRoofFixes54(models);
useHandModels56(models);
useRoofFixes58(models);
useDepot63(models);
useGymnasium60(models);
useHouse1635(models);
const ids=Object.keys(data.roofs);
const before=new Map(models.filter(b=>data.roofs[b.i]).map(b=>[b.i,{h:b.h,keys:new Set(Object.keys(b)),
  windows:JSON.stringify(b.sectionWindows??null),eave:b.sectionEave}]));
const applied=useRoofFixes67(models);
const byId=new Map(models.map(b=>[b.i,b]));
const partsOf=f=>f.q??f.b.flatMap(q=>q.q);
const inside=(p,x,z)=>{
  let c=false;
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const [a,e]=p[i],[d,g]=p[j];
    if((e>z)!==(g>z)&&x<(d-a)*(z-e)/(g-e)+a)c=!c;
  }
  return c;
};
const distance=(p,x,z)=>{
  let best=Infinity;
  for(let i=0;i<p.length;i++){
    const [a,c]=p[i],[d,e]=p[(i+1)%p.length],dx=d-a,dz=e-c;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-c)*dz)/(dx*dx+dz*dz||1)));
    best=Math.min(best,Math.hypot(x-a-t*dx,z-c-t*dz));
  }
  return inside(p,x,z)?0:best;
};
const median=a=>[...a].sort((x,y)=>x-y)[a.length>>1];

test('the data are complete and every entry is applied to a house without a measured roof',()=>{
  assert.equal(roofFixes67,data.roofs);
  assert.equal(applied,ids.length+Object.keys(data67b.roofs).length);
  assert.ok(ids.length>=350&&ids.length<=700,'count '+ids.length);
  const forms={};
  for(const id of ids){
    const f=data.roofs[id],b=byId.get(+id),was=before.get(+id);
    assert.ok(b&&was,id);
    assert.equal(b.c,'house',id);
    // Roofs of the earlier measured rounds and hand models are not replaced.
    assert.ok(!data53.roofs[id]?.q&&!data53.roofs[id]?.b&&!data58.roofs[id],id+' has an earlier fix');
    for(const key of ['roofMesh53','aerial','roof46','cloudRoof90','partOf','handModel56'])assert.ok(!was.keys.has(key),id+' '+key);
    assert.ok(f.q||f.b,id);
    assert.ok(!(f.q&&f.b),id);
    const l=f.lidar;
    assert.ok(l&&l.n>=40&&l.fit>=0&&l.was>0&&l.s?.length===6&&typeof l.form==='string',id);
    // The fitted roof is nearer to the scan than the earlier one, clearly and within 26 cm on average.
    assert.ok(l.fit<=26&&l.fit<l.was&&l.was-l.fit>=8,id+' '+l.fit+' '+l.was);
    assert.ok(l.ridge>=l.eave-.01&&l.eave>=1.5&&l.ridge<=16,id);
    for(const q of partsOf(f)){
      assert.ok('fsgh'.includes(q.t)&&q.o?.length===2&&Number.isFinite(q.y),id);
      if(q.t!=='f'){
        assert.ok(Math.abs(Math.hypot(...q.a)-1)<2e-3,id+' axis');
        assert.ok(q.s.length===2&&q.s.every(s=>Math.abs(s)<=1.5),id+' slope');
      }
      if(q.t==='h')assert.ok(q.hip.length===2&&q.hip[0]>0,id);
    }
    // Roofing only where the 2024 photo shows the roof unshaded and free of trees.
    if(f.m)assert.ok(/^roof/.test(f.m)&&f.c?.length===3&&f.rgb?.length===3,id+' roofing');
    else assert.ok(!f.c&&!f.rgb,id);
    forms[l.form.includes('+')?'parts':l.form]=(forms[l.form.includes('+')?'parts':l.form]??0)+1;
  }
  // Not one form for all: the scan gives gables, hips, half hips, single pitches and flat roofs.
  for(const key of ['sedlova','valbova','polvalbova','pultova','plocha','parts'])assert.ok(forms[key]>=10,key+' '+forms[key]);
  assert.equal(Object.values(forms).reduce((a,b)=>a+b,0),ids.length);
});

test('the roof of every entry follows the returns of the scan stored with it',()=>{
  const all=[];
  for(const id of ids){
    const f=data.roofs[id];
    // A roof kept above measured walls may be raised to their head by at most 35 cm.
    const lift=f.keep?Math.max(...(f.lift??[0])):0;
    const d=f.lidar.s.map(([x,z,y])=>Math.abs(roofAt67(f,x,z)-y));
    all.push(...d);
    if(f.flat)continue;
    // Dormers, chimneys and aerials are among the returns: four of six lie on the fitted planes.
    assert.ok(d.filter(v=>v<=.6+lift).length>=4,id+' '+d.map(v=>v.toFixed(2)));
  }
  assert.ok(median(all)<=.12,'median '+median(all));
  const sorted=[...all].sort((a,b)=>a-b);
  assert.ok(sorted[Math.floor(sorted.length*.9)]<=.4,'p90 '+sorted[Math.floor(sorted.length*.9)]);
});

test('walls end under the roof and measured walls keep their head and openings',()=>{
  let kept=0,bodies=0;
  for(const id of ids){
    const f=data.roofs[id],b=byId.get(+id),was=before.get(+id);
    if(f.b){
      bodies++;
      assert.equal(b.surveyWings.length,f.b.length,id);
      for(const part of b.surveyWings){
        assert.equal(part.roofFix67,f,id);
        if(part.roofMesh53)assert.ok(Math.abs(part.h-Math.min(...part.roofMesh53.v.map(q=>q[2])))<2e-3,id);
      }
      // A low annex gets its own wall head, lower than the main body.
      const heads=b.surveyWings.map(p=>p.h);
      assert.ok(Math.max(...heads)-Math.min(...heads)>=.25,id+' '+heads);
      continue;
    }
    assert.equal(b.roofFix67,f,id);
    const pitched=f.q.some(q=>q.t!=='f');
    if(!pitched&&f.q.length===1&&!f.keep){assert.equal(b.h,f.q[0].y,id);continue;}
    const mesh=b.roofMesh53;
    assert.ok(mesh&&mesh.v.length>=4&&mesh.t.length>=2,id);
    const low=Math.min(...mesh.v.map(q=>q[2])),top=Math.max(...mesh.v.map(q=>q[2]));
    assert.ok(Math.abs(b.surveyRidge-top)<1e-6&&top-low<=9,id);
    if(f.keep){
      kept++;
      assert.equal(b.h,was.h,id+' wall head');
      assert.equal(JSON.stringify(b.sectionWindows??null),was.windows,id+' openings');
      assert.equal(b.sectionEave,was.eave,id);
      // The roof never dips under the measured wall head.
      assert.ok(low>=b.h-.011,id+' '+low+' '+b.h);
    }else{
      assert.ok(Math.abs(b.h-low)<2e-3&&b.sectionEave===b.h,id);
    }
    // The mesh is the roof of the entry: same height at its own vertices.
    for(const [x,z,y] of mesh.v)assert.ok(Math.abs(roofHeight53(f.q,x,z)-y)<.03,id);
  }
  assert.ok(kept>=20&&bodies>=10,kept+' '+bodies);
});

test('gable windows lie in the wall under the roof and chimneys stand on it',()=>{
  let windows=0,chimneys=0;
  for(const id of ids){
    const f=data.roofs[id],b=byId.get(+id);
    for(const [i,l,sill,r,head] of f.gw??[]){
      windows++;
      const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length],len=Math.hypot(a-x,c-z);
      assert.ok(l>=.1&&r<=len-.1&&r-l>=.3&&head-sill>=.3,id);
      for(const u of [l,r]){
        const t=u/len,top=roofAt67(f,x+(a-x)*t,z+(c-z)*t);
        assert.ok(head<=top-.1,id+' window above the roof '+head+' '+top);
      }
    }
    for(const [x,z,top,w,d] of f.ch??[]){
      chimneys++;
      assert.ok(inside(b.p,x,z),id+' chimney outside');
      const roof=roofAt67(f,x,z);
      assert.ok(top-roof>=.3&&top-roof<=2.4&&w<=.9&&d<=.9,id+' chimney '+(top-roof));
    }
    assert.ok((f.ch??[]).length<=4,id);
  }
  assert.ok(windows>=1&&chimneys>=50,windows+' '+chimneys);
  // The renderer draws them with a handful of faces.
  const id=ids.find(k=>data.roofs[k].ch&&data.roofs[k].q),b=byId.get(+id),quads=[];
  renderRoof67(b,b.h,{addQuad:(...a)=>quads.push(a)});
  assert.equal(quads.length,5*data.roofs[id].ch.length+6*(data.roofs[id].gw??[]).length);
});

test('no advertising surface stands at a changed house',()=>{
  const ads=read('rs-ad-surfaces90');
  assert.ok(ads.length>=50);
  for(const id of ids){
    const b=byId.get(+id);
    for(const a of ads){
      if(Math.abs(a.x-b.p[0][0])>80||Math.abs(a.z-b.p[0][1])>80)continue;
      // Neither the panel nor its ends are within 2.5 m of the plan whose roof and wall head changed.
      const dx=Math.cos(a.rotY)*a.w/2,dz=-Math.sin(a.rotY)*a.w/2;
      for(const [x,z] of [[a.x,a.z],[a.x+dx,a.z+dz],[a.x-dx,a.z-dz]])
        assert.ok(distance(b.p,x,z)>2.5,id+' '+a.id);
    }
  }
});

test('the house on Dukelských hrdinov whose gable roof was never drawn has one',()=>{
  const f=data.roofs[2879],b=byId.get(2879);
  assert.ok(f&&f.keep&&b.roofMesh53);
  assert.equal(b.h,3.93);
  // Ground survey: ridge 7.60 m; ridge survey from the air 8.11 m; the fitted roof lies between them.
  assert.ok(b.surveyRidge>7.5&&b.surveyRidge<8.3,String(b.surveyRidge));
  const mesh=roofMesh53(f.q,b.p);
  assert.ok(mesh.t.length>=4);
});

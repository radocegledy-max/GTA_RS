// node scripts/city_profiles42_test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareCityProfiles42,renderCityFront42,renderCityProfile42} from '../src/engine/cityProfiles42.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const models=read('rs-buildings-3d'),survey=read('rs-bu'),original=structuredClone(survey);
const expected=new Map([
  // [eave, roof peak excluding equipment, full geometry peak]
  [2352,[5.22,5.30,5.64]], [2604,[3.8,7.61,9.1]], [2606,[3.41,4.69,4.69]],
  [4313,[7.27,10.31,10.31]], [4346,[9.36,12.88,12.88]], [4352,[15.09,19.31,19.31]],
]);
const plans=new Map(models.filter(b=>expected.has(b.i)).map(b=>[b.i,structuredClone(b.p)]));
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,survey,read('rs-scan-facades').facades,read('rs-height-estimates'));
const houses=models.filter(b=>expected.has(b.i));
assert.equal(houses.length,6);
const once=structuredClone(houses);
prepareCityProfiles42(houses);
assert.deepEqual(houses,once);
for(const id of expected.keys()) assert.deepEqual(survey[id],original[id]);
// The remaining 16 review cases include real masts, tall ridges or
// insufficient local data. Never use a blanket height limiter on them.
const rest=[1409,2141,2321,2381,2487,2526,2529,2812,2912,3023,3075,3333,3666,3860,5138,5473]
  .map(id=>models.find(b=>b.i===id));
const untouched=structuredClone(rest);
prepareCityProfiles42(rest);
assert.deepEqual(rest,untouched);

function area(p) {
  return Math.abs(p.reduce((acc,[x,z],i)=>{
    const [a,c]=p[(i+1)%p.length];
    return acc+x*c-a*z;
  },0)/2);
}
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const near=(x,y,n)=>assert.ok(Math.abs(x-y)<1e-5,n+' '+x+' vs '+y);
for(const b of houses) {
  const [eave,crest,full]=expected.get(b.i);
  assert.equal(b.h,eave,b.i);
  assert.deepEqual(b.p,plans.get(b.i));
  assert.deepEqual(b.estimate,{source:'scan',h:eave});
  const base=b.yg+.14;
  let high=-Infinity,peak=-Infinity,cover=0,floor=0;
  const builder={addQuad(k,...args){record(k,args,4);},addTri(k,...args){record(k,args,3);}};
  function record(k,args,n) {
    const p=args.slice(0,n);
    assert.ok(args.slice(0,n*2).flat().every(Number.isFinite),b.i);
    const h=Math.max(...p.map(v=>v[1]-base));
    high=Math.max(high,h);
    if(n===3 && /roof/i.test(k) && k!=='roofSoffit'){
      const size=area(p.map(([x,,z])=>[x,z]));
      peak=Math.max(peak,h);
      cover+=size;
      if(h<16)floor+=size;
    }
  }
  let hit=0;
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){
    if(hit===0)assert.deepEqual(p,b.p);
    else{
      assert.equal(b.i,2604);
      assert.equal(p.length,4);
      // The measured 31.47 m fence is a second collider, off the footprint.
      const distance=(i,j)=>Math.hypot(p[i][0]-p[j][0],p[i][1]-p[j][1]);
      assert.ok(Math.abs(distance(0,1)-31.47)<.02);
      near(distance(1,2),.14,'Fence thickness');
    }
    hit++;
  }});
  assert.equal(hit,b.i===2604?2:1);
  near(high,full,b.i);
  near(peak,crest,b.i);
  near(cover,area(b.rf.e||b.p),b.i);
  if(b.i===4352)assert.ok(floor>140 && floor<155);
  // Independent of the default apertures on the other walls.
  let windows=0,entrances=0,openings=0,gates=0;
  const check={
    addQuad(k){gates+=+(k==='garageWall');windows+=+(k==='winGlassModern');entrances+=+(k==='shopGlass');},
    addTri(){},addPanel(k,p){openings+=p.length/4-1;},
  };
  if(b.i===4313){
    for(let i=0;i<b.p.length;i++)assert.equal(renderCityFront42(b,i,check,base,dem),i===1);
    assert.deepEqual([windows,entrances,gates,openings],[6,3,2,11]);
    windows=0;
  }
  if(b.i===4352){
    for(let i=0;i<5;i++)assert.equal(renderCityFront42(b,i,check,base,dem),i>=3);
    assert.equal(openings,59); // 55 lower apertures and four recessed in the upper central bay
    assert.equal(entrances,1);
    assert.equal(windows,62);
  } else {
    assert.equal(renderCityProfile42(b,check,base+b.h,b.r),false);
    assert.equal(windows,b.i===4313?8:b.i===4346?5:0);
  }
}
console.log({profiles:houses.length,protected:rest.length,dormers:13,streetWindows:68});

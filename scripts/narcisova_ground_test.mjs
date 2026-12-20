import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {BucketBuilder,buildRimavskaSobotaCity} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {rebaseNarcisova} from '../src/engine/narcisovaGround.js';
import {renderNarcisovaWorks} from '../src/engine/narcisovaWorks.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {applyRoadFits} from '../src/engine/roadFits.js';
import {addRsPaths} from '../src/engine/rsPaths.js';
import pumpGrade from '../src/data/kosicka-pump-ground.json' with {type:'json'};
import westGrade from '../src/data/west-works-ground.json' with {type:'json'};
import grade from '../src/data/narcisova-ground.json' with {type:'json'};
import west from '../src/data/sobotka-roads.json' with {type:'json'};
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const src=get('rimavska-sobota-dem'),osm=get('rimavska-sobota-osm');
const dem=new DemField(src),registration=new DemField(src);
const raw=get('rs-buildings-3d'),other=raw.filter(b=>!grade.ids.includes(b.i)&&!westGrade.ids.includes(b.i)&&!pumpGrade.ids.includes(b.i));
const first=raw.filter(b=>grade.ids.includes(b.i)),models=structuredClone(first);
const bu=get('rs-bu'),scan=get('rs-scan-facades').facades,estimates=get('rs-height-estimates');
addOutbuildings(raw,osm.buildings,dem);
assert.ok(dem.narcisovaGround);
assert.equal(registration.narcisovaGround,undefined);
assert.deepEqual(dem.h,registration.h);
for(const b of other){
  // The DMR control for 5273 follows the four corners that were present
  // before the annex survey. Keep testing each original corner exactly.
  const source=b.i===5273 ? b.buFootprint : b.p;
  for(const [x,z] of source)assert.equal(dem.heightAt(x,z),registration.heightAt(x,z),b.i);
  if(b.i===5273){
    assert.equal(source.length,4);
    assert.equal(b.p.length,8);
    for(const [x,z] of b.p.slice(3,7)){
      const delta=dem.heightAt(x,z)-registration.heightAt(x,z);
      const inTransition=x===506.1935 && z===-999.2149;
      if(inTransition)assert.ok(Math.abs(delta+.02702)<.0001);
      else assert.equal(delta,0);
    }
  }
}
rebaseNarcisova(models,dem);
assert.equal(models.length,7);
assert.deepEqual(first,models);
useMeasuredHeights(models,bu,scan,estimates);
const expected=structuredClone(models);
useMeasuredHeights(models,bu,scan,estimates);
const rows=get('rs-city-audit').buildings;
const targets={4296:24.41,4334:30.13,5260:26.17,5264:25.95,5265:28.08,5387:24.78,5782:23.03};
for(const [i,b]of models.entries()){
  const row=rows.find(v=>v.id===b.i);
  const corners=b.p.map(v=>dem.heightAt(...v));
  assert.ok(Math.abs(b.y0-Math.min(...corners))<=.005);
  assert.ok(Math.abs(b.yg-corners.reduce((s,v)=>s+v,0)/corners.length)<=.005);
  assert.equal(b.h,expected[i].h);
  assert.ok(Math.abs(row.top+row.baseY-targets[b.i])<.001,b.i);
  assert.ok(!row.flags.includes('height'));
  assert.equal(row.scanWalls+row.photoWalls,0);
  assert.ok(Math.max(...corners)-Math.min(...corners)<(b.i===5260 ? .73 : .7));
  if(b.i===5260){
    // Independent 1 m DMR samples at all corners of the north hall.
    const reference=[20.78,20.80,20.74,20.80,20.45,20.72,20.73,20.76,20.69,20.73,21.09,20.73];
    assert.ok(corners.every((v,k)=>Math.abs(v-reference[k])<.2));
  }
  if(![5260,5264,5265,5387].includes(b.i))continue;
  const mod=structuredClone(b);
  mod.p[0][0]+=.001;
  assert.equal(renderNarcisovaWorks(mod,{},b.yg+.14),false);
  const builder=new BucketBuilder(),rings=[];
  buildLoD3Buildings([b],dem,{},builder,{addPolygon(p){rings.push(p)}});
  let peak=-Infinity,projected=0;
  for(const [key,bucket]of builder.buckets){
    if(key==='sidewalk'&&b.i===5260)continue;
    assert.equal(key,'plasterClean');
    for(const a of Object.values(bucket))if(Array.isArray(a))assert.ok(a.every(Number.isFinite));
    for(let k=1;k<bucket.pos.length;k+=3)peak=Math.max(peak,bucket.pos[k]);
    for(let j=0;j<bucket.pos.length;j+=9){
      const [x,,z,u,,v,r,,s]=bucket.pos.slice(j,j+9);
      projected+=Math.abs((u-x)*(s-z)-(v-z)*(r-x))/2;
    }
  }
  assert.ok(Math.abs(peak-targets[b.i])<.001,b.i);
  assert.ok(Math.abs(row.area-projected)<.02,b.i+' roof '+projected+' vs '+row.area);
  assert.deepEqual(rings,[b.p]);
}

for(const {id,p} of west.adjustments)osm.roads[id].p=p;
osm.roads.push(...west.roads);
applyRoadFits(osm);
osm.walks=west.walks;
osm.waterways.push(...west.waterways);
addRsPaths(osm);
const {x0,z0,step,deltaMm:h}=grade;
const x1=x0+step*(h[0].length-1),z1=z0+step*(h.length-1);
const patch=dem.narcisovaGround;
for(let j=0;j<h.length;j++)for(let i=0;i<h[j].length;i++){
  const x=x0+i*step,z=z0+j*step;
  if(j===0||i===0||j===h.length-1||i===h[j].length-1)assert.equal(h[j][i],0);
  assert.ok(Math.abs(dem.heightAt(x,z)-registration.heightAt(x,z)-h[j][i]/1000)<1e-10);
}
let n=0;
for(const road of [...osm.roads,...osm.walks,...osm.cycleways])for(let i=1;i<road.p.length;i++){
  const [x,z]=road.p[i-1],[u,v]=road.p[i],L=Math.hypot(u-x,v-z);
  if(Math.max(x,u)<x0-6||Math.min(x,u)>x1+6||Math.max(z,v)<z0-6||Math.min(z,v)>z1+6||L===0)continue;
  for(let d=0;d<=L;d+=.5)for(const offset of [-4,0,4]){
    const a=x+(d*(u-x)+offset*(v-z))/L,b=z+(d*(v-z)-offset*(u-x))/L;
    if(!patch.replaces(a,b))continue;
    assert.equal(dem.heightAt(a,b),registration.heightAt(a,b));
    n++;
  }
}
assert.ok(n>200);
const mats=new Proxy({}, {get(target,key){return target[key]??=new THREE.MeshBasicMaterial({name:key})}});
globalThis.document={createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})})};
const {cityRoot}=buildRimavskaSobotaCity(new THREE.Scene(),{buildings:[],roads:[]},dem,mats);
delete globalThis.document;
const geo=cityRoot.children.find(m=>m.material===mats.terrainOrtho).geometry;
const p=geo.attributes.position,uv=geo.attributes.uv,idx=geo.index.array;
let count=0,total=0,maxError=0;
for(let j=0;j<idx.length;j+=3){
  const [a,b,c]=idx.subarray(j,j+3);
  const x=(p.getX(a)+p.getX(b)+p.getX(c))/3,z=(p.getZ(a)+p.getZ(b)+p.getZ(c))/3;
  if(!patch.replaces(x,z))continue;
  const y=(p.getY(a)+p.getY(b)+p.getY(c))/3;
  maxError=Math.max(maxError,Math.abs(y-dem.heightAt(x,z)));
  for(const k of [a,b,c]){
    assert.ok(Math.abs(uv.getX(k)-(p.getX(k)+dem.half)/dem.span)<1e-6);
    assert.ok(Math.abs(uv.getY(k)-(dem.half-p.getZ(k))/dem.span)<1e-6);
  }
  const area=(p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a))-(p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a));
  assert.equal(area,-step*step);
  total-=area/2;
  count++;
}
assert.equal(count,2*(h.length-1)*(h[0].length-1));
assert.equal(total,(x1-x0)*(z1-z0));
assert.ok(maxError<.007);
console.log('Narcisová · 7 anchors, 4 hall roofs, '+count+' fine triangles, '+n+' unchanged road points, maximum mesh residual '+maxError.toFixed(5)+' m.');

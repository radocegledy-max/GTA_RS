import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {openSite102} from '../src/engine/openSites102.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {fitFronts} from '../src/engine/photoGeometry.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const atlas=get('rs-scan-facades');
useMeasuredHeights(models,get('rs-bu'),atlas.facades,get('rs-height-estimates'));
const scan=fitFronts(models,atlas,()=>{});
const b=models.find(q=>q.i===2798),before=structuredClone(b),site=openSite102(b);
assert.ok(site && site.h===3.45);
assert.equal(openSite102({...b,zbgis:true}),null);
const changed=structuredClone(b);
changed.p[0][0]+=.01;
assert.equal(openSite102(changed),null);
const grid=new SpatialCollisionGrid(),count={};
const base=b.yg+.14,L=Math.hypot(8.8,4.8),dx=8.8/L,dz=4.8/L;
const at=(u,v)=>[78.8+dx*u-dz*v,407.7+dz*u+dx*v];
const ceiling=(u,v)=>{
  const [x,z]=at(u,v);
  return grid.ceilingAlong({x,z},{x,z})-base;
};
let peak=0;
const builder={addQuad(key,...args){
  assert.ok(['roadPlain','pavilionRoof','anthraciteMetal'].includes(key),key);
  count[key]=(count[key]??0)+1;
  for(const [x,y,z] of args.slice(0,4)){
    assert.ok([x,y,z].every(Number.isFinite));
    peak=Math.max(peak,y-base);
    if(key==='roadPlain')assert.ok(Math.abs(y-dem.surfaceAt(x,z))<1e-5);
  }
  assert.ok(Math.abs(Math.hypot(...args[8])-1)<1e-6);
}};
buildLoD3Buildings([b],dem,{},builder,grid,scan);
assert.deepEqual(before,b);
assert.equal(count.roadPlain,28);
assert.ok(count.pavilionRoof>600);
assert.ok(Math.abs(peak-site.h)<1e-5);
for(let u=0;u<=11.8;u+=.25)for(let v=0;v<=2.8;v+=.25){
  assert.ok(!grid.contains(...at(u,v)));
  assert.equal(ceiling(u,v),Infinity);
}
for(const [u,v] of [[3.52,3.32],[6.58,3.23],[9.38,3.12],[12.32,3.18]])
  assert.ok(grid.contains(...at(u,v)));
for(let v=.05;v<9.5;v+=.10)assert.ok(grid.contains(...at(16.86,v)));
for(const u of [5,8,11,14])for(let v=3;v<7.6;v+=.1){
  assert.ok(!grid.contains(...at(u,v)));
  assert.ok(Math.abs(ceiling(u,v)-(u>12?3.185:2.58))<1e-4);
}
console.log('2798: uncovered lane, 4 columns, open bays and screened east return.');

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {isKupelnaCourt,kupelnaTrees} from '../src/engine/kupelnaCourt99.js';
import {DemField} from '../src/engine/dem.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const courts=models.filter(isKupelnaCourt);
assert.deepEqual(courts.map(q=>q.i),[2776]);
const b=structuredClone(courts[0]),grid=new SpatialCollisionGrid(),count={};
const builder={addQuad(key,...args){
  assert.ok(['roadPlain','parkLawn','plasterClean'].includes(key));
  count[key]=(count[key]??0)+1;
  for(const [x,y,z] of args.slice(0,4)){
    assert.ok([x,y,z].every(Number.isFinite));
    if(key!=='plasterClean')assert.ok(Math.abs(y-dem.surfaceAt(x,z))<1e-5);
    else assert.ok(y<b.yg+1.6);
  }
}};
buildLoD3Buildings([b],dem,{},builder,grid,null);
assert.deepEqual(b,courts[0]);
assert.deepEqual(count,{roadPlain:48,parkLawn:48,plasterClean:36});
for(const [x,z] of kupelnaTrees)assert.ok(grid.contains(x,z));
const a=13.2/Math.hypot(13.2,7.3),c=7.3/Math.hypot(13.2,7.3);
const inside=(s,t)=>grid.contains(172.2+a*s-c*t,436.8+c*s+a*t);
for(let s=.5;s<14.5;s+=.25){
  for(let t=-6.5;t<=3.5;t+=.25)assert.ok(!inside(s,t),'Parking surface must be traversable');
  assert.ok(inside(s,6.36),'Street railing');
  assert.ok(!inside(s,7.2),'Public walk');
}
console.log('Kúpeľná court. Permeable interior and walk, four trunks and a continuous street rail.');

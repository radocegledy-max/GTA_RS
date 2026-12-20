import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {openSite102} from '../src/engine/openSites102.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const b=read('rs-buildings-3d').find(b=>b.i===1109);
useMeasuredHeights([b],read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
const dem=new DemField(read('rimavska-sobota-dem'));
const site=openSite102(b);
assert.equal(b.h,2.9);
assert.equal(site.flag,'ortho_bu');
assert.deepEqual(site.ring,b.p);
assert.equal(openSite102({...b,zbgis:'changed'}),null);
assert.equal(openSite102({...b,p:b.p.slice().reverse()}),null);
function build(model){
  const before=structuredClone(model);
  const builder=new BucketBuilder(),grid=new SpatialCollisionGrid(),rings=[];
  const group=buildLoD3Buildings([model],dem,{},builder,{
    addPolygon(p){rings.push(p);grid.addPolygon(p);}});
  assert.deepEqual(model,before);
  assert.deepEqual(rings,[model.p]);
  group.traverse(object=>assert.ok(object.isGroup && !object.geometry));
  assert.equal(grid.contains(-1093,391),true);
  assert.equal(grid.contains(-1102,390),false);
  assert.deepEqual([...builder.buckets.keys()].sort(),['plasterClean','roofSand4509','roofSoffit']);
  for(const bucket of builder.buckets.values())
    for(const a of Object.values(bucket))if(Array.isArray(a))assert.ok(a.every(Number.isFinite));
  const {pos,nrm}=builder.buckets.get('roofSand4509');
  assert.equal(pos.length,15*9);
  const tris=[];
  for(let j=0;j<pos.length;j+=9){
    assert.ok(nrm[j+1]>.5);
    tris.push([0,3,6].map(k=>pos.slice(j+k,j+k+3)));
  }
  return tris;
}
const roof=build(b);
const elevations=tris=>tris.flat().map(p=>p[1]-b.yg-.14);
const y=elevations(roof);
assert.ok(Math.abs(Math.max(...y)-5.29)<1e-5);
assert.ok(Math.abs(Math.min(...y)-3.10)<1e-5);
const edited=elevations(build({...b,h:b.h+.73}));
assert.ok(edited.every((v,k)=>Math.abs(v-y[k]-.73)<1e-5));
if(process.argv.includes('--report'))console.log(JSON.stringify({roof,base:b.yg+.14,p:b.p}));

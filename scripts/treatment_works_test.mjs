import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {openSite102} from '../src/engine/openSites102.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const ids=[517,524,528,531,556,522];
const models=get('rs-buildings-3d').filter(b=>ids.includes(b.i));
const dem=new DemField(get('rimavska-sobota-dem')),registry=get('rs-city-audit').buildings;
const heights=get('rs-bu'),atlas=get('rs-scan-facades');
useMeasuredHeights(models,heights,atlas.facades,get('rs-height-estimates'));
const output={};
assert.equal(models.length,ids.length);
for(const b of models){
  const before=structuredClone(b),row=registry.find(v=>v.id===b.i);
  const site=openSite102(b);
  assert.equal(site.flag,'technical');
  assert.equal(row.status,'review');
  assert.ok(row.flags.includes(site.flag)&&!row.flags.includes('mesh'));
  assert.equal(row.category,'industrial');
  assert.equal(row.heightSource,'ortho_proxy');
  assert.equal(row.photoWalls+row.scanWalls,0);
  assert.equal(openSite102({...b,zbgis:'changed'}),null);
  const edit=structuredClone(b);
  edit.p[0][0]+=.001;
  assert.equal(openSite102(edit),null);
  const builder=new BucketBuilder(),grid=new SpatialCollisionGrid(),rings=[];
  const group=buildLoD3Buildings([b],dem,{},builder,{
    addPolygon(p){rings.push(p);grid.addPolygon(p);}});
  assert.deepEqual(b,before);
  group.traverse(m=>assert.ok(m.isGroup && !m.geometry,b.i));
  assert.deepEqual(rings,[b.p]);
  const faces=[],basin=[],link=[];
  let peak=-Infinity;
  for(const [key,bucket] of builder.buckets){
    assert.ok(['plasterClean','grass','anthraciteMetal','roofSoffit'].includes(key),key);
    for(const a of Object.values(bucket))if(Array.isArray(a))assert.ok(a.every(Number.isFinite));
    for(let i=0;i<bucket.pos.length;i+=9){
      const xy=[0,3,6].map(k=>bucket.pos.slice(i+k,i+k+3));
      for(const k of [1,4,7])peak=Math.max(peak,bucket.pos[i+k]);
      if(key==='anthraciteMetal')link.push(...xy);
      if(key==='grass')basin.push(xy);
      if(key==='plasterClean'&&bucket.nrm[i+1]>.5)faces.push(xy);
    }
  }
  assert.ok(Math.abs(peak-b.yg-.14-row.top)<.01,b.i);
  assert.ok(faces.length>=4);
  assert.equal(!!basin.length,b.i===517);
  assert.equal(!!link.length,b.i===528||b.i===531);
  if(link.length)for(const [x,y,z] of link)assert.ok(y-dem.surfaceAt(x,z)>4);
  output[b.i]={faces,ring:b.p,basin};
  console.log(b.i,'upper triangles',faces.length,'top',row.top);
}
if(process.argv.includes('--report'))console.log(JSON.stringify(output));

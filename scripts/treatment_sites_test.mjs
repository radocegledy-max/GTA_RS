import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {openSite102} from '../src/engine/openSites102.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const ids=[507,527,529,530,532,533,534];
const models=get('rs-buildings-3d').filter(b=>ids.includes(b.i));
const dem=new DemField(get('rimavska-sobota-dem')),registry=get('rs-city-audit').buildings;
const heights=get('rs-bu'),atlas=get('rs-scan-facades');
useMeasuredHeights(models,heights,atlas.facades,get('rs-height-estimates'));
const output={};
assert.equal(models.length,ids.length);
for(const b of models){
  const before=structuredClone(b),row=registry.find(v=>v.id===b.i);
  const site=openSite102(b);
  assert.equal(site.flag,'open_basin');
  assert.equal(row.status,'review');
  assert.ok(row.flags.includes(site.flag)&&!row.flags.includes('mesh'));
  assert.equal(row.category,'openSite');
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
  const faces=[],colors=new Set();
  let peak=-Infinity,clearance=Infinity;
  for(const [key,bucket] of builder.buckets){
    assert.ok(['plasterClean','basinWater106'].includes(key));
    for(const a of Object.values(bucket))if(Array.isArray(a))assert.ok(a.every(Number.isFinite));
    for(let i=0;i<bucket.pos.length;i+=9){
      const xy=[0,3,6].map(k=>[bucket.pos[i+k],bucket.pos[i+k+2]]);
      for(const k of [1,4,7])peak=Math.max(peak,bucket.pos[i+k]);
      if(key!=='basinWater106')continue;
      assert.ok(bucket.nrm[i+1]>.99);
      const points=[...xy,[0,1].map(j=>xy.reduce((s,p)=>s+p[j],0)/3)];
      for(const [x,z] of points){
        assert.ok(grid.contains(x,z));
        clearance=Math.min(clearance,bucket.pos[i+1]-dem.surfaceAt(x,z));
      }
      colors.add(bucket.col.slice(i,i+3).join(','));
      faces.push(xy);
    }
  }
  assert.ok(Math.abs(peak-b.yg-.14-row.top)<.01,b.i);
  assert.ok(clearance>.15,b.i+' clearance '+clearance);
  assert.equal(colors.size,b.i===529?54:b.i===507?7:1);
  output[b.i]={faces,ring:b.p};
  console.log(b.i,'water triangles',faces.length,'colors',colors.size,'min clearance',clearance.toFixed(2));
}
if(process.argv.includes('--report'))console.log(JSON.stringify(output));

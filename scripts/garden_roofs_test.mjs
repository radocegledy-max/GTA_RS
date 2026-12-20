import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {openSite102} from '../src/engine/openSites102.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=get('rs-buildings-3d').filter(b=>[5940,5965].includes(b.i));
const dem=new DemField(get('rimavska-sobota-dem')),registry=get('rs-city-audit').buildings;
const heights=get('rs-bu'),atlas=get('rs-scan-facades');
useMeasuredHeights(models,heights,atlas.facades,get('rs-height-estimates'));
const output={};
assert.equal(models.length,2);
for(const b of models){
  const before=structuredClone(b),row=registry.find(v=>v.id===b.i);
  const site=openSite102(b);
  assert.equal(site.flag,'ortho_bu');
  assert.equal(row.status,'review');
  assert.ok(row.flags.includes(site.flag)&&!row.flags.includes('mesh'));
  assert.equal(row.category,'ancillary');
  assert.equal(row.heightSource,'zbgis');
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
  assert.deepEqual(rings,[site.visible]);
  const peak=b.y0+.14+heights[b.i].h;
  assert.ok(Math.abs(peak-b.yg-.14-row.top)<.01);
  const roof=[],colors=new Set();
  for(const [key,bucket] of builder.buckets){
    assert.ok(['plasterClean','grass'].includes(key));
    for(const a of Object.values(bucket))if(Array.isArray(a))assert.ok(a.every(Number.isFinite));
    for(let i=0;i<bucket.pos.length;i+=9){
      const xy=[0,3,6].map(k=>[bucket.pos[i+k],bucket.pos[i+k+2]]);
      if(key==='grass'){
        const [x,z]=[0,1].map(j=>xy.reduce((s,p)=>s+p[j],0)/3);
        assert.equal(grid.contains(x,z),false);
      }else if(bucket.nrm[i+1]>.8){
        for(const k of [1,4,7])assert.ok(Math.abs(peak-bucket.pos[i+k])<.001);
        colors.add(bucket.col.slice(i,i+3).join(','));
        roof.push(xy);
      }
    }
  }
  assert.ok(colors.size>=4);
  assert.ok(builder.buckets.has('grass'));
  output[b.i]={roof,ring:b.p,visible:site.visible};
  console.log(b.i,'roof triangles',roof.length,'colors',colors.size);
}
if(process.argv.includes('--report'))console.log(JSON.stringify(output));

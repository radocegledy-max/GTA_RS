import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {BucketBuilder} from '../src/engine/city.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {prepareRoofPairs116} from '../src/engine/roofPairs116.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=get('rs-buildings-3d').filter(b=>[4293,4826,5372,5739].includes(b.i));
const before=structuredClone(models),dem=new DemField(get('rimavska-sobota-dem'));
const survey=get('rs-bu'),scans=get('rs-scan-facades').facades,estimates=get('rs-height-estimates');
useMeasuredHeights(models,survey,scans,estimates);
const calibrated=structuredClone(models);
useMeasuredHeights(models,survey,scans,estimates);
const output={};
for(const [i,b] of models.entries()){
  assert.ok(b.roofPair116);
  assert.equal(b.h,calibrated[i].h);
  const edit=structuredClone(before[i]);
  edit.p[0][0]+=.001;
  prepareRoofPairs116([edit]);
  assert.ok(!edit.roofPair116);
  assert.deepEqual(b.p,before[i].p);
  const builder=new BucketBuilder(),rings=[],mats={roofSlate:new MeshStandardMaterial()};
  const group=buildLoD3Buildings([b],dem,mats,builder,{addPolygon:p=>rings.push(p)});
  assert.deepEqual(rings,[b.p]);
  assert.ok(!group.children.some(m=>m.isInstancedMesh&&m.count));
  const mesh=[],panels=[],colors=new Set();
  for(const [key,bucket] of builder.buckets){
    assert.ok(!/gate|window|glass|door/i.test(key));
    assert.ok([bucket.pos,bucket.nrm,bucket.col,bucket.uv].every(row=>row.every(Number.isFinite)));
    const p=bucket.pos;
    for(let k=0;k<p.length;k+=9){
      const tri=[p.slice(k,k+3),p.slice(k+3,k+6),p.slice(k+6,k+9)];
      if(key==='rs_roofSlate'){
        assert.ok(bucket.nrm[k+1]>.6);
        mesh.push(tri);
        colors.add(bucket.col.slice(k,k+3).join(','));
      }
      if(key==='plasterClean'&&bucket.col[k]===.023)panels.push(tri);
    }
  }
  assert.equal(colors.size,b.i===5739?2:1);
  assert.equal(panels.length,b.i===4293?36:0);
  const crest=Math.max(...mesh.flat().map(p=>p[1]));
  assert.ok(Math.abs(crest-(b.yg+.14+b.h+b.rise))<.001);
  if(b.i===5739)assert.ok(Math.abs(crest-b.y0-.14-survey[b.i].h)<.001);
  if(b.i===4826||b.i===5372){
    assert.equal(b.estimate.source,'bu_group');
    assert.ok(Math.abs(crest-.14-1.08-10)<.001);
  }
  output[b.i]={mesh,panels,ring:b.p};
  console.log(b.i,'roof triangles',mesh.length,'crest',crest.toFixed(3));
}
assert.deepEqual(output[4826].ring.slice(0,2),output[5372].ring.slice(0,2).reverse());
if(process.argv.includes('--report'))console.log(JSON.stringify(output));

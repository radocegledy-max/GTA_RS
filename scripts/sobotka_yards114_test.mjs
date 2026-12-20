import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {openSite102} from '../src/engine/openSites102.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {localFacade47} from '../src/engine/retail47.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=[],dem=new DemField(read('rimavska-sobota-dem'));
addSobotka(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),{});
const output={};
for(const id of [6360,6389]){
  const b=models.find(q=>q.i===id),before=structuredClone(b);
  const site=openSite102(b);
  assert.ok(site && site.flag==='ortho_shift' && site.west===b.west);
  assert.ok(!b.estimate&&!b.calibrated && site.h===b.h);
  assert.equal(openSite102({...b,west:'other'}),null);
  const edit=structuredClone(b);
  edit.p[0][0]+=.001;
  assert.equal(openSite102(edit),null);
  const mats={roofTerra:new MeshStandardMaterial()};
  const builder=new BucketBuilder(),rings=[],grid=new SpatialCollisionGrid();
  const group=buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){rings.push(p);grid.addPolygon(p);}});
  assert.deepEqual(b,before);
  assert.ok(!group.children.some(m=>m.isInstancedMesh&&m.count));
  assert.ok(mats.rs_roofTerra.vertexColors && !mats.roofTerra.vertexColors);
  assert.equal(rings.length,1);
  const f=localFacade47(b,site.edge,builder,b.yg+.14);
  assert.ok(grid.contains(...f.at(6,-3.6)));
  assert.ok(!grid.contains(...(id===6360?f.at(-1.4,-7.4):f.at(15.7,1.8))));
  const roof=[];
  let peak=-Infinity,covered=0;
  for(const [key,bucket] of builder.buckets){
    assert.ok(!/gate|window|glass|door/i.test(key));
    assert.ok([bucket.pos,bucket.nrm,bucket.col,bucket.uv].every(row=>row.every(Number.isFinite)));
    const p=bucket.pos;
    for(let i=0;i<p.length;i+=9){
      peak=Math.max(peak,p[i+1],p[i+4],p[i+7]);
      if(key!=='rs_roofTerra')continue;
      assert.ok(bucket.nrm[i+1]>.6);
      covered+=Math.abs((p[i+3]-p[i])*(p[i+8]-p[i+2])-(p[i+6]-p[i])*(p[i+5]-p[i+2]))*.5;
      roof.push([p.slice(i,i+3),p.slice(i+3,i+6),p.slice(i+6,i+9)]);
    }
  }
  assert.ok(Math.abs(peak-b.yg-.14-(id===6360?6.88:6.65))<.001);
  const target=id===6360?11.91*9.56+3.1*1.28+2.63*1.42+6.35*2.97:20.35*10.75-3.95*.85;
  assert.ok(Math.abs(covered-target)<.001,id+' '+covered);
  output[id]={ring:b.p,wall:rings[0],roof};
  console.log(id,roof.length,'roof triangles',covered.toFixed(2),'m² plan');
}
if(process.argv.includes('--report'))console.log(JSON.stringify(output));

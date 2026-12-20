import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {openSite102} from '../src/engine/openSites102.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {fitFronts} from '../src/engine/photoGeometry.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const atlas=get('rs-scan-facades'),registry=get('rs-city-audit').buildings;
addOutbuildings(models,get('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,get('rs-bu'),atlas.facades,get('rs-height-estimates'));
const scan=fitFronts(models,atlas,()=>{});
const output={};
for(const [id,n,flag] of [[26,1,'open_basin'],[2069,1,'ortho_shift'],[3950,1,'ortho_shift'],[4134,1,'open_basin'],
                            [4138,2,'open_basin'],[4368,1,'ortho_shift'],[6475,5,'open_shell']]){
  const b=models.find(q=>q.i===id),before=structuredClone(b),row=registry.find(v=>v.id===id);
  const site=openSite102(b);
  assert.equal(site.flag,flag);
  assert.equal(row.status,'review');
  assert.ok(row.flags.includes(flag)&&!row.flags.includes('mesh'));
  assert.equal(row.category,id===4368?'garage':id===2069?'ancillary':id===3950?'industrial':'openSite');
  assert.equal(row.heightSource,'ortho_proxy');
  assert.equal(row.photoWalls,0);
  assert.equal(row.scanWalls,0);
  assert.equal(openSite102({...b,zbgis:'changed'}),null);
  const edit=structuredClone(b);
  edit.p[0][0]+=.001;
  assert.equal(openSite102(edit),null);
  const builder=new BucketBuilder(),grid=new SpatialCollisionGrid(),rings=[];
  const group=buildLoD3Buildings([b],dem,{},builder,{
    addPolygon(p){rings.push(p);grid.addPolygon(p);}},scan);
  assert.deepEqual(b,before);
  group.traverse(m=>assert.ok(m.isGroup && !m.geometry,id));
  assert.equal(rings.length,n);
  let peak=-Infinity;
  for(const [key,bucket] of builder.buckets){
    assert.ok(['plasterClean','grass','roofFlatWhite','basinWater106'].includes(key),key);
    for(const a of Object.values(bucket))if(Array.isArray(a))assert.ok(a.every(Number.isFinite));
    for(let i=1;i<bucket.pos.length;i+=3)peak=Math.max(peak,bucket.pos[i]);
  }
  assert.ok(Math.abs(peak-b.yg-.14-row.top)<.01,id);
  if(id===6475){
    assert.ok(builder.buckets.has('grass'));
    const [a,c,d,e]=b.p;
    const point=(s,t)=>a.map((v,k)=>(1-t)*((1-s)*v+s*c[k])+t*((1-s)*e[k]+s*d[k]));
    for(const s of [.1,.25,.5,.75,.9]){
      assert.ok(grid.contains(...point(s,.008)));
      assert.ok(grid.contains(...point(s,.992)));
      assert.ok(grid.contains(...point(.5,s)));
      if(s!==.5)assert.equal(grid.contains(...point(s,.5)),false);
    }
  }else if(id===4138){
    assert.equal(rings[0].length,48);
    assert.ok(grid.contains(-1442.1,-901.45));
    assert.ok(grid.contains(-1446.4,-910));
    assert.ok(!grid.contains(-1448,-905));
    assert.equal(builder.buckets.has('basinWater106'),false);
  }else if(id===4368){
    assert.ok(grid.contains(1,-1206)&&grid.contains(6,-1206));
    assert.equal(grid.contains(8.7,-1206),false);
    assert.equal(row.top,4.04);
    const {pos,col,nrm}=builder.buckets.get('plasterClean'),crests=new Set();
    for(let k=0;k<pos.length;k+=3)if(col[k]===.235){
      assert.ok(nrm[k+1]>.8);
      if(Math.abs(pos[k+1]-peak)<.001){
        const x=(pos[k]+20)*580/44,z=(pos[k+2]+1228)*580/44;
        assert.ok(Math.abs(z-(277-(x-248)*.105))<2);
        crests.add(x.toFixed(1));
      }
    }
    assert.equal(crests.size,2);
  }else if(id===2069){
    assert.ok(grid.contains(127.28,482.76));
    assert.equal(grid.contains(row.x,row.z),false);
    assert.ok(builder.buckets.has('grass'));
    assert.equal(row.top,3.59);
  }else if(id===3950){
    assert.ok(builder.buckets.has('roofFlatWhite'));
    assert.ok(grid.contains(-1416,-993));
    assert.equal(grid.contains(-1405,-989),false);
  }else{
    if(id===4134){
      assert.ok(grid.contains(-1418,-1008));
      assert.equal(grid.contains(-1404,-1006),false);
    }
    const {pos}=builder.buckets.get('basinWater106');
    assert.ok(pos.every((val,i)=>i%3!==1 || Math.abs(val-(peak-.16))<.001));
    const [a,c,d,e]=rings[0];
    let gap=Infinity;
    for(let i=1;i<20;i++)for(let j=1;j<20;j++){
      const s=i/20,t=j/20;
      const p=a.map((v,k)=>(1-t)*((1-s)*v+s*c[k])+t*((1-s)*e[k]+s*d[k]));
      assert.ok(grid.contains(...p));
      gap=Math.min(gap,pos[1]-dem.surfaceAt(...p));
    }
    assert.ok(gap>.025,id+' water clearance '+gap);
  }
  output[id]=rings;
}
console.log(process.argv.includes('--plans')?JSON.stringify(output):'Seven registered sites, three basins, twelve collision rings');

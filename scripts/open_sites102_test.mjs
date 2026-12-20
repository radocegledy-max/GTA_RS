import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {openSite102,siteLine102} from '../src/engine/openSites102.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {fitFronts} from '../src/engine/photoGeometry.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const atlas=get('rs-scan-facades'),registry=get('rs-city-audit').buildings;
useMeasuredHeights(models,get('rs-bu'),atlas.facades,get('rs-height-estimates'));
const scan=fitFronts(models,atlas,()=>{});
const report=[];
for(const [id,x,z,angle] of [[1041,-1364.1,359.375,-40],[3263,629.175,895.2,45],[3979,-887.125,-306.9,34]]){
  const b=models.find(q=>q.i===id),grid=new SpatialCollisionGrid(),count={};
  const source=structuredClone(b),site=openSite102(b);
  assert.ok(site);
  const a=angle*Math.PI/180,dx=Math.cos(a),dz=Math.sin(a);
  const at=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v];
  const row=registry.find(r=>r.id===id);
  assert.equal(row.category,'openSite');
  assert.equal(row.h,site.h);
  assert.equal(row.heightSource,'scan');
  assert.ok(row.flags.includes('open_ground'));
  assert.ok(!row.flags.includes('mesh')&&row.status==='review');
  assert.ok(!openSite102({...b,c:'garage'}));
  const stale=structuredClone(b);
  stale.p[1][0]+=.15;
  assert.ok(!openSite102(stale));
  const builder={addQuad(key,...args){
    assert.ok(['sidewalk','roadPlain','parkLawn','plasterClean','anthraciteMetal'].includes(key),key);
    count[key]=(count[key]??0)+1;
    for(const [x,y,z] of args.slice(0,4)){
      assert.ok([x,y,z].every(Number.isFinite));
      if(['sidewalk','roadPlain','parkLawn'].includes(key)){
        assert.ok(Math.abs(y-dem.surfaceAt(x,z)-(key==='parkLawn'&&id===3263?.078:0))<1e-5);
      }
    }
  }};
  buildLoD3Buildings([b],dem,{},builder,grid,scan);
  assert.deepEqual(b,source);
  assert.ok(count.sidewalk>0);
  if(id===1041){
    assert.ok(count.parkLawn>0&&count.plasterClean>0);
    for(let u=-8;u<4.8;u+=.25)assert.ok(grid.contains(...at(u,2.23+.33*(u+8.57)/13.41)),'Boundary wall');
  }
  if(id===3263)assert.ok(count.parkLawn>0&&count.anthraciteMetal>0);
  if(id===3979){
    for(const [u,v] of [[3.97,-39.61],[6.08,-1.36],[6.88,37.81]])assert.ok(grid.contains(...at(u,v)));
    assert.ok(count.roadPlain>0&&count.anthraciteMetal>1000);
  }
  for(let u=-2.8;u<2.8;u+=.20){
    for(let v=-7;v<7;v+=.20){
      if(id===1041&&Math.abs(v-2.44)<.30)continue;
      assert.ok(!grid.contains(...at(u,v)),id+' traversable area');
    }
  }
  report.push({id,p:b.p,x,z,angle});
}
const traces=Array.from({length:14},(_,line)=>Array.from({length:13},(_,k)=>siteLine102(line,k/12)));
console.log('Open sites 1041, 3263 and 3979. Preserved rings, permeable ground and measured barriers.');
if(process.argv.includes('--report'))console.log(JSON.stringify({report,traces}));

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SpatialCollisionGrid} from '../src/engine/city.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {openSite102} from '../src/engine/openSites102.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {fitFronts} from '../src/engine/photoGeometry.js';

const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const atlas=get('rs-scan-facades'),registry=get('rs-city-audit').buildings;
addSobotka(models,get('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,get('rs-bu'),atlas.facades,get('rs-height-estimates'));
const scan=fitFronts(models,atlas,()=>{});
const ground=[48,1212,1660,1706,3184,3951,3960,4600,5407,5755,5814,5937,6062,6324,6422,6425];
for(const [id,n] of [...ground.map(i=>[i,0]),[54,0],[525,0],[585,1],[2828,0],[2829,1],[3042,2],[3052,0],[3833,0],[5703,0]]){
  const b=models.find(q=>q.i===id),before=structuredClone(b),row=registry.find(v=>v.id===id);
  const site=openSite102(b);
  assert.ok(site && row.category==='openSite' && row.flags.includes('open_ground'));
  assert.ok(!row.flags.includes('mesh') && row.status==='review');
  assert.equal(openSite102({...b,zbgis:'changed'}),null);
  const edit=structuredClone(b);
  edit.p[0][0]+=.001;
  assert.equal(openSite102(edit),null);
  const grid=new SpatialCollisionGrid(),rings=[];
  let floor=0;
  buildLoD3Buildings([b],dem,{},{
    addQuad(key,...args){
      assert.ok(['roadPlain','parkLawn','grass','plasterClean'].includes(key),key);
      for(const [x,y,z] of args.slice(0,4)){
        assert.ok([x,y,z].every(Number.isFinite));
        if(Math.abs(y-dem.surfaceAt(x,z))<.00001)floor++;
      }
    },
  },{addPolygon(p){rings.push(p);grid.addPolygon(p);}},scan);
  assert.deepEqual(b,before);
  // v55: 5407 draws no patch; the orthophoto terrain shows its lawn.
  if(id===5407)assert.equal(floor,0);else assert.ok(floor>=16);
  assert.equal(rings.length,n);
  assert.ok(!grid.contains(row.x,row.z),id+' centre');
  if(ground.includes(id))assert.ok(site.evidence.length>32);
  if(id===3052||id===3833||ground.includes(id)){
    assert.equal(row.heightSource,'ortho');
    assert.equal(row.h,0);
    assert.equal(row.scanWalls,0);
    assert.equal(row.photoWalls,0);
  }
  if(id===3042){
    const L=Math.hypot(83.2,20.5),a=83.2/L,c=20.5/L;
    const hit=(s,t)=>grid.contains(-626.6+a*s-c*t,636.1+c*s+a*t);
    for(let s=1;s<85;s+=.5){
      assert.ok(hit(s,-.27-.18*s/85.44));
      for(let t=-11;t<-1;t+=.5)assert.equal(hit(s,t),false);
    }
    assert.ok(hit(.1,-5));
  }
  if(id===2829){
    const a=12.8/Math.hypot(12.8,23),c=-23/Math.hypot(12.8,23);
    const hit=(s,t)=>grid.contains(7.9+a*s-c*t,606.2+c*s+a*t);
    assert.ok(hit(12,2.73)&&!hit(2.5,2.73));
  }
  console.log(id, floor/4, 'ground quads, boundary collisions', n);
}

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import sections from '../src/data/house-sections52.json' with {type:'json'};
import {prepareHouseSections52} from '../src/engine/houseSections52.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'), survey=read('rs-bu');
const atlas=read('rs-scan-facades');
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
function area(pts){
  return Math.abs(pts.reduce((a,[x,z],i)=>{
    const [u,v]=pts[(i+1)%pts.length];
    return a+x*v-z*u;
  },0)/2);
}
addSobotka(models,[],dem);
const p=new Map(models.map(b=>[b.i,structuredClone(b.p)]));
useMeasuredHeights(models,survey,atlas.facades,read('rs-height-estimates'));
let cells=0,before=0,after=0,triangles=0,raw=0,rawBefore=0,rawAfter=0;
for(const [id,s] of Object.entries(sections)){
  const b=models.find(m=>m.i===+id);
  assert.ok(b.c==='house' && b.h===s.h && b.surveyRidge===s.crest,id);
  assert.deepEqual(b.p,p.get(+id));
  assert.deepEqual(b.roof46,s);
  assert.equal(s.h,s.previous[0]);
  assert.ok(s.cells>=120 && s.after<s.before && s.inliers>.60 && s.within>s.prior && s.rawAfter>s.rawBefore,id);
  // Absolute height residual within .34 m on the 50 cm upper cells,
  // and within .24 m on all the original non-green returns at least
  // .35 m above the previous wall datum. Both use common coverage.
  assert.ok(s.within<=s.cells && s.prior<=s.cells);
  assert.ok(s.rawAfter<=s.raw && s.rawBefore<=s.raw);
  raw+=s.raw;
  rawBefore+=s.rawBefore;
  rawAfter+=s.rawAfter;
  cells+=s.cells;
  before+=s.before*s.cells;
  after+=s.after*s.cells;
  const snapshot=structuredClone(b);
  prepareHouseSections52([b]);
  assert.deepEqual(b,snapshot);
  const displaced={...snapshot,sectionEave:0,roof46:null,h:s.previous[0],p:snapshot.p.map(([x,z])=>[x+1,z])};
  prepareHouseSections52([displaced]);
  assert.equal(displaced.roof46,null);
  // Compare rendered triangles to the measured planes, including gable
  // endpoints. Every horizontal point must be covered exactly once.
  const roof=[];
  let collisions=0;
  buildLoD3Buildings([b],dem,mats,{
    addPanel(){},addQuad(){},
    addTri(key,a,c,d,u,v,w){
      if((key.toLowerCase().includes('roof') && key!=='roofSoffit')){
        assert.ok([a,c,d,u,v,w].flat().every(Number.isFinite));
        roof.push([a,c,d]);
      }
    },
  },{addPolygon(outline){assert.deepEqual(outline,b.p);collisions++;}});
  assert.equal(collisions,1,id);
  assert.equal(roof.length,s.t.length,id);
  const coverage=roof.reduce((sum,t)=>sum+area(t.map(([x,,z])=>[x,z])),0);
  assert.ok(Math.abs(coverage-area(b.p))<.002,id+' roof coverage');
  const top=Math.max(...roof.flat().map(q=>q[1]));
  assert.ok(Math.abs(top-b.yg-.14-s.crest)<.012,id+' height');
  for(const [j,t] of roof.entries())for(const [k,[x,y,z]] of t.entries()){
    const [a,c,h]=s.v[s.t[j][k]];
    assert.ok(Math.hypot(x-a,z-c,y-b.yg-.14-h)<.0001,id);
  }
  triangles+=roof.length;
}
// Descriptive residual on the measured 50 cm cells of each reviewed roof,
// including outliers. The same sections guided the fit, so no blind score.
assert.ok(cells>=4000 && after/before<.55 && raw>=35500 && rawAfter>2*rawBefore);
console.log({houses:Object.keys(sections).length,triangles,cells,before:before/cells,after:after/cells,raw,rawBefore,rawAfter});

const west=models.find(b=>b.i===6385);
assert.ok(west.calibrated && west.h<5.5);
assert.ok(Math.abs(west.h+west.rise-7.40)<.001);
assert.ok(Math.abs(2*west.rise/7.9-.73)<.002);
assert.deepEqual(west.p,p.get(6385));
const original=structuredClone(west);
prepareHouseSections52([west]);
assert.deepEqual(west,original);
const slopes=[],rooms=[];
buildLoD3Buildings([west],dem,mats,{
  addPanel(){},
  addQuad(key,...points){if(key==='roofTerra')rooms.push(points.slice(0,4));},
  addTri(key,...points){if(key.toLowerCase().includes('roof') && key!=='roofSoffit')slopes.push(points.slice(0,3));},
},{addPolygon(){}});
// Each of the two dormers now has two pitched sides.
assert.equal(rooms.length,4);
assert.ok(slopes.length>=2);
const peak=Math.max(...slopes.flat().map(p=>p[1]));
assert.ok(Math.abs(peak-west.yg-.14-7.4)<.005);
for(const q of rooms.flat())assert.ok(q[1]<peak && q[1]>peak-west.rise);

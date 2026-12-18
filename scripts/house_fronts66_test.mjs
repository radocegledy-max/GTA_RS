import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import sections from '../src/data/house-pitches66.json' with {type:'json'};
import {housePitch66} from '../src/engine/houseFronts66.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
const ids=[2009,2040,2042,2073,2130,2163];
const ring=new Map(models.filter(q=>ids.includes(q.i)).map(q=>[q.i,structuredClone(q.p)]));
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
let samples=0,before=0,after=0,lights=0,attics=0;
const area=ring=>Math.abs(ring.reduce((r,[x,z],i)=>{
  const [a,c]=ring[(i+1)%ring.length];return r+x*c-a*z;
},0))*.5;
for(const i of ids){
  const b=models.find(q=>q.i===i),p=ring.get(i),base=b.yg+.14,s=sections[i];
  assert.deepEqual(b.p,p);
  const attic=[2009,2073,2130].includes(i),roof=[],glass=[],sky=[],caps=[],rings=[];
  const builder={
    addPanel(){},
    addQuad(k,a,c,d,e){
      const pts=[a,c,d,e],y=Math.min(...pts.map(x=>x[1]-base));
      assert.ok(pts.flat().every(Number.isFinite));
      if(k==='winGlassModern'&&y>b.h)glass.push(pts);
      if(k==='shopGlass'&&y>b.h)sky.push(pts);
      if(k==='plasterClean'&&y>7.72&&pts.every(q=>Math.abs(q[1]-base-y)<1e-5))caps.push(+y.toFixed(2));
    },
    addTri(k,a,c,d,u,v,w){
      assert.ok([a,c,d,u,v,w].flat().every(Number.isFinite));
      if(k.includes('roof')&&k!=='roofSoffit')roof.push([a,c,d]);
    }
  };
  buildLoD3Buildings([b],dem,mats,builder,{addPolygon(q){rings.push(q);}});
  assert.deepEqual(rings,[p]);
  assert.equal(glass.length,attic?1:0,i);
  assert.equal(sky.length,i===2163?2:0,i);
  const chimney=({2009:8.83,2040:10.68,2042:8.94,2130:8.03,2163:9.06})[i];
  if(chimney)assert.ok(caps.includes(chimney),i+' chimney');
  if(i===2042)assert.equal(b.r,'roofTerra');
  if(attic){
    const j=({2009:3,2073:2,2130:1})[i],[x,z]=p[j],[a,c]=p[(j+1)%p.length],L=Math.hypot(a-x,c-z);
    for(const [X,Y,Z] of glass[0]){
      assert.ok(Math.abs(((Z-z)*(a-x)-(X-x)*(c-z))/L-.091)<.00001);
      assert.ok(Y>base+b.h&&Y<base+b.surveyRidge);
    }
    attics++;
  }
  lights+=sky.length;
  if(!s)continue;
  for(const edited of [{i:i+10000},{h:b.h+.2},{p:p.map(([x,z])=>[x-.6,z])},{roof46:{}},{airborneRoof:true}]){
    assert.equal(housePitch66({...b,...edited}),false);
  }
  assert.equal(roof.length,s.t.length+(attic?6:0),i);
  const core=roof.slice(0,s.t.length);
  const covered=core.reduce((sum,t)=>sum+area(t.map(([x,,z])=>[x,z])),0);
  assert.ok(Math.abs(covered-area(b.rf.e))<.0001);
  assert.ok(Math.abs(Math.max(...core.flat().map(q=>q[1]-base))-Math.max(...s.v.map(q=>q[2])))<.0001);
  assert.ok(s.before[0]>s.after[0]&&s.before[1]<s.after[1]);
  samples+=s.cells;before+=s.before[1];after+=s.after[1];
}
assert.deepEqual([attics,lights,samples,before,after],[3,2,15470,4527,12663]);
console.log({houses:ids.length,attics,lights,samples,before,after});

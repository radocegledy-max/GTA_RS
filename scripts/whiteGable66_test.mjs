import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepareWhiteGable66,renderWhiteGable66} from '../src/engine/whiteGable66.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
const get=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=get('rs-buildings-3d'),dem=new DemField(get('rimavska-sobota-dem'));
const raw=get('rimavska-sobota-osm').buildings,atlas=get('rs-scan-facades'),b=models.find(x=>x.i===5269);
const before=structuredClone(b),bu=get('rs-bu');
addOutbuildings(models,raw,dem);
useMeasuredHeights(models,bu,atlas.facades,get('rs-height-estimates'));
assert.deepEqual(models.filter(q=>q.whiteGable66).map(q=>q.i),[5269]);
for(const k of ['i','c','p','f','yg','y0','w','zbgis'])assert.deepEqual(b[k],before[k]);
const after=structuredClone(b);prepareWhiteGable66(models);assert.deepEqual(b,after);
for(const delta of [{i:0},{h:4},{ho:[b.p]},{p:b.p.slice(1)},{rf:{m:'flat'}}])
  assert.equal(renderWhiteGable66({...b,...delta}),false);
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
const base=b.yg+.14;
const close=(a,b)=>assert.ok(Math.abs(a-b)<.001,a+' vs '+b);
const area=p=>Math.abs(p.reduce((a,[x,z],i)=>{
  const [u,v]=p[(i+1)%p.length];return a+x*v-z*u;
},0))*.5;
let top=-Infinity,total=0,n=0,collisions=0;
const gables=[];
buildLoD3Buildings([b],dem,mats,{
  antennaPass(){},
  addPanel(){},addQuad(){},
  addTri(k,a,c,d,t0,t1,t2,normal,rgb){
    const p=[a,c,d];
    assert.ok([...p,...[t0,t1,t2]].flat().every(Number.isFinite));
    const [x,y,z]=p.map(q=>new THREE.Vector3(...q));
    assert.ok(y.sub(x).cross(z.sub(x)).length()>1e-8,'degenerate '+k);
    if(k==='plasterClean')gables.push(p);
    if(k==='rs_roofFlatWhite'){
      const heights=p.map(q=>q[1]-base);n++;
      assert.ok(Math.max(...heights)-Math.min(...heights)>.1);
      total+=area(p.map(([x,,z])=>[x,z]));
      top=Math.max(top,...heights);assert.deepEqual(rgb,[1.22,1.413,1.505]);
    }
  }
},{addPolygon(p){assert.deepEqual(p,b.p);collisions++;}},atlas);
close(total,area(b.p));close(top,bu[5269].h+b.y0-b.yg);
close(b.h,3.71);close(b.h+b.rise,b.surveyRidge);
assert.equal(n,5);assert.equal(gables.length,4);assert.equal(collisions,1);
console.log({id:b.i,total,top,n,gables:gables.length});

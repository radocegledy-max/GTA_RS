import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {addSobotka} from '../src/engine/sobotka.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {BucketBuilder,SpatialCollisionGrid} from '../src/engine/city.js';
import {localFacade47} from '../src/engine/retail47.js';
import {prepareWestYard75,renderWestYard75} from '../src/engine/westYard75.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem')),grid=new SpatialCollisionGrid(),models=[],raw=[];
addSobotka(models,raw,dem);
const b=models.find(q=>q.i===6497),original=structuredClone(b);
assert.equal(b.west,'osm/1443203072');
for(const delta of [{h:5},{calibrated:true},{estimate:{source:'bu'}},{f:[0,1,0,0]}]){
  const other={...original,...delta};prepareWestYard75([other]);assert.equal(other.westYard75,undefined);
}
const bu=read('rs-bu'),scan=read('rs-scan-facades').facades,est=read('rs-height-estimates');
const prepare=()=>useMeasuredHeights([b],bu,scan,est);
prepare();const saved=structuredClone(b);prepare();assert.deepEqual(saved,b);
assert.deepEqual(b.p,original.p);assert.deepEqual(raw[6497].p,b.p);
assert.equal(b.h,7.26);assert.equal(b.surveyRidge,8.36);assert.equal(b.estimate.source,'scan');
for(const delta of [{i:0},{west:'stale'},{p:[...b.p].reverse()},{h:12},{zbgis:true},{ho:[b.p]},{rf:{m:'hip'}}])
  assert.equal(renderWestYard75({...b,...delta}),false);
const base=b.yg+.14,verts=[],caps=[],barriers=[];
let antenna=false;
class Capture extends BucketBuilder{
  antennaPass(v){antenna=v;}
  addTri(k,a,b,c,...args){
    assert.ok([a,b,c].flat().every(Number.isFinite));
    verts.push(...[a,b,c].map(([x,y,z])=>({x,z,y:y-base,antenna})));
    if(k==='roofFlatWhite'){
      const d=Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))/2;
      assert.ok(d>.05);
      caps.push(d);
    }
    super.addTri(k,a,b,c,...args);
  }
}
const builder=new Capture(),mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
buildLoD3Buildings([b],dem,mats,builder,{addPolygon(p){barriers.push(p);grid.addPolygon(p);}});
assert.equal(antenna,false);assert.deepEqual(barriers,[b.p]);
const near=(x,y)=>assert.ok(Math.abs(x-y)<.0001,x+' vs '+y);
near(Math.max(...verts.filter(p=>!p.antenna).map(p=>p.y)),b.surveyRidge);
near(Math.max(...verts.map(p=>p.y)),13.42);
const projected=caps.reduce((s,n)=>s+n,0);
assert.equal(caps.length,12);
near(projected,22.98*12.10+5.09*9.66+3*.59*6.86);
for(let i=0;i<4;i++){
  const g=localFacade47(b,i,builder,base);
  const position=(u,v)=>{const [x,z]=g.at(u,v);return {x,z};};
  for(let n=0;n<Math.ceil(g.L/2.5);n++){
    const u=g.L*n/Math.ceil(g.L/2.5),{x,z}=position(u,0);
    const post=verts.filter(q=>Math.abs(q.x-x)<.001&&Math.abs(q.z-z)<.001).map(q=>q.y);
    assert.ok(post.length);
    near(Math.min(...post),dem.surfaceAt(x,z)-base-.26);
    near(Math.max(...post),dem.surfaceAt(x,z)-base+2.18);
  }
  assert.ok(grid.resolve(position(.5*g.L,.3),1.1).hit);
  assert.ok(!grid.resolve(position(.5*g.L,2.4),1.1).hit);
}
console.log('RS_6497',projected.toFixed(2),'m² of visible covers, four continuous fence runs and separate upper silhouette.');

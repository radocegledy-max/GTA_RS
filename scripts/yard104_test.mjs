import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3,MeshStandardMaterial,Texture} from 'three';
import {prepareYard104,yardFront104} from '../src/engine/yard104.js';
import {wallCamera} from '../src/engine/wallComparison.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import frames from '../src/data/wall-reviews.json' with {type:'json'};
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=structuredClone(models);
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new MeshStandardMaterial({name:k,map:new Texture()})});
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
assert.equal(models.filter(b=>b.yard104).length,6);
// Image-space dimensions on the rectified crops. Left sides cut off or
// behind foliage are excluded. Verify actual emitted quads, not records.
for(const [id,i,l,r,t,W,H] of [
  [2891,2,null,153,27,210,158],[2083,3,54,208,126,313,251],
  [3167,1,63,218,80,296,198],[2697,1,null,254,60,300,190],
  [2831,3,62,216,62,254,183],[2649,3,null,107,32,239,158]
]){
 const key=id+'_'+i,b=models.find(q=>q.i===id),ref=raw.find(q=>q.i===id);
 assert.equal(b.c,'garage');assert.equal(b.garageEntry,i);
 assert.deepEqual(b.p,ref.p);
 const {camera}=wallCamera(ref,i,frames[key]);
 const quads=[],sink={addQuad:(m,...q)=>quads.push(q.slice(0,4))};
 assert.ok(yardFront104(b,i,sink,b.yg+.14,dem));
 const cut=quads[5], [,,right,left]=cut.map(p=>new Vector3(...p).project(camera));
 for(const [a,obs] of [[(left.x+1)*W/2,l],[(right.x+1)*W/2,r],[(1-left.y)*H/2,t]])
   if(obs!==null)assert.ok(Math.abs(a-obs)<6,key+' '+a+' '+obs);
 let hits=0,collisions=0;
 const scene=buildLoD3Buildings([b],dem,mats,{
   addPanel(){},addTri(){},addQuad(m,...q){
     if(q.slice(0,4).every((p,j)=>p.every((e,k)=>Math.abs(e-cut[j][k])<1e-5)))hits++;
   }
 },{addPolygon(p){assert.deepEqual(p,ref.p);collisions++;}});
 assert.equal(hits,1,key);
 assert.equal(collisions,1);
 assert.ok(!scene.children.some(o=>o.isInstancedMesh&&o.material.name.startsWith('gateSteel')&&o.count));
 const snapshot=structuredClone(b);
 prepareYard104([b]);
 assert.deepEqual(b,snapshot);
 for(const test of [{...ref,west:true},{...ref,c:'office'},{...ref,f:ref.f.map(()=>1)}]){
  prepareYard104([test]);
  assert.equal(test.yard104,undefined);
 }
}
console.log('Six photo-registered recessed doors, original rings and no duplicate gates');

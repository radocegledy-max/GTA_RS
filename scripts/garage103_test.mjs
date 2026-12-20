import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareLocalGates70,garageGate53} from '../src/engine/garageDetails53.js';
import {wallCamera} from '../src/engine/wallComparison.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
import frames from '../src/data/wall-reviews.json' with {type:'json'};
import {Vector3} from 'three';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=structuredClone(models);
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
// Digitised jambs and tops in the full rectified XGRIDS frames.
// The obscured right side of 2142 is estimated from the scan.
// 2655: the tree hides the centre of the lintel.
const cuts=[
 [2142,1,55,null,57,215,203],[2712,0,52,200,84,257,210],
 [3176,3,33,216,110,274,226],[3200,3,6,154,62,200,203],
 [2667,3,44,181,59,224,203],[2068,3,56,211,63,220,203],
 [2655,2,34,197,67,347,219]
];
for(const [id,i,l,r,t,W,H] of cuts){
  const key=id+'_'+i,b=models.find(q=>q.i===id),ref=raw.find(q=>q.i===id);
  const {camera}=wallCamera(ref,i,frames[key]);
  assert.equal(b.garageEntry,i,key);
  assert.equal(b.gateCounts[i],1);
  const [{span:[u,w],height,rgb}]=b.surveyGates[i];
  const [x,z]=ref.p[i],[X,Z]=ref.p[(i+1)%ref.p.length],len=Math.hypot(X-x,Z-z);
  assert.ok(u-w/2>.075&&u+w/2<len-.075,key);
  const base=dem.surfaceAt(x+((X-x)*u-(Z-z)*.038)/len,z+((Z-z)*u+(X-x)*.038)/len);
  assert.ok(height<ref.yg+.14+b.h-base-.18,key);
  const faces=[];
  assert.ok(garageGate53(b,i,{addQuad:(mat,...ps)=>faces.push(ps.slice(0,4))},base,u,w,height,rgb));
  assert.ok(faces.flat(2).every(Number.isFinite));
  const [,,right,left]=faces[0].map(p=>new Vector3(...p).project(camera));
  for(const [a,obs] of [[(left.x+1)*W/2,l],[(right.x+1)*W/2,r],[(1-left.y)*H/2,t]])
    if(obs!==null)assert.ok(Math.abs(a-obs)<6,key+' '+a+' '+obs);
  if(id===2142)assert.equal(faces.length,1+6+24*6);
  if(id===2667)assert.equal(faces.length,21);
  for(const test of [{...ref,west:true},{...ref,c:'house'},{...ref,f:ref.f.map(()=>1)}]){
    prepareLocalGates70([test]);
    assert.equal(test.surveyGates,undefined);
  }
  assert.deepEqual(b.p,ref.p);
}
console.log(cuts.length,'yard gates with photo projections, undisturbed collision outlines and guarded details');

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
// Observations at the left jamb, right jamb and lintel on each crop.
for(const [id,i,l,r,t] of [[2619,0,.088,.903,.39],[2664,1,.173,.72,.26],[2704,4,.09,.939,.30]]){
  const key=id+'_'+i,b=models.find(q=>q.i===id),ref=raw.find(q=>q.i===id);
  const {camera}=wallCamera(ref,i,frames[key]);
  assert.equal(b.garageEntry,i);
  assert.equal(b.gateCounts[i],1);
  const [{span:[u,w],height,rgb}]=b.surveyGates[i];
  const [x,z]=ref.p[i],[X,Z]=ref.p[(i+1)%ref.p.length],len=Math.hypot(X-x,Z-z);
  assert.ok(u-w/2>.1&&u+w/2<len-.1);
  const base=dem.surfaceAt(x+((X-x)*u-(Z-z)*.038)/len,z+((Z-z)*u+(X-x)*.038)/len);
  assert.ok(height<ref.yg+.14+b.h-base-.18);
  const faces=[];
  assert.ok(garageGate53(b,i,{addQuad:(mat,...ps)=>faces.push(ps.slice(0,4))},base,u,w,height,rgb));
  const gate=faces.find(f=>f.every(([x0,,z0])=>Math.abs(((X-x)*(z0-z)-(Z-z)*(x0-x))/len-.083)<.0001));
  assert.ok(gate&&faces.length>8);
  const [,,right,left]=gate.map(p=>new Vector3(...p).project(camera));
  for(const [a,obs] of [[(left.x+1)/2,l],[(right.x+1)/2,r],[(1-left.y)/2,t]])
    assert.ok(Math.abs(a-obs)<.045,key+' '+a+' '+obs);
  for(const test of [{...ref,west:true},{...ref,c:'house'},{...ref,f:ref.f.map(()=>1)}]){
    prepareLocalGates70([test]);
    assert.equal(test.surveyGates,undefined);
  }
}

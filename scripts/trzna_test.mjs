import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Ray,Vector3} from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {photoStacks68} from '../src/engine/photoStacks68.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {wallCamera} from '../src/engine/wallComparison.js';
import {DemField} from '../src/engine/dem.js';
import frames from '../src/data/wall-reviews.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),originals=structuredClone(models);
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,k)=>cache[k]??=new MeshStandardMaterial({name:k})});
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
// Fractions of the rectified camera frame, measured at the masonry cap.
// The narrow tip above the opening is excluded.
const caps={'2751_10':[[.61,.14]]};
let total=0;
for(const [key,checks] of Object.entries(caps)){
  const [id,i]=key.split('_').map(Number),b=models.find(o=>o.i===id),base=b.yg+.14;
  const {camera}=wallCamera(originals.find(o=>o.i===id),i,frames[key]);
  const roof=[],stack=[],quads=new Set();
  const encode=pts=>JSON.stringify(pts);
  buildLoD3Buildings([b],dem,mats,{
    addPanel(){},
    addQuad(k,a,c,d,e){quads.add(encode([a,c,d,e]));},
    addTri(k,...pts){
      if(/roof/i.test(k)&&k!=='roofSoffit')roof.push(pts.slice(0,3).map(p=>new Vector3(...p)));
    }
  },{addPolygon(){},addOrientedBox(){}});
  const builder={addQuad(k,...pts){stack.push(pts.slice(0,4));}};
  photoStacks68({...b,i:0},builder,base+b.h);
  photoStacks68({...b,h:b.h+.2},builder,base+b.h);
  assert.equal(stack.length,0);
  photoStacks68(b,builder,base+b.h);
  for(const face of stack)assert.ok(quads.has(encode(face)),id);
  const bodies=[stack[5]];
  // Only the bottom of each wall column is below the roof surface.
  assert.equal(bodies.length,checks.length,id);
  for(const [j,face] of bodies.entries()){
    const cap=stack[stack.indexOf(face)+11];
    const center=cap.reduce((v,p)=>v.add(new Vector3(...p)),new Vector3()).multiplyScalar(.25);
    for(const [x,y,z] of face){
      const ray=new Ray(new Vector3(x,base+20,z),new Vector3(0,-1,0)),hit=new Vector3();
      const ys=roof.flatMap(t=>ray.intersectTriangle(...t,false,hit)?[hit.y]:[]);
      const h=Math.max(...ys);
      assert.ok(h>y&&h<center.y,key+' seat '+[y-base,h-base,center.y-base]);
    }
    assert.ok(Math.abs(center.y-base-6.73)<.001);
    const lower=new Vector3(center.x,base+5.0,center.z);
    const p=lower.project(camera),x=(p.x+1)*.5,y=(1-p.y)*.5;
    const [u,v]=checks[j];
    assert.ok(Math.abs(x-u)<.045&&Math.abs(y-v)<.055,key+' reprojection '+[x,y]);
    total++;
  }
}
assert.equal(total,1);
console.log({chimneys:total,roofContacts:4*total});

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {drawSquareRoof} from '../src/engine/squareRoofMesh.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
const json=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=json('rs-buildings-3d'),dem=new DemField(json('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const atlas=json('rs-scan-facades');
useMeasuredHeights(models,json('rs-bu'),atlas.facades,json('rs-height-estimates'));
const b=models.find(q=>q.i===2393),base=b.yg+.14;
for(const k of ['2393_9','2393_10','2393_11'])assert.ok(atlas.facades[k]);
const [x,z]=b.p[10],[u,v]=b.p[11],len=Math.hypot(u-x,v-z);
const tx=(u-x)/len,tz=(v-z)/len;
for(const h of [b.h,12.13,2.5]){
  let masonry=0,glass=0,seam=0;
  const builder={addTri(){},addQuad(m,...args){
    const points=args.slice(0,4);
    assert.ok(points.flat().every(Number.isFinite));
    const q=points.map(([xx,y,zz])=>[(xx-x)*tx+(zz-z)*tz,y-base,(zz-z)*tx-(xx-x)*tz]);
    if(m==='winGlassModern'){
      assert.ok(q.every(([l,s,d])=>l>13.8 && l<20.04 && s>1.6 && s<2.6 && d<-.15));
      glass++;
    }
    if(m!=='plasterClean'||q.some(([l,s,d])=>Math.abs(d)>.0001||l<-.00001||l>len+.00001))return;
    if(Math.abs(q[0][1]-4.36)<1e-5)seam+=Math.abs(q[1][0]-q[0][0]);
    if(Math.max(...q.map(p=>p[1]))>4.36001)return;
    const dx=Math.abs(q[1][0]-q[0][0]),dy=q[2][1]-q[1][1];
    if(dx>0&&dy>0)masonry+=dx*dy;
  }};
  drawSquareRoof(builder,{...b,h},base+h,b.r,null);
  if(h===2.5){assert.equal(glass,0);continue;}
  assert.equal(glass,2);
  assert.ok(Math.abs(seam-len)<1e-5);
  assert.ok(Math.abs(masonry-(len*(4.36+2.6)-.98*(1.95+2.01)))<1e-5);
}
const hit=[];
let count=0;
buildLoD3Buildings([b],dem,mats,{
  addQuad(m,a){
    if(m==='winGlassModern' && Math.abs((a[2]-z)*tx-(a[0]-x)*tz+.163)<.001)count++;
  },addPanel(){},addTri(){},
},{addPolygon(p){hit.push(p);}},atlas);
assert.deepEqual(hit,[b.p]);
assert.equal(count,2);
console.log({windows:count,seam:len});

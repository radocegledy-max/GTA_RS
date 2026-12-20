import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {createHash} from 'node:crypto';
import {renderSchoolFront} from '../src/engine/schoolFronts.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';

const asset=k=>file(new URL('../public/'+k,import.meta.url));
const read=k=>JSON.parse(asset('data/'+k+'.json'));
const sign=asset('textures/sign1795.png');
assert.equal(sign.readUInt32BE(16),94);
assert.equal(sign.readUInt32BE(20),81);
assert.equal(createHash('sha256').update(sign).digest('hex'),
  '72bc7a11f65b97724bb821e9ddf71ee77891af5b8b035c67f212da419efcd0bb');
const models=read('rs-buildings-3d'),survey=read('rs-scan-facades');
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===1795),base=b.yg+.14;
const dem=new DemField(read('rimavska-sobota-dem'));
const [x,z]=b.p[5],[a,c]=b.p[6],len=Math.hypot(a-x,c-z);
const dx=(a-x)/len,dz=(c-z)/len,signs=[];
const local=([u,h,v])=>[(u-x)*dx+(v-z)*dz,h-base,(v-z)*dx-(u-x)*dz].map(t=>+t.toFixed(3));
let edge;
const collector={
  addPanel(){},addTri(){},
  addQuad(k,...v){
    if(k!=='ssosSign1795')return;
    assert.equal(edge,5);
    assert.deepEqual(v.slice(4,8),[[0,0],[1,0],[1,1],[0,1]]);
    signs.push(v.slice(0,4).map(local));
  }
};
for(edge=0;edge<b.p.length;edge++)renderSchoolFront(b,edge,collector,base,dem);
assert.deepEqual(signs,[[[2.93,3.8,.036],[7.99,3.8,.036],[7.99,7.9,.036],[2.93,7.9,.036]]]);
console.log('SSOŠ · súp. 3028 · atlas 12 · 94 × 81');

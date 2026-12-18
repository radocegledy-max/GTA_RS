import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {historicElevation} from '../src/engine/historicFronts.js';
import {renderBartokDetail62,bartokCounter62} from '../src/engine/bartokDetail62.js';
import {buildElevation,squareBays} from '../src/engine/squareMasonry.js';
import {retailDoor} from '../src/engine/retailSurvey.js';

const read=n=>JSON.parse(file(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const atlas=read('rs-scan-facades'),mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const sign=[],signature=(key,...p)=>key+p.flat().map(n=>n.toFixed(5)).join(',');
globalThis.document={createElement(type){
  assert.equal(type,'canvas');
  return {getContext(){return {fillRect(){},fillText(s){sign.push(s);}};}};
}};
const cases=[[2388,1,4,3],[2389,1,4,4],[2391,1,4,4],[2395,1,5,2],[2395,0,5,7],[2395,3,1,1]];
const close=(v,w)=>assert.ok(Math.abs(v-w)<.001,v+' vs '+w);
let panes=0,steps=0;
for(const id of new Set(cases.map(([id])=>id))){
  const b=models.find(q=>q.i===id),before=structuredClone(b),base=b.yg+.14,missing=new Set();
  const expected=[];
  for(const [,i,low,high] of cases.filter(row=>row[0]===id)){
    const k=id+'_'+i;
    assert.ok(atlas.facades[k]&&!(b.f[i]&1));
    const [x,z]=b.p[i],[u,v]=b.p[(i+1)%b.p.length],L=Math.hypot(u-x,v-z);
    const tx=(u-x)/L,tz=(v-z)/L;
    const ground=d=>dem.surfaceAt(x+tx*d,z+tz*d)-base;
    const plan=historicElevation(b,i)??bartokCounter62(b,i);
    const bays=squareBays(plan,b.h,L,ground);
    assert.equal(bays.filter(q=>!q.floor).length,low,k);
    assert.equal(bays.filter(q=>q.floor).length,high,k);
    if(k==='2391_1'||k==='2395_1'){
      const d=bays.find(q=>q.type==='door');
      close((d.l+d.r)/2,retailDoor(b,i));
      assert.equal(bays.filter(q=>q.type==='shop').length,b.i===2391?2:4);
      assert.equal(bays.filter(q=>q.type==='portal').length,b.i===2391?1:0);
    }
    const builder={addQuad(m,a,c,d,e){if(m==='sashPane')panes++;missing.add(signature(m,a,c,d,e));},
      addTri(m,a,c,d){missing.add(signature(m,a,c,d));}};
    buildElevation(builder,plan,id,[x,z],[tx,tz],[-tz,0,tx],L,base,b.h,ground);
    const detail=(key,...ps)=>{
      const coords=ps.map(([X,Y,Z])=>[(X-x)*tx+(Z-z)*tz,Y-base,(Z-z)*tx-(X-x)*tz]);
      for(const [d,h,depth] of coords){
        assert.ok(d>=-.001 && d<=L+.001,k+' out of bounds '+d);
        assert.ok(h>=-.1&&h<=b.h+.001);
        assert.ok(depth>=-.161&&depth<=1.15);
      }
      missing.add(signature(key,...ps));
    };
    const relief={addQuad(m,a,c,d,e){detail(m,a,c,d,e);},addTri(m,a,c,d){detail(m,a,c,d);}};
    renderBartokDetail62(b,i,relief,base,plan,ground,mats,{addOrientedBox(...args){expected.push(args);}});
    if([2388,2389].includes(id)){
      const q=bays[0];
      assert.equal(q.type,'portal');
      assert.ok(q.recess>=.6);
      close(q.b-ground((q.l+q.r)/2),id===2388?.38:.6);
      close(expected[0][2],(q.r-q.l)/2);
      close(expected[0][3],id===2388?.28:.565);
      steps++;
    }
  }
  let collision=0;
  const boxes=[];
  buildLoD3Buildings([b],dem,mats,{addQuad(m,a,c,d,e){missing.delete(signature(m,a,c,d,e));},
    addTri(m,a,c,d){missing.delete(signature(m,a,c,d));}},
    {addPolygon(p){assert.deepEqual(p,b.p);collision++;},addOrientedBox(...args){boxes.push(args);}},atlas);
  assert.equal(collision,1);
  assert.deepEqual(boxes,expected);
  assert.equal(missing.size,0,[...missing][0]);
  assert.deepEqual(b,before);
}
delete globalThis.document;
assert.deepEqual(sign,['ÁZIJSKÉ BISTRO','OVOCIE – ZELENINA','GYÜMÖLCS – ZÖLDSÉG','POTRAVINY','ÉLELMISZER']);
assert.equal(panes,44);
assert.equal(steps,2);
console.log({walls:cases.length,panes,steps,labels:sign.length});

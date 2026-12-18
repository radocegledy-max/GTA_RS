import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import * as THREE from 'three';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {renderOsvetaWall62} from '../src/engine/osveta62.js';
import {historicElevation} from '../src/engine/historicFronts.js';

const read=n=>JSON.parse(file(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const atlas=read('rs-scan-facades'),raw=structuredClone(models.find(b=>b.i===4733));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===4733),before=structuredClone(b),r=b.publicRoof51;
assert.deepEqual(b.p,raw.p);
assert.equal(b.h,10.53);
assert.equal(b.surveyRidge,14.49);
assert.equal(historicElevation(b,11).floors[1].openings.length,2);
assert.equal(historicElevation(b,0).floors[1].openings.length,5);
for(const i of [0,1,11])assert.ok(atlas.facades['4733_'+i]);
const close=(v,w,t=.001)=>assert.ok(Math.abs(v-w)<t,v+' vs '+w);
const height=(u,v)=>Math.max(r.floor,...r.wings.map(wing=>Math.min(...wing.map(([x,z,y])=>x*u+z*v+y))));
for(const [u,v,h] of [[8,0,8.08],[18,0,8.08],[8,4.55,11.84],[9,6.6,10.26],[9,12.1,7.74],
  [27.1,0,11.44],[27.1,9,13.2],[27.7,4.4,14.49]])close(height(u,v),h,.026);
for(const [i,[u,v]] of r.outer.entries()){
  const [a,d]=r.outer[(i+1)%r.outer.length];
  for(let k=0;k<=200;k++)assert.ok(height(u+(a-u)*k/200,v+(d-v)*k/200)>=r.wallLevels[i]-1e-6,i);
}
const signature=(key,...p)=>key+p.flat().map(n=>n.toFixed(5)).join(',');
let text='',signs=0,panes=0;
globalThis.document={createElement(type){
  assert.equal(type,'canvas');
  return {getContext(){return {fillRect(){},fillText(s){text+=s;}};}};
}};
for(const delta of [0,.5,-1.2]){
  const model={...b,h:b.h+delta},base=b.yg+.14,missing=new Set();
  for(let i=0;i<12;i++){
    const [x,z]=b.p[i],[u,v]=b.p[(i+1)%12],L=Math.hypot(u-x,v-z);
    const tx=(u-x)/L,tz=(v-z)/L;
    const windows=[];
    const builder={addTri(key,a,c,d){missing.add(signature(key,a,c,d));},addQuad(key,...args){
      const ps=args.slice(0,4);
      assert.ok(ps.flat().every(Number.isFinite));
      const d=ps.map(([X,,Z])=>(X-x)*tx+(Z-z)*tz);
      assert.ok(Math.min(...d)>=-.001 && Math.max(...d)<=L+.001,i+' '+d);
      assert.ok(Math.max(...ps.map(p=>p[1]))<=base+r.wallLevels[i]+delta+.001);
      if(key==='sashPane'){
        windows.push([(d[0]+d[1])/2,ps[0][1]-base]);
        if(!delta)panes++;
      }
      if(key==='osvetaLetters62')signs++;
      missing.add(signature(key,...ps));
    }};
    assert.ok(renderOsvetaWall62(model,i,builder,base,dem,mats));
    if(i===11){
      assert.equal(windows.length,10);
      assert.deepEqual(windows.filter(([x])=>x<22.26).map(([x])=>+x.toFixed(2)),[2.77,6.21,9.78,13.21,16.75,20.18]);
      assert.deepEqual(windows.filter(([,h])=>h>4.5).map(([x])=>+x.toFixed(2)),[24.59,29.76]);
      close(windows[6][1],dem.surfaceAt(x+tx*24.59,z+tz*24.59)-base-.025);
    }
    if(i===0)assert.equal(windows.length,10);
    if(i===1||i===10)assert.equal(windows.length,0);
  }
  let collision=0,peak=-Infinity;
  buildLoD3Buildings([model],dem,mats,{addQuad(m,a,c,d,e){missing.delete(signature(m,a,c,d,e));},
    addTri(m,a,c,d){missing.delete(signature(m,a,c,d));peak=Math.max(peak,a[1],c[1],d[1]);}},
    {addPolygon(p){assert.deepEqual(p,b.p);collision++;}},atlas);
  assert.equal(collision,1);
  close(peak,base+14.49+delta);
  assert.equal(missing.size,0,[...missing][0]);
}
delete globalThis.document;
assert.equal(text,'DOM OSVETY');
assert.equal(signs,3);
assert.deepEqual(b,before);
console.log({building:b.i,walls:12,panes,text,peak:b.surveyRidge});

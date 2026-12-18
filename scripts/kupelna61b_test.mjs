import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import assert from 'node:assert/strict';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {renderKupelna61b} from '../src/engine/kupelna61b.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const b=models.find(q=>q.i===2757),s=b.roof46;
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
const [[x,z],[a,c]]=b.p,dx=a-x,dz=c-z,L=Math.hypot(dx,dz);
const depth=([X,,Z])=>((Z-z)*dx-(X-x)*dz)/L;
const top=([,Y])=>Y-b.yg-.14;
let glass=0,gate=0,gables=0,boxes=0,collisions=0;
buildLoD3Buildings([b],dem,mats,{
  addPanel(){},
  addTri(k,A,B,C){
    if(k==='plasterClean'&&[A,B,C].every(p=>Math.abs(depth(p)+1.85)<.00001)){
      assert.ok(Math.abs(top(C)-6.0655)<.001);gables++;
    }
  },
  addQuad(k,A,B,C,D){
    const face=[A,B,C,D];
    if(k==='winGlassModern'&&face.every(p=>Math.abs(depth(p)+.147)<.00001))glass++;
    if(k==='plasterClean'&&face.every(p=>Math.abs(depth(p)-.456)<.00001)&&
      Math.abs(top(A)-.192)<.001&&Math.abs(top(C)-2.45)<.001)gate++;
  }
},{addPolygon(p){assert.deepEqual(p,b.p);collisions++;},
   addOrientedBox(X,Z,w,d,r){
    assert.ok(Math.abs(depth([X,0,Z])-.424)<.0001);
    assert.ok(Math.abs(w-L/2)<.0001&&Math.abs(Math.cos(r)-dx/L)<.0001);boxes++;
   }});
assert.deepEqual([glass,gate,gables,boxes,collisions],[2,4,1,1,1]);
assert.ok(s.rawAfter>2219&&s.within>322);
assert.equal(renderKupelna61b({...b,h:3.33},0,{},0),false);
assert.equal(renderKupelna61b(b,5,{},0),false);
console.log({glass,gate,gables,boxes,collisions});

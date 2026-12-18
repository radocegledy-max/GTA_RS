import {hasWestFront} from '../src/engine/westHomeFronts.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3} from 'three';
import {prepareWestHomeFronts, renderWestHomeGates,westHomeBays} from '../src/engine/westHomeFronts.js';
import {houseEntry,houseLayout} from '../src/engine/houseSurvey.js';
import {layout} from '../src/engine/facadePlan.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
import surveyed from '../src/data/house-openings.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const dem=new DemField(read('rimavska-sobota-dem'));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades');
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const before=models.map(b=>[b.i,b.c,b.h,b.yg,JSON.stringify(b.p)]);
prepareWestHomeFronts(models);
assert.deepEqual(models.map(b=>[b.i,b.c,b.h,b.yg,JSON.stringify(b.p)]),before);
const photos=new Set(atlas.photoKeys);
let windows=0,doors=0,gates=0,buildings=0,walls=0,blank=0,triangles=0;
for(const b of models) {
  if(!(b.sectionWindows && Object.keys(b.sectionWindows).some(edge=>hasWestFront(b.i,+edge)) && b.p[0][0]<-700 && !b.sectionEave))continue;
  assert.equal(b.c,'house');
  buildings++;
  for(const [edge,plan] of Object.entries(b.sectionWindows)){
    const i=+edge,key=b.i+'_'+i;
    if(!hasWestFront(b.i,i))continue;
    assert.ok(photos.has(key)&&!atlas.surveyViews?.[key]&&!surveyed[key],key);
    assert.ok(!(b.f?.[i]&1),key);
    const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length];
    const L=Math.hypot(a-x,c-z),base=b.yg+.14;
    const ground=u=>dem.surfaceAt(x+(a-x)*u/L,z+(c-z)*u/L)-base;
    const bays=houseLayout(b,i,L,ground);
    assert.deepEqual(layout(b,i,L,ground,true,plan[2]!=null),bays,key);
    assert.equal(bays.length,plan[1].length,key);
    walls++;windows+=bays.length;
    const door=houseEntry(b,i);
    if(door!=null) {
      doors++;
      assert.ok(L>=2.4 && door>.68 && door<L-.68 && b.h-ground(door)>2.01,key);
      assert.ok(bays.every(q=>q.l>door+.70||q.r<door-.70||q.b>ground(door)+2.36),key);
    } else if(!bays.length&&!b.westGates?.[i])blank++;
    let panels=0;
    const check=(p,q,r,n)=>{
      const P=new Vector3(...p),Q=new Vector3(...q),R=new Vector3(...r);
      assert.ok(Q.sub(P).cross(R.sub(P)).dot(new Vector3(...n))>1e-8,key);
      triangles++;
    };
    const builder={
      addPanel(mat,pos,uv,index,n){
        assert.equal(mat,'plasterClean');
        assert.equal(pos.length,4+4*(bays.length+b.westGates[i].length));
        for(let j=0;j<index.length;j+=3)check(...index.slice(j,j+3).map(k=>pos[k]),n);
        panels++;
      },
      addQuad(mat,p,q,r,s,u,v,w,t,n){check(p,q,r,n);check(p,r,s,n);},
    };
    const drawn=renderWestHomeGates(b,i,builder,base,dem);
    assert.equal(drawn,!!b.westGates?.[i],key);
    if(drawn) {
      assert.equal(panels,1,key);
      for(const {l,r,t} of b.westGates[i]){
        assert.ok(r-l>2 && t-ground((l+r)*.5)>1.65,key);
        gates++;
      }
    }
  }
}
const home=models.find(b=>b.i===6089);
const downstream={source:'model',l:13,r:14};
const controlled=westHomeBays(home,1,26.7,()=>0,[{source:'model',l:1,r:2},{source:'model',l:7,r:9},downstream]);
assert.equal(controlled[0].l,2.29);
assert.equal(controlled[0].source,'survey');
assert.equal(controlled[1],downstream);
assert.equal(controlled.length,2);
assert.ok(buildings>=50 && walls>=65 && gates>=24 && windows>=50 && doors>=7);
console.log({buildings,walls,windows,doors,gates,blank,triangles,partialSRF:[home.i]});

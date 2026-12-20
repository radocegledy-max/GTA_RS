// Confirm that the actual game triangles reproduce the proposed section
// heights and cover each eave footprint once, including after reloading.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import sections from '../src/data/house-roof-review.json' with {type:'json'};
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {prepareSurveyBase,useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),byId=new Map(models.map(b=>[b.i,b]));
const dem=new DemField(read('rimavska-sobota-dem'));
const inputs=[read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates')];
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const grid={addPolygon(){},addOrientedBox(){}};
const close=(a,b,id)=>assert.ok(Math.abs(a-b)<1e-5,id+' '+a+' vs '+b);
function area(outline){
  const [a,b]=outline[0];
  return Math.abs(outline.reduce((sum,[x,z],i)=>{
    const [u,v]=outline[(i+1)%outline.length];
    return sum+(x-a)*(v-b)-(z-b)*(u-a);
  },0)/2);
}

// Finer measured roofs keep these eaves but replace the coarse decks.
const revised={2770:7.2829,4979:7.681,2813:10.9673,3078:12.0814,4486:7.7651,4635:10.109};
const earlier=read('rs-buildings-3d').filter(b=>sections[b.i]);
prepareSurveyBase(earlier,...inputs);
for(let pass=0;pass<2;pass++){
  useMeasuredHeights(models,...inputs);
  for(const [id,s] of Object.entries(sections)){
    let b=byId.get(+id);
    if(b.cloudRoof90){
      assert.equal(b.cloudRoof90.previous,s.h,id);
      assert.equal(b.cloudRoof90.h,b.h,id);
      assert.equal(b.surveyRidge,b.cloudRoof90.crest,id);
      b=earlier.find(q=>q.i===+id);
    }
    assert.equal(b.c,'house',id);
    assert.ok(!b.zbgis&&!b.square,id);
    if(s.previous[2]!=='model') assert.equal(s.h,s.previous[0],id);
    assert.equal(b.h,s.h,id);
    close(b.h+b.rise,revised[id]??s.crest,id);
    assert.equal(b.surveyRidge,revised[id]??s.crest,id);
    if(revised[id])assert.equal((b.roof53??b.roof52??b.roof46).crest,revised[id],id);
    else assert.deepEqual(b.rf.k,[[s.deck,[]]],id);
    assert.ok(s.testCells>=32 && s.after+.29<s.before && s.after<.951,id);
  }
}

// Okružná 4744/23B has a high inner section and a lower extension.
// A perimeter-wide extrusion would erase the registered wall elevation.
const central=sections[1173];
assert.equal(central.h,2.89);
assert.equal(central.previous[2],'wall');
assert.ok(central.crest>7 && central.crest<9);
assert.ok(area(central.deck)>60 && area(central.deck)<100);
assert.ok(central.after<central.before/2);

let before=0,after=0,cells=0,triangles=0;
for(const [id,s] of Object.entries(sections)){
  const active=byId.get(+id);
  const b=active.cloudRoof90?earlier.find(q=>q.i===+id):active,base=b.yg+.14;
  let highest=-Infinity,covered=0;
  buildLoD3Buildings([{...b,s:null}],dem,mats,{
    addPanel(){},addQuad(){},
    addTri(key,a,b,c,u,v,w){
      if(!key.toLowerCase().includes('roof') || key==='roofSoffit') return;
      assert.ok([a,b,c,u,v,w].flat().every(Number.isFinite),id);
      covered+=area([a,b,c].map(([x,,z])=>[x,z]));
      highest=Math.max(highest,a[1],b[1],c[1]);
      triangles++;
    }
  },grid,null);
  close(highest-base,revised[id]??s.crest,id);
  if(id==='2770' || id==='4979'){
    // Survey vertices are stored to six decimals. Compare the rendered
    // projections to the triangle file at full precision and bound
    // the difference from the original polygon by 1 µm times perimeter.
    const {v,t}=b.roof46;
    close(covered,t.reduce((a,f)=>a+area(f.map(j=>v[j])),0),id);
    const perimeter=b.p.reduce((l,[x,z],i)=>{
      const [u,w]=b.p[(i+1)%b.p.length];
      return l+Math.hypot(u-x,w-z);
    },0);
    assert.ok(Math.abs(covered-area(b.p))<=perimeter*1e-6,id);
  }else close(covered,area(b.rf.e),id);
  before+=s.before*s.testCells;
  after+=s.after*s.testCells;
  cells+=s.testCells;
}
assert.ok(cells>0 && after<before*.75);
console.log({roofs:Object.keys(sections).length,triangles,cells,
  meanErrorBefore:before/cells,meanErrorAfter:after/cells});

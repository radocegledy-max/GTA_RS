import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepareCentreFronts55,renderWorkshop55} from '../src/engine/centreFronts55.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {houseEntry,houseLayout} from '../src/engine/houseSurvey.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=structuredClone(models);
const dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
const before=structuredClone(models);
prepareCentreFronts55(models);
assert.deepEqual(models,before);
for(const id of [2734,2786,2843]){
  const b=models.find(m=>m.i===id),old=raw.find(m=>m.i===id);
  assert.deepEqual(b.p,old.p);
  const base=b.yg+.14;
  let collisions=0,panes=0,attic=0,high=-Infinity,stack=0;
  const collect=pts=>{
    assert.ok(pts.flat().every(Number.isFinite));
    for(const [,y] of pts)high=Math.max(high,y-base);
  };
  buildLoD3Buildings([b],dem,mats,{
    addPanel(key,p){collect(p);},
    addTri(key,a,c,d){collect([a,c,d]);},
    addQuad(key,a,c,d,e){
      const ps=[a,c,d,e];
      collect(ps);
      if(key==='winGlassModern'){
        panes++;
        if(a[1]-base>4.5)attic++;
      }
      if(id===2786 && ps.every(p=>Math.abs(p[1]-base-11.2)<.01)){
        const len=(v,w)=>Math.hypot(v[0]-w[0],v[2]-w[2]);
        assert.ok(Math.abs(len(a,c)*len(c,d)-1.21*2.33)<.001);
        stack++;
      }
    },
  },{addPolygon(outline){assert.deepEqual(outline,id===2786?
    [b.p[0],[269.296397,396.876682],[263.606099,393.592567],b.p[11]]:b.p);collisions++;}});
  assert.equal(collisions,1,id);
  if(id===2786){
    assert.equal(b.h,5.18);
    assert.equal(stack,1);
    assert.equal(panes,6);
    assert.ok(Math.abs(high-11.2)<.01);
    for(const [edge,n] of [[0,3],[1,2]]){
      let panels=0;
      assert.ok(renderWorkshop55(b,edge,{
        addQuad(){},
        addPanel(k,p,uv,ix){
          panels++;
          assert.equal(p.length,4+n*4);
          const area=(a,c,d)=>new THREE.Triangle(...[a,c,d].map(v=>new THREE.Vector3(...v))).getArea();
          let expected=0,actual=0;
          for(let j=0;j<p.length;j+=4){
            const size=area(p[j],p[j+1],p[j+2])+area(p[j],p[j+2],p[j+3]);
            expected+=j?-size:size;
          }
          for(let j=0;j<ix.length;j+=3)actual+=area(p[ix[j]],p[ix[j+1]],p[ix[j+2]]);
          assert.ok(Math.abs(actual-expected)<.0001);
        }
      },base,dem));
      assert.equal(panels,1);
    }
    for(const delta of [{h:6},{p:[...old.p.slice(1),old.p[0]]},{square:true},{c:'house'}]){
      const edited={...old,...delta};
      prepareCentreFronts55([edited]);
      assert.equal(edited.workshop55,undefined);
    }
  }else if(id===2734){
    const bays=houseLayout(b,9,13.16,()=>0);
    assert.equal(bays.length,10);
    assert.equal(bays.filter(q=>q.b>4).length,6);
    assert.equal(houseEntry(b,9),null);
    const edited={...b,p:[...b.p.slice(1),b.p[0]],sectionWindows:undefined};
    prepareCentreFronts55([edited]);
    assert.equal(edited.sectionWindows,undefined);
  }else{
    assert.equal(attic,1);
    assert.equal(houseLayout(b,5,10.05,()=>0).length,2);
  }
}
console.log('Centre 55: Tržná, Dukel. hrdinov, 2845 workshop and stack OK');

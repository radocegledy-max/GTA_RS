import {renderWorkshop53} from '../src/engine/workshop53.js';
import {renderServices48} from '../src/engine/services48.js';
import * as THREE from 'three';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import assert from 'node:assert/strict';
import {readFileSync as file} from 'node:fs';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
import {measuredFrontKeys,renderMeasuredFront} from '../src/engine/measuredFronts.js';
const read=n=>JSON.parse(file(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const survey=read('rs-scan-facades');
useMeasuredHeights(models,read('rs-bu'),survey.facades,read('rs-height-estimates'));
let panes=0,doors=0,gates=0;
const ids=new Set(), expectedPanels=new Set();
for(const key of measuredFrontKeys){
  const [id,i]=key.split('_').map(Number);
  const b=models.find(q=>q.i===id);
  ids.add(id);
  const before=structuredClone(b);
  const builder={addQuad(k,...p){
    assert.ok(p.slice(0,4).flat().every(Number.isFinite));
    panes+=+(k==='winGlassModern');doors+=+(k==='shopGlass');gates+=+(k==='garageWall');
  },addPanel(k,p,uv,index){
    if(key==='5149_2'){
      // Re-register the same loading bay with the newly measured lintel.
      let checked=false;
      assert.ok(renderWorkshop53(b,i,{addQuad(){},addPanel(k,pts){
        assert.equal(pts.length,p.length);
        const top=points=>Math.max(...points.slice(4).map(q=>q[1]))-b.yg-.14;
        assert.ok(Math.abs(top(pts)-5.25)<.001);
        assert.ok(Math.abs(top(p)-4.43)<.001);
        for(let j=4;j<pts.length;j++)
          assert.ok(Math.hypot(pts[j][0]-p[j][0],pts[j][2]-p[j][2])<.02);
        expectedPanels.add(JSON.stringify(pts));
        checked=true;
      }},b.yg+.14,dem));
      assert.ok(checked);
    }else if(key!=='3036_4')expectedPanels.add(JSON.stringify(p));
    else {
      // The new loading shelter adds a door below the two original windows.
      // Compare both surveyed cuts and require the extra opening in the game.
      const probe={addQuad(){},addPanel(k,pts){
        assert.equal(pts.length,p.length+4);
        assert.deepEqual(pts.slice(4,12),p.slice(4,12));
        expectedPanels.add(JSON.stringify(pts));
      }};
      assert.ok(renderServices48(b,i,probe,b.yg+.14,dem));
    }
    const area=([u,y,v],[a,h,c],[r,t,s])=>Math.hypot((a-u)*(t-y)-(r-u)*(h-y),(c-v)*(t-y)-(s-v)*(h-y))/2;
    let expected=0,actual=0;
    for(let j=0;j<p.length;j+=4){
      const size=area(p[j],p[j+1],p[j+2])+area(p[j+2],p[j+3],p[j]);
      assert.ok(size>0,key);
      expected+=j?-size:size;
    }
    for(let j=0;j<index.length;j+=3)actual+=area(p[index[j]],p[index[j+1]],p[index[j+2]]);
    assert.ok(Math.abs(expected-actual)<1e-4,key+' masonry '+expected+' vs '+actual);

    assert.ok(p.flat().every(Number.isFinite));
  }};
  assert.ok(renderMeasuredFront(b,i,builder,b.yg+.14,dem),key);
  assert.deepEqual(b,before);
}
console.log({buildings:ids.size,walls:measuredFrontKeys.length,panes,doors,gates});
assert.deepEqual([ids.size,measuredFrontKeys.length,panes,doors,gates],[44,63,758,18,26]);

// Check the production branch too. A custom landmark, a registered image
// or a survey override must not silently bypass a previously tested facade.
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const collisions=new Set();
for(const b of models.filter(q=>ids.has(q.i))){
  buildLoD3Buildings([b],dem,mats,{
    addPanel(k,p){expectedPanels.delete(JSON.stringify(p));},
    addQuad(){},addTri(){},
  },{addPolygon(p){if(p===b.p)collisions.add(b.i);}},survey);
}
assert.equal(expectedPanels.size,0);
assert.deepEqual(collisions,ids);

import {renderDelivery63} from '../src/engine/delivery63.js';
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
    }else if(key==='4206_6'){
      // Re-register the front against both observed corners. The last
      // four-light window was outside the previous wall-relative crop.
      let checked=false,lights=0;
      assert.ok(renderDelivery63(b,i,{
        addQuad(k){if(k==='winGlassModern')lights++;},
        addPanel(k,pts){
          assert.equal(p.length,28);
          assert.equal(pts.length,p.length+4);
          const u=([x,,z])=>Math.hypot(x-pts[0][0],z-pts[0][2]);
          const oldCentre=(u(p[24])+u(p[26]))/2;
          const centre=(u(pts[28])+u(pts[30]))/2;
          assert.ok(Math.abs(oldCentre-9.23)<.001);
          assert.ok(Math.abs(centre-6.553)<.005);
          assert.ok(Math.abs(pts[30][1]-b.yg-.14-3.85)<.001);
          for(let j=4;j<28;j+=4){
            assert.ok(u(pts[j+2])-u(pts[j])>2.95);
            if(j>4)assert.ok(u(pts[j])-u(pts[j-2])>.8);
          }
          expectedPanels.add(JSON.stringify(pts));
          checked=true;
        }
      },b.yg+.14,dem));
      assert.ok(checked);
      assert.equal(lights,24);
    }else if(key==='2105_2'){
      // The surveyed hall uses one solid quad for this end now. It
      // still spans the complete measured edge, up to the new fascia.
      assert.equal(p.length,4);
      const [x,z]=b.p[2],[u,v]=b.p[3],base=b.yg+.14;
      assert.ok(Math.abs(Math.hypot(u-x,v-z)-Math.hypot(p[1][0]-p[0][0],p[1][2]-p[0][2]))<.01);
      const points=[[x,base-3,z],[u,base-3,v],[u,base+8.48,v],[x,base+8.48,z]];
      expectedPanels.add(JSON.stringify(points.flat().map(n=>n.toFixed(5))));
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
assert.deepEqual([ids.size,measuredFrontKeys.length,panes,doors,gates],[44,64,774,21,26]);

// Check the production branch too. A custom landmark, a registered image
// or a survey override must not silently bypass a previously tested facade.
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const collisions=new Set();
for(const b of models.filter(q=>ids.has(q.i))){
  buildLoD3Buildings([b],dem,mats,{
    addPanel(k,p){expectedPanels.delete(JSON.stringify(p));},
    addQuad(k,a,c,d,e){
      if(b.i===2105&&k==='plasterClean')
        expectedPanels.delete(JSON.stringify([a,c,d,e].flat().map(n=>n.toFixed(5))));
    },addTri(){},
  },{addPolygon(p){if(p===b.p)collisions.add(b.i);}},survey);
}
assert.equal(expectedPanels.size,0);
assert.deepEqual(collisions,ids);

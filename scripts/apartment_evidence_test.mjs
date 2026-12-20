import assert from 'node:assert/strict';
import {test} from 'node:test';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import * as THREE from 'three';
import {readFileSync} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {fitFronts} from '../src/engine/photoGeometry.js';
import {blockInfo,apartmentLayout} from '../src/engine/blockLayout.js';
import {prepareApartmentEvidence} from '../src/engine/apartmentEvidence.js';

const read = name => JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const dem = new DemField(read('rimavska-sobota-dem'));
const models = read('rs-buildings-3d'), atlas = read('rs-scan-facades');
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
fitFronts(models,atlas,()=>{});
const blocks = models.filter(b => b.c==='cinziak' || b.c==='tower');
const photos = new Set(atlas.photoKeys);
const checked = b => Object.values(b.series?.edges ?? {}).some(e => e.surveyKey);

test('Each surveyed elevation has a registered source and a complete aligned stack',()=>{
  let pictures=0, scans=0;
  for (const b of blocks.filter(checked)) {
    const {floors,edges} = blockInfo(b);
    for(const {ref,i,blind,party} of edges) {
      if(!ref?.surveyKey) continue;
      const key=b.i+'_'+i;
      assert.equal(ref.surveyKey,key);
      if(key==='2607_2'){
        // Nová 1 has a calibrated XGRIDS camera crop in the review
        // gallery. Its only vertical pair must lie inside that crop.
        const projection=JSON.parse(readFileSync(new URL('../src/data/wall-reviews.json',import.meta.url)))[key];
        assert.equal(projection.image,'1776946172.477950.jpg');
        assert.ok(projection.eye.every(Number.isFinite));
        const [x,z]=b.p[i],[u,v]=b.p[(i+1)%b.p.length],len=Math.hypot(u-x,v-z);
        assert.ok(projection.left*len<3.85-.68&&projection.right*len>3.85+.68);
        assert.ok(projection.base<2.31&&projection.top>6.8);
        const jpg=readFileSync(new URL('../public/textures/wall-reviews/'+key+'.jpg',import.meta.url));
        assert.equal(jpg.readUInt16BE(),0xffd8);
        assert.equal(jpg.readUInt16BE(jpg.length-2),0xffd9);
      }else{
        const rect=atlas.facades[key];
        assert.ok(rect && atlas.atlases[rect[0]] && rect[3]>rect[1] && rect[4]>rect[2],key);
        if(photos.has(key)) pictures++;
        else scans++;
      }
      assert.ok(!blind&&!party,key+' blocked');
      const openings=apartmentLayout(b,i,()=>0).filter(c=>!c.cellar);
      assert.equal(openings.length,ref.windows.length*floors,key);
      for(const cell of openings) {
        const [x,width]=ref.windows[cell.axis];
        assert.ok(Math.abs((cell.l+cell.r)/2-x)<1e-6,key+' centre');
        assert.ok(cell.r-cell.l<=width+1e-6,key+' width');
        if(cell.row>0) assert.equal(cell.balcony,ref.balconies.includes(cell.axis),key+' deck');
      }
    }
  }
  assert.ok(pictures>=107 && scans>=135);
  assert.ok(blocks.filter(checked).length>=67);
});

test('Individual gables, approach walls and balcony sides remain distinct',()=>{
  const top=(id,i)=>{
    const b=blocks.find(b=>b.i===id);
    return apartmentLayout(b,i,()=>0).filter(c=>c.row===blockInfo(b).floors-1)
      .map(c=>c.balcony?'B':'W').join('');
  };
  assert.equal(top(2203,1),'BW');
  assert.equal(top(2203,10),'WB');
  assert.equal(top(2203,17),'WBBW');
  assert.equal(top(2203,42),'WWWWWWWWWW');
  assert.equal(top(4045,22),'WBBW');
  assert.equal(top(4885,9),'B');
  assert.equal(top(4885,21),'WWWW');
  assert.equal(top(2384,10),'W');
  assert.equal(top(2384,30),'W');
  assert.equal(top(2484,20),'');
  assert.equal(top(2484,19),'WW');
  assert.equal(top(2616,7),'W');
  assert.equal(top(1052,6),'BWWB');
});

test('Reapplying the profiles preserves footprint, vertical datum and unrelated series data',()=>{
  const copy=structuredClone(blocks.filter(checked));
  const before=structuredClone(copy);
  prepareApartmentEvidence(copy);
  assert.deepEqual(copy,before);
});

const area = ring => Math.abs(ring.reduce((sum,[x,z],i)=>{
  const [u,v]=ring[(i+1)%ring.length];
  return sum+x*v-z*u;
},0))/2;
test('Roof-only structures do not become floors, and low wings tile the parent footprint',()=>{
  const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
  for(const [id,floors,top,sections] of [
    [2202,3,15.26,1],[2383,2,12.99,1],[2587,6,24.01,1],[2796,4,12.98,3],
    [3128,4,20.92,1],[4093,4,15.8,2],[5065,5,18.91,1]
  ]){
    const b=blocks.find(b=>b.i===id);
    const parts=b.surveyWings??[b];
    assert.equal(parts.length,sections);
    const near=(a,b)=>assert.ok(Math.abs(a-b)<.00001,id+' '+a+' vs '+b);
    near(parts.reduce((sum,p)=>sum+area(p.p),0),area(b.p));
    assert.equal(blockInfo(b).floors,floors);
    assert.deepEqual(parts.map(p=>blockInfo(p).floors),[floors,...Array(sections-1).fill(1)]);
    const footprints=new Set();
    let max=-Infinity;
    const point=p=>{
      assert.ok(p.every(Number.isFinite));
      max=Math.max(max,p[1]);
    };
    buildLoD3Buildings([b],dem,mats,{
      addPanel(key,p){p.forEach(point)},
      addQuad(key,...p){p.slice(0,4).forEach(point)},
      addTri(key,...p){p.slice(0,3).forEach(point)}
    },{
      addPolygon(p){footprints.add(p)},
      addOrientedBox(){}
    },null);
    for(const part of parts)assert.ok(footprints.has(part.p),id+' no collision footprint');
    if(id===2202)near(b.surveyRidge,14.48);
    near(max-b.yg-.14,top);
  }
});

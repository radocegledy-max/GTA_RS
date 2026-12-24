// City-wide corrections from the state airborne scan and the 2024 photo.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DemField} from '../src/engine/dem.js';
import {useAerialGround,aerialDelta,deckLevel} from '../src/engine/aerialGround.js';
import {useAerialBuildings} from '../src/engine/aerialBuildings.js';
import {addRailways} from '../src/engine/railway.js';
import {renderAerialStructures} from '../src/engine/aerialStructures.js';
import earcut from 'earcut';
import grade from '../src/data/aerial-ground.json' with {type:'json'};
import roofs from '../src/data/aerial-buildings.json' with {type:'json'};
import extra from '../src/data/aerial-structures.json' with {type:'json'};
import trees from '../src/data/aerial-trees.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL(`../public/data/${n}.json`,import.meta.url)));
const osm=read('rimavska-sobota-osm'),dem=new DemField(read('rimavska-sobota-dem')),models=read('rs-buildings-3d');

// Before the switch nothing moves and no bridge deck applies.
const [bx,bz,by]=grade.decks.find(d=>d.road===824).p[20];
assert.equal(deckLevel(dem,bx,bz),null);
const before=dem.heightAt(bx,bz);
assert.equal(useAerialGround(dem,models),true);
assert.equal(useAerialGround(dem,models),false);
assert.ok(Math.abs(dem.heightAt(bx,bz)-before-aerialDelta(bx,bz))<1e-6);

// Continuous between coarse and fine cells.
assert.equal(grade.fine.cm.length,grade.fine.cells.length*25);
for(let k=0;k<4000;k++){
  const i=1+(k*7919)%(grade.cols-2),j=1+(k*104729)%(grade.rows-2);
  const x=grade.x0+i*grade.step,z=grade.z0+(j+.37)*grade.step,e=1e-5;
  assert.ok(Math.abs(aerialDelta(x-e,z)-aerialDelta(x+e,z))<.02,`seam ${x},${z}`);
  assert.ok(Math.abs(aerialDelta(z===0?0:x+3,grade.z0+j*grade.step-e)-aerialDelta(x+3,grade.z0+j*grade.step+e))<.02);
}

// Both road bridges clear the railway; the deck joins the street.
for(const road of [810,824]){
  const {p}=grade.decks.find(d=>d.road===road);
  assert.ok(Math.max(...p.map(([x,z])=>deckLevel(dem,x,z).y-dem.heightAt(x,z)))>5);
  for(const [x,z] of [p[0],p.at(-1)])assert.ok(Math.abs(deckLevel(dem,x,z).y-dem.heightAt(x,z))<.01);
}

// Four level footbridges on the cycle route, well above the stream.
import {addCycleBridges,addCycleLine,cycleBridges,cycleStyle} from '../src/engine/cyclePath.js';
for(const {from,to} of cycleBridges){
  const mid=[(from[0]+to[0])/2,(from[1]+to[1])/2],a=deckLevel(dem,...from),m=deckLevel(dem,...mid),b=deckLevel(dem,...to);
  assert.ok(Math.abs(m.y-(a.y+b.y)/2)<.25&&m.y-dem.heightAt(...mid)>.7,`${from}`);
}
let bridgeFaces=0;
assert.equal(addCycleBridges({addQuad(k,...q){assert.ok(q.slice(0,4).flat().every(Number.isFinite));bridgeFaces++;}},dem),4);
let dashes=0;
addCycleLine({addQuad(){dashes++;}},[[0,0,-1],[30,0,-1]],[[0,0,1],[30,0,1]],cycleStyle(6),0);
assert.equal(dashes,10);

// Rails keep the standard gauge and never bury under the ground.
const top=[];
addRailways(osm.railways,{addQuad(key,a,b,c,d,...r){for(const q of [a,b,c,d])assert.ok(q.every(Number.isFinite));if(key==='plasterClean'&&r[5]?.length&&r[4][1]===1)top.push([a,d]);}},dem,()=>true);
assert.ok(top.length>5000);
for(const [a] of top.filter((_,i)=>i%97===0))assert.ok(a[1]>dem.heightAt(a[0],a[2])-.05);

import {addOutbuildings} from '../src/engine/outbuildings.js';
addOutbuildings(models,osm.buildings,dem);
const ids=new Set(models.map(b=>b.i));
useAerialBuildings(models);
for(const i of roofs.gone)assert.ok(ids.has(i)&&!models.some(b=>b.i===i));
for(const b of models){
  assert.ok(Number.isFinite(b.h)&&b.h>=0,b.i);
  for(const w of b.aerial?[]:b.surveyWings??[])if(w.aerial){
    assert.ok(w.h>.9&&w.h<70,`${b.i} ${w.h}`);
    for(const t of w.aerialRoof?.t??[])assert.ok(t.every(n=>n<w.aerialRoof.v.length));
  }
}
// The elevator tower over the hall 4143.
assert.ok(Math.max(...models.find(b=>b.i===4143).surveyWings.map(w=>w.h))>24);

let faces=0;const finite=(...q)=>{faces++;for(const p of q)assert.ok(p.every(Number.isFinite));};
renderAerialStructures({addTri:(k,a,b,c)=>finite(a,b,c),addQuad:(k,a,b,c,d)=>finite(a,b,c,d)},dem,{},{addPolygon(){}},
  p=>({allPts:p,indices:earcut(p.flat())}));
assert.ok(faces>4000&&extra.shells.length>800&&extra.silos.length===15&&extra.galleries.length===2);
const flat=Array.isArray(trees)?trees:Object.values(trees).find(v=>Array.isArray(v)&&v.length>1e5);
assert.equal(flat.length%4,0);

// Advertising panels may be lowered to a real wall, never removed.
assert.equal(read('rs-ad-surfaces90').length,100);
console.log('Aerial city:',models.length,'models',grade.fine.cells.length,'fine cells',top.length,'rail pieces',faces,'faces');

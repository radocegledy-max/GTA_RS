import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import plans from '../src/data/sobotka-homes.json' with {type:'json'};
import access from '../src/data/sobotka-access.json' with {type:'json'};
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {addSobotka} from '../src/engine/sobotka.js';
import {sobotkaBays} from '../src/engine/sobotkaHomes.js';
import {DemField} from '../src/engine/dem.js';

const read=name=>JSON.parse(readFileSync(new URL('../public/data/'+name+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),raw=read('rimavska-sobota-osm').buildings;
const dem=new DemField(read('rimavska-sobota-dem'));
const survey=read('rs-bu');
addSobotka(models,raw,dem);
const sources=models.filter(b=>b.west && plans[b.i]);
assert.equal(sources.length,265);
assert.equal(sources.filter(b=>plans[b.i].colourSource==='zbgis-west').length,86);
assert.equal(sources.filter(b=>plans[b.i].gable).length,24);
// Check the source before applying runtime overrides to individual sites.
for (const id of [6107,6112,6126,6136,6263,6400,6485]) {
  const plan=plans[id];
  assert.ok(plan.faces?.length===4 && !plan.gable && !plan.flat,id);
}
for (const id of [6117,6194,6267,6279,6317,6320,6377,6430,6451]) {
  const plan=plans[id];
  assert.ok(plan.flat && !plan.faces && plan.material==='roofFlatWhite',id);
}
for (const id of [6114,6116,6143,6174,6175,6329,6400,6423,6427,6465]) {
  assert.equal(plans[id].material,'roofSlate',id);
}
const extension=models.find(b=>b.i===6060);
assert.equal(extension.c,'garage');
assert.deepEqual(extension.gateCounts,{2:3});
useMeasuredHeights(models,survey,{});
// Dedicated hall, tank and open-ring renderers have their own coverage tests.
const custom=sources.filter(b=>b.sobotkaUtility || b.sobotkaWork || [6360,6389].includes(b.i));
assert.deepEqual(custom.map(b=>b.i),[6082,6092,6120,6211,6219,6360,6389,6481,6511]);
const homes=sources.filter(b=>!custom.includes(b));
assert.deepEqual(homes.filter(b=>b.c==='ancillary').map(b=>b.i),
  [6087,6160,6196,6236,6252,6327,6408,6409,6422]);
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const row=buildLoD3Buildings([extension],dem,mats,
  {addPanel(){},addTri(){},addQuad(){}},{addPolygon(){}});
assert.equal(row.children.filter(m=>m.material?.name.startsWith('gateSteel'))
  .reduce((n,m)=>n+m.count,0),3);
function area(p){
  const [a,b]=p[0];
  return Math.abs(p.reduce((sum,[x,z],i)=>{
    const [u,v]=p[(i+1)%p.length];
    return sum+(x-a)*(v-b)-(z-b)*(u-a);
  },0)/2);
}

let triangles=0, measured=0, doors=0, samples=0, registered=0, gables=0, utility=0, blocked=0;
const shallow=[],cleared=[];
for(const b of homes) {
  const plan=plans[b.i];
  if([6164,6287,6344,6415].includes(b.i)){
    // On these roofs the ridge runs across the short axis.
    const j=plan.gableEdge;
    const edge=k=>Math.hypot(...b.p[k].map((x,i)=>x-b.p[k+1][i]));
    assert.ok(plan.gable && edge(j)>edge(1-j),b.i);
  }
  if(plan.contrast){
    assert.ok(plan.gable && plan.contrast.length===3);
    assert.ok(plan.contrast.every(x=>Math.abs(x)>=22 && x*plan.contrast[0]>0));
    const [a,c,d]=b.p;
    const len=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
    assert.equal(plan.gableEdge,len(a,c)<len(c,d)?0:1);
    gables++;
  }
  if(b.westRise){
    assert.ok(b.calibrated && b.h>=2.84);
    shallow.push(b.i);
  }
  const site=access[b.i];
  if(site?.axes) {
    assert.deepEqual(b.homeDoors,site.axes);
    registered+=Object.values(site.axes).flat().length;
  }
  if(site?.ancillary)utility++;
  for(const [edge,spans] of Object.entries(site?.blocked??{})){
    const [l,r]=spans[0];
    assert.deepEqual(sobotkaBays(b,edge,[{l,r,source:'model'},{l,r,source:'survey'}]),
      [{l,r,source:'survey'}]);
    blocked++;
  }
  if([6122,6291,6370,6429,6468,6384,6251,6403].includes(b.i))assert.equal(b.rf.m,'flat');
  let highest=-Infinity,covered=0,hit=0;
  const roofColors=new Set();
  const panels=[];
  const group=buildLoD3Buildings([b],dem,mats,{
    addPanel(){},addQuad(key,a,c,d,e,u0,u1,u2,u3,n,rgb){
      if(b.i===6089 && key==='plasterClean' && rgb?.[0]===.024)panels.push([a,c,d,e]);
      if(key==='trimWhite') highest=Math.max(highest,d[1],e[1]);
    },
    addTri(key,a,c,d,u,v,w,n,rgb){
      if(!key.toLowerCase().includes('roof') || key==='roofSoffit') return;
      assert.ok([a,c,d,u,v,w].flat().every(Number.isFinite),b.i);
      covered+=area([a,c,d].map(([x,,z])=>[x,z]));
      highest=Math.max(highest,a[1],c[1],d[1]);
      if(plan.rgb) {
        assert.ok(rgb && rgb.every(t=>t>0 && Number.isFinite(t)),b.i);
        roofColors.add(rgb.join(','));
      }
      triangles++;
    }
  },{addPolygon(p){assert.deepEqual(p,b.p);hit++}});
  if([6062,6324,6422,6425].includes(b.i)){
    // Retain original BU plans and heights. The more recent ortho
    // shows open ground at these sites, including the former wall lines.
    assert.equal(hit,0,b.i);
    assert.equal(covered,0,b.i);
    group.traverse(m=>assert.ok(m.isGroup && !m.geometry,b.i));
    if(b.i===6324||b.i===6422){
      assert.equal(survey[b.i].h,5);
      assert.ok(b.calibrated && b.westRise && !b.homeDoors);
    }else{
      assert.ok(!survey[b.i] && !b.calibrated);
      if(b.i===6062)assert.deepEqual(site.axes,{2:[3]});
    }
    cleared.push(b.i);
    continue;
  }
  assert.equal(hit,1,b.i);
  if(b.c==='ancillary'){
    assert.ok(site.ancillary && !site.axes,b.i);
    assert.deepEqual(b.houseEntry,[],b.i);
    assert.ok(!group.children.some(m=>m.material?.name==='shopDoorArch'),b.i);
  }
  if(b.i===6089){
    assert.deepEqual(b.estimate,{source:'scan',h:3.34});
    assert.ok(!b.calibrated && b.westRise==null);
    assert.equal(b.surveyRidge,5.85);
    assert.ok(Math.abs(highest-b.yg-.14-b.surveyRidge)<.001);
    // No panel should cross the ridge, penetrate the roof or protrude past an eave.
    const [x,z]=b.p[2], [ex,ez]=b.p[1];
    const length=Math.hypot(ex-x,ez-z);
    const across=([px,py,pz])=>((pz-z)*(ex-x)-(px-x)*(ez-z))/length;
    assert.equal(panels.length,26);
    assert.equal(panels.filter(p=>across(p[0])<5.41).length,12);
    for(const panel of panels)for(const p of panel){
      const along=((p[0]-x)*(ex-x)+(p[2]-z)*(ez-z))/length;
      const v=across(p);
      assert.ok(along>12 && along<length && v>0 && v<10.82);
      assert.equal(v<5.41,across(panel[0])<5.41);
      const surface=b.yg+.14+b.h+b.rise*(1-Math.abs(2*v/10.82-1));
      assert.ok(p[1]-surface>.05 && p[1]-surface<.09 && p[1]<highest);
    }
  }
  if(b.i===6209){
    const rise=highest-b.yg-.14-b.h;
    assert.ok(Math.abs(rise/5.819-.422)<.002);
    assert.ok(!b.surveyRidge && !b.estimate && !b.calibrated);
  }
  if(site?.ancillary)assert.ok(!group.children.some(m=>m.material?.name==='winGlassModern'));
  const target=area(b.rf.e||b.p);
  assert.ok(Math.abs(covered-target)<.003,b.i+' '+covered+' / '+target);
  if(plan.rgb) samples++;
  if(b.calibrated) {
    const total=highest-b.y0-.14;
    assert.ok(Math.abs(total-survey[b.i].h)<.01,b.i+' '+total+' / '+survey[b.i].h);
    measured++;
  }
  if(b.homeDoors) {
    const entries=group.children.find(c=>c.material?.name==='shopDoorArch')?.count;
    assert.equal(entries,Object.values(b.homeDoors).flat().length,b.i);
    if(plan.sections) assert.ok(roofColors.size>1,b.i);
    const doorsMesh=group.children.find(c=>c.material?.name==='shopDoorArch');
    const matrix=new THREE.Matrix4();
    const positions=[];
    for (let j=0;j<entries;j++) {
      doorsMesh.getMatrixAt(j,matrix);
      positions.push([matrix.elements[12],matrix.elements[14]]);
    }
    for (const [edge,axes] of Object.entries(b.homeDoors)) {
      const [x,z]=b.p[+edge], [a,c]=b.p[(+edge+1)%b.p.length];
      const length=Math.hypot(a-x,c-z);
      for (const u of axes) assert.ok(positions.some(([px,pz])=>
        Math.hypot(px-x-u*(a-x)/length,pz-z-u*(c-z)/length)<.06),b.i);
    }
    doors+=entries;
  }
}
assert.equal(doors,115); // Includes the inferred axis of the open path at #6141.
assert.equal(measured,53);
assert.deepEqual(cleared,[6062,6324,6422,6425]);
assert.equal(measured+cleared.filter(i=>survey[i]).length,55);
assert.equal(registered,79);
assert.equal(utility,16);
assert.equal(blocked,24);
assert.equal(gables,7);
assert.deepEqual(shallow,[6064,6069,6324,6408,6422]);
console.log({sources:sources.length,custom:custom.length,homes:homes.length,triangles,measured,doors,samples,registered,gables,utility,blocked,shallow});

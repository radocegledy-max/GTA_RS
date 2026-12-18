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
const homes=models.filter(b=>b.west && b.c==='house');
assert.equal(homes.length,265);
const extension=models.find(b=>b.i===6060);
assert.equal(extension.c,'garage');
assert.deepEqual(extension.gateCounts,{2:3});
useMeasuredHeights(models,survey,{});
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
const shallow=[];
for(const b of homes) {
  const plan=plans[b.i];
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
  const group=buildLoD3Buildings([b],dem,mats,{
    addPanel(){},addQuad(key,a,c,d,e){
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
  assert.equal(hit,1,b.i);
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
assert.equal(doors,116);
assert.equal(measured,57);
assert.equal(registered,80);
assert.equal(utility,16);
assert.equal(blocked,24);
assert.equal(gables,15);
assert.deepEqual(shallow,[6064,6069,6089,6194,6324,6408,6422]);
console.log({homes:homes.length,triangles,measured,doors,samples,registered,gables,utility,blocked,shallow});

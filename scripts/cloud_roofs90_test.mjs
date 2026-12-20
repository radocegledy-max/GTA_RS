import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial} from 'three';
import sections from '../src/data/cloud-roofs90.json' with {type:'json'};
import {prepareCloudRoofs90} from '../src/engine/cloudRoofs90.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({},{get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const rawModels=read('rs-buildings-3d');
const area=p=>Math.abs(p.reduce((s,[x,z],j)=>{const [u,v]=p[(j+1)%p.length];return s+x*v-z*u;},0)/2);

const ids=Object.keys(sections).map(Number);
assert.equal(ids.length,177);
// Pivovarská has a measured open canopy with its own planes and columns.
assert.ok(!ids.includes(5340) && models.find(b=>b.i===5340).yard92);
const mesh={};
for(const i of ids){
  const b=models.find(q=>q.i===i),s=sections[i],base=b.yg+.14;
  assert.ok(b.cloudRoof90===s && b.sectionEave===s.h && b.h===s.h,String(i));
  assert.equal(b.estimate?.source,'scan',String(i));
  assert.equal(b.surveyRidge,s.crest,String(i));
  assert.ok(Math.abs((b.h+b.rise)-s.crest)<1e-4,String(i));

  // Verify stale footprint guard rejects displaced cadastre polygons
  const stale=rawModels.find(q=>q.i===i);
  stale.h=s.previous;
  stale.p[0][0]+=.25;
  prepareCloudRoofs90([stale]);
  assert.ok(!stale.cloudRoof90,String(i)+' stale guard');

  const rings=[];
  mesh[i]=[];
  const collect=k=>assert.ok(k.every(Number.isFinite));
  buildLoD3Buildings([b],dem,mats,{
    addPanel(k,p){p.forEach(collect);},
    addQuad(k,a,c,d,e){[a,c,d,e].forEach(collect);},
    addTri(k,a,c,d){
      [a,c,d].forEach(collect);
      if(/^(rs_)?roof/.test(k)){
        // Verify upward-facing normal (ny > 0)
        const ny=(c[2]-a[2])*(d[0]-a[0])-(c[0]-a[0])*(d[2]-a[2]);
        assert.ok(ny>0,String(i)+' flipped normal');
        mesh[i].push([a,c,d]);
      }
    }
  },{addPolygon(p){rings.push(p);},addOrientedBox(){}},atlas);

  assert.deepEqual(rings,[b.p],String(i)+' collider ring');
  assert.equal(mesh[i].length,s.t.length,String(i)+' tri count');
  const meshArea=mesh[i].reduce((sum,t)=>sum+area(t.map(([x,,z])=>[x,z])),0);
  assert.ok(Math.abs(area(b.p)-meshArea)<.0002,`${i} area diff=${Math.abs(area(b.p)-meshArea)}`);
  const ys=mesh[i].flat().map(p=>p[1]);
  assert.ok(Math.min(...ys)>=base+s.h-1e-4,String(i)+' eave floor');
  assert.ok(Math.abs(Math.max(...ys)-(base+s.crest))<1e-4,String(i)+' crest height');
}
console.log(`Verified ${ids.length} SRF1 point-cloud roof sections, outward normals, footprint areas, and stale guards.`);
if(process.argv.includes('--report'))console.log(JSON.stringify({mesh}));

// The app re-samples garage-zone ground heights before using the survey.
// Assert the real startup path too, including a ring with no street edge.
const {rebaseGarageZone}=await import('../src/engine/garageGrade.js');
const city=read('rs-buildings-3d');
rebaseGarageZone(city,dem);
useMeasuredHeights(city,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
for(const b of city){
  if(sections[b.i])assert.equal(b.cloudRoof90,sections[b.i],String(b.i)+' in full scene');
}

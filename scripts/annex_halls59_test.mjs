import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {prepareAnnexHalls59} from '../src/engine/annexHalls59.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {DemField} from '../src/engine/dem.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem'));
const scan=read('rs-scan-facades'),photos=new Set(scan.photoKeys);
addOutbuildings(models,read('rimavska-sobota-osm').buildings,dem);
const before=new Map(models.map(b=>[b.i,structuredClone(b)]));
useMeasuredHeights(models,read('rs-bu'),scan.facades,read('rs-height-estimates'));
const halls=models.filter(b=>b.annexHall59);
assert.deepEqual(halls.map(b=>b.i).sort(),[2898,3851]);
const snapshot=structuredClone(halls);
prepareAnnexHalls59(halls);
assert.deepEqual(halls,snapshot);
const rejected=[{...before.get(3851),p:before.get(2898).p},{...before.get(2898),c:'house',west:true}];
prepareAnnexHalls59(rejected);
assert.ok(!rejected.some(b=>b.annexHall59));
const mats=new Proxy({},{get:(t,k)=>t[k]??=new THREE.MeshStandardMaterial({name:k})});
for(const b of halls){
  const small=b.i===2898,base=b.yg+.14;
  assert.equal(b.c,small?'hall':'industrial');
  assert.equal(b.h,small?5.47:6.33);
  assert.equal(b.surveyRidge,small?7.38:7.62);
  assert.deepEqual(b.p,before.get(b.i).p);
  const pts=[],cols=[],tips=[];
  let peak=-Infinity,projected=0,gables=0,faces=0;
  const collect=(name,p)=>{
    assert.ok(p.flat().every(Number.isFinite));
    peak=Math.max(peak,...p.map(v=>v[1]-base));
    assert.ok(!/winGlass/.test(name),'house glazing on service building');
    if(p.length===3&&/^(rs_)?roof/.test(name)){
      const [[x,,z],[u,,v],[a,,c]]=p;
      projected+=Math.abs((u-x)*(c-z)-(v-z)*(a-x))/2;
      faces++;
      for(const q of p)if(Math.abs(q[1]-base-b.surveyRidge)<1e-5)tips.push(q);
    }else if(p.length===3&&name==='plasterClean')gables++;
    else if(p.length===4)pts.push(p);
  };
  buildLoD3Buildings([b],dem,mats,{
    addQuad(k,a,b,c,d){collect(k,[a,b,c,d]);},
    addTri(k,a,b,c){collect(k,[a,b,c]);},
    addPanel(k,p){collect(k,p);}
  },{addPolygon(p){cols.push(p);}},scan);
  assert.deepEqual(cols,[b.p]);
  const area=Math.abs(b.p.reduce((s,[x,z],i)=>{
    const [a,c]=b.p[(i+1)%4];
    return s+(x*c-z*a)/2;
  },0));
  assert.equal(gables,2);
  assert.equal(faces,4);
  assert.ok(Math.abs(projected-area)<1e-5,b.i+' roof area '+projected);
  for(const j of small?[1,3]:[0,2]){
    const [x,z]=b.p[j],[a,c]=b.p[(j+1)%4];
    assert.ok(tips.some(([u,,v])=>Math.hypot(u-(x+a)/2,v-(z+c)/2)<1e-6));
  }
  assert.ok(Math.abs(peak-(small?7.38:9.54))<1e-5);
  const j=small?2:1,[x,z]=b.p[j],[a,c]=b.p[j+1],L=Math.hypot(a-x,c-z);
  const plane=([u,,v])=>((v-z)*(a-x)-(u-x)*(c-z))/L;
  const openings=pts.filter(p=>p.every(q=>Math.abs(plane(q)+.27)<1e-5));
  assert.equal(openings.length,small?2:4);
  for(const p of openings)assert.ok(Math.abs(Math.max(...p.map(v=>v[1]))-base-(small?3.54:4.42))<1e-6);
  console.log(b.i,b.c,'gable',b.surveyRidge,'peak',peak,'bays',openings.length);
}

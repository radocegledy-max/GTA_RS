import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MeshStandardMaterial,Ray,Vector3,Box3} from 'three';
import {renderWestDoors86} from "../src/engine/westDoors86.js";
import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {DemField} from '../src/engine/dem.js';
const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const models=read('rs-buildings-3d'),atlas=read('rs-scan-facades'),dem=new DemField(read('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
useMeasuredHeights(models,read('rs-bu'),atlas.facades,read('rs-height-estimates'));
const result={};
for(const id of [5759,5718]){
  const red=id===5759,b=models.find(q=>q.i===id),j=red?2:3;
  const ground=b.yg+.14;
  assert.equal(b.c,red?'garage':'house');
  const source=read('rs-buildings-3d').find(q=>q.i===id);
  assert.deepEqual(b.p,source.p);
  assert.equal(b.zbgis,source.zbgis);
  const stale=structuredClone(b);
  stale.p[1][1]+=.14;
  assert.equal(renderWestDoors86(stale,null,null),false);
  assert.equal(renderWestDoors86({...b,zbgis:'changed'},null,null),false);
  const rings=[],panels=[],roof=[];
  buildLoD3Buildings([b],dem,mats,{
    addQuad(k,a,c,d,e,u,v,w,t,n){assert.ok([a,c,d,e,n].flat().every(Number.isFinite));},
    addTri(k,a,c,d){if(/^(rs_)?roof/.test(k))roof.push([a,c,d]);},
    addPanel(k,p){assert.ok(p.flat().every(Number.isFinite));panels.push(p);}
  },{addPolygon(p){rings.push(p);}},atlas);
  assert.equal(rings.length,red?1:2);
  assert.equal(panels[0].length,red?12:8);
  assert.ok(panels.slice(1).every(p=>p.length===4));
  const top=Math.max(...roof.slice(0,2).flat().map(p=>p[1]-ground));
  assert.ok(Math.abs(top-(red?3.45:3.92))<.001);
  const [a,c]=rings[0];
  const [[x,z],[s,t]]=[b.p[j],b.p[(j+1)%b.p.length]],length=Math.hypot(s-x,t-z);
  const U=(s-x)/length,V=(t-z)/length;
  for(const [X,Z] of [a,c]){
    const u=(X-x)*U+(Z-z)*V,v=(Z-z)*U-(X-x)*V;
    assert.ok(Math.abs(v-(red ? .609-.027*u:.048*u-.12))<1e-6);
  }
  result[id]={rings,roof,door:panels[0].slice(4)};
}
console.log('Verified both registered garage fronts, original property rings, doors, roof heights and volume counts.');
if(process.argv.includes('--report'))console.log(JSON.stringify(result));

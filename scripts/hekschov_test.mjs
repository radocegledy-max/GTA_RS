import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createHekschov,HEKSCHOV_EAVE,hekschovCollider} from '../src/engine/hekschov.js';
import {createOrolModel,OROL_EAVE,OROL_ID} from '../src/engine/ciernyOrol.js';
import {elevations,applyFrontSurvey} from '../src/engine/squareElevations.js';
import {squareBays} from '../src/engine/squareMasonry.js';
import {DemField} from '../src/engine/dem.js';
const read=p=>readFileSync(new URL('../public/'+p,import.meta.url));
const json=name=>JSON.parse(read('data/'+name+'.json'));
const dem=new DemField(json('rimavska-sobota-dem'));
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const home=createHekschov(dem,mats);
const tower=home.localToWorld(new THREE.Vector3(.9,20.55,-.88));
const [bx,bz]=json('rs-wall-alignment').registration.bias;
let maxHeight=-Infinity,count=0;
const data=gunzipSync(read('scan-tiles/t_-6_-2.srf.gz'));
assert.equal(data.toString('ascii',0,4),'SRF1');
const size=data.readUInt32LE(4);
const axes=[0,1,2].map(j=>{
  const origin=data.readFloatLE(8+j*4),f=data.readFloatLE(20+j*4)/65535;
  let v=0;
  return i=>{
    v=(v+data.readUInt16LE(36+2*(j*size+i)))&65535;
    return origin+v*f;
  };
});
for(let i=0;i<size;i++){
  const [x,y,z]=axes.map(decode=>decode(i));
  if(Math.hypot(x-bx-tower.x,z-bz-tower.z)<.65){
    maxHeight=Math.max(y,maxHeight);
    count++;
  }
}
assert.ok(count>5&&Math.abs(maxHeight-tower.y)<.22,JSON.stringify({count,maxHeight,tower}));
assert.ok(hekschovCollider.pts.length>8);
for(const [factory,eave,top] of [[createHekschov,HEKSCHOV_EAVE,20.55],[createOrolModel,OROL_EAVE,20.08]]){
  const model=factory(dem,mats);
  const height=g=>new THREE.Box3().setFromObject(g,true).max.y-g.position.y;
  assert.ok(Math.abs(height(model)-top)<.2);
  assert.ok(Math.abs(height(factory(dem,mats,eave*1.1))-height(model)*1.1)<.01);
  model.traverse(o=>{
    if(!o.isMesh)return;
    for(const a of Object.values(o.geometry.attributes))assert.ok(a.array.every(Number.isFinite));
    assert.doesNotMatch(o.material.name,/hero|scanAtlas/i);
  });
}
assert.equal(OROL_ID,json('rimavska-sobota-osm').buildings.length);
const models=json('rs-buildings-3d');
applyFrontSurvey(models);
let total=0;
for(const [key,plan] of Object.entries(elevations)){
  const [id,i]=key.split('_').map(Number),b=models.find(v=>v.i===id);
  const [x,z]=b.p[i],[u,v]=b.p[(i+1)%b.p.length],len=Math.hypot(u-x,v-z);
  const ground=t=>dem.surfaceAt(x+t*(u-x)/len,z+t*(v-z)/len)-b.yg-.14;
  const windows=squareBays(plan,b.h,len,ground);
  assert.equal(windows.length,plan.floors.flatMap(q=>q.openings).length,key);
  total+=windows.length;
}
assert.equal(total,367); // 2167_8 has two shop panes flanking the centre entrance.
console.log({towerReturns:count,height:maxHeight-home.position.y,fronts:Object.keys(elevations).length,openings:total});

// Regression checks for surveyed structures above roof level and the
// adjoining garages, with the same initialisation order as the game.
import {rowRoof} from '../src/engine/squareRoof.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
const fresh=json('rs-buildings-3d');
addOutbuildings(fresh,json('rimavska-sobota-osm').buildings,dem);
const input=[json('rs-bu'),json('rs-scan-facades').facades,json('rs-height-estimates')];
const byID=new Map(fresh.map(b=>[b.i,b]));
for(let pass=0;pass<2;pass++){
  useMeasuredHeights(fresh,...input);
  for(let id=1913;id<=1932;id++){
    const b=byID.get(id);
    assert.ok(Math.abs(b.yg+.14+b.h+b.rise-2.29)<.01, 'Garage ridge '+id);
  }
  for(const id of [1047,1348,1489,4640,5447])assert.equal(byID.get(id).c,'house');
  const tompova=byID.get(2924);
  assert.equal(tompova.h,8.18);
  assert.equal(tompova.surveyRidge,11.28);
  assert.equal(byID.get(2020).square.ridge,12.8);
  const house=byID.get(3124);
  let roof=-Infinity,mast=-Infinity;
  assert.ok(rowRoof({
    addTri(k,a,b,c){roof=Math.max(roof,a[1],b[1],c[1]);},
    addQuad(k,a,b,c,d){if(k==='anthraciteMetal')mast=Math.max(mast,a[1],b[1],c[1],d[1]);}
  },house,house.h,'roofTerra',null));
  assert.ok(Math.abs(roof-15.1)<.01 && Math.abs(mast-21.31)<.01);
}
import {tompovaElevation} from '../src/engine/tompova.js';
for(const [edge,count,len] of [[10,4,10.36],[11,2,7]]){
  const cells=squareBays(tompovaElevation(edge),8.18,len,()=>0);
  assert.equal(cells.length,count);
  assert.ok(cells.every(q=>!q.entry));
  assert.equal(new Set(cells.map(q=>q.b)).size,2);
}
import {layout,isShop} from '../src/engine/facadePlan.js';
const office=byID.get(5138);
assert.equal(isShop(office,true),false);
const officeFront=layout(office,0,21.47,()=>0,true,true);
assert.equal(officeFront.length,12);
assert.equal(officeFront.filter(q=>q.l>10&&q.r<12.15&&q.b>2.36).length,4);
assert.equal(layout(office,2,21.56,()=>0,true,false).length,10);
assert.ok(officeFront.every(c=>c.l>11.8||c.r<10.6||c.b>2.36));

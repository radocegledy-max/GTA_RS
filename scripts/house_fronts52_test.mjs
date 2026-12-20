import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {houseEntry,houseLayout} from '../src/engine/houseSurvey.js';
import {layout,isShop} from '../src/engine/facadePlan.js';
import {useMeasuredHeights} from '../src/engine/surveyHeights.js';
import {prepareHouseFronts52} from '../src/engine/houseFronts52.js';
import {DemField} from '../src/engine/dem.js';
import prior from '../src/data/house-openings.json' with {type:'json'};
import offsets from '../src/data/house-openings52.json' with {type:'json'};

const read=n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const survey=read("rs-bu");
const models=read('rs-buildings-3d'), atlas=read('rs-scan-facades');
const photos=new Set(atlas.photoKeys);
const dem=new DemField(read('rimavska-sobota-dem'));
useMeasuredHeights(models,survey,atlas.facades,read('rs-height-estimates'));
const ids=new Set();
let windows=0,doors=0,cameras=0;
for(const [key,[height,du,dy,plan,source]] of Object.entries(offsets)) {
  const [id,edge]=key.split('_').map(Number);
  let b=models.find(q=>q.i===id);
  // Keep the original survey check at the old datum. The new gable
  // and its balcony door are tested against the emitted triangles below.
  if(key==='2670_0'||key==='2838_10'){
    const [old,now]=key==='2670_0'?[6.2,4.29]:[3.84,3.05];
    assert.equal(b.h,now);
    assert.equal(b.sectionEave,now);
    assert.equal(height,old);
    b={...b,h:old,sectionEave:old};
  }
  if(photos.has(key))cameras++;
  assert.ok(['individualResidence','residential',undefined].includes(survey[id]?.use),key);
  assert.ok(['SRF1','photo+SRF1'].includes(source),key);
  assert.ok(b.c==='house' && !b.square && !isShop(b,true,edge),key);
  // A later SRF1 roof fit can move the eaves. Its source datum must
  // match this facade and the emitted openings must retain metric sills.
  assert.equal(b.cloudRoof90?.previous??b.h,height,key);
  if(b.cloudRoof90)assert.equal(b.sectionEave,b.h,key);
  assert.equal(photos.has(key),source==="photo+SRF1",key);
  assert.ok(Math.abs(du)<=.5 && Math.abs(dy)<=.7 && Math.hypot(du,dy)>.13,key);
  assert.deepEqual([...b.p[edge],...b.p[(edge+1)%b.p.length]],plan,key);
  const [x,z,a,c]=plan,L=Math.hypot(a-x,c-z);
  const ground=u=>dem.surfaceAt(x+(a-x)*u/L,z+(c-z)*u/L)-b.yg-.14;
  const [original,openings,door]=prior[key];
  assert.equal(height,original,key);
  const bays=houseLayout(b,edge,L,ground);
  assert.deepEqual(layout(b,edge,L,ground,true,door!=null),bays,key);
  assert.equal(houseEntry(b,edge),door,key);
  assert.equal(b.sectionWindows[edge][3],source,key);
  assert.equal(bays.length,openings.length,key);
  const edited=houseLayout({...b,h:1.10*b.h},edge,L,()=>0);
  for(const [j,q] of bays.entries()) {
    const [l,sill,r,t]=openings[j];
    assert.ok(q.source==='survey'&&q.kind==='window',key);
    assert.ok(Math.abs(q.l-l-du)<.001 && Math.abs(q.r-r-du)<.001,key);
    assert.ok(Math.abs(q.b-sill-dy)<.001 && Math.abs(q.t-t-dy)<.001,key);
    assert.ok(Math.abs(edited[j].t-1.10*q.t)<.001,key);
    windows++;
  }
  if(door!=null) {
    assert.ok(bays.every(q=>q.l>door+.7||q.r<door-.7||q.b>ground(door)+2.36),key);
    doors++;
  }
  const modified=structuredClone(b);
  modified.sectionWindows[edge]=[height,[],null];
  prepareHouseFronts52([modified]);
  assert.deepEqual(modified.sectionWindows[edge],[height,[],null],key);
  delete modified.sectionWindows[edge];
  modified.p[edge][0]+=.5;
  prepareHouseFronts52([modified]);
  assert.equal(modified.sectionWindows[edge],undefined,key);
  ids.add(id);
}
assert.deepEqual([ids.size,Object.keys(offsets).length,cameras,windows,doors],[147,162,95,315,5]);
console.log({houses:ids.size,walls:Object.keys(offsets).length,cameras,windows,doors});

import {buildLoD3Buildings} from '../src/engine/buildings3d.js';
import {MeshStandardMaterial,Vector3,Ray,Raycaster} from 'three';
const mats=new Proxy({}, {get:(cache,key)=>cache[key]??=new MeshStandardMaterial({name:key})});
for(const [id,edge] of [[2670,0],[2670,2],[2670,3],[2838,10]]){
  const b=models.find(q=>q.i===id);
  const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length];
  const length=Math.hypot(a-x,c-z),tx=(a-x)/length,tz=(c-z)/length;
  const faces=[];
  function tri(key,...points){faces.push([key,...points.map(q=>new Vector3(...q))]);}
  const group=buildLoD3Buildings([b],dem,mats,{
    addPanel(key,p,uv,idx){for(let j=0;j<idx.length;j+=3)tri(key,p[idx[j]],p[idx[j+1]],p[idx[j+2]]);},
    addTri(key,A,B,C){tri(key,A,B,C);},
    addQuad(key,A,B,C,D){tri(key,A,B,C);tri(key,A,C,D);}
  },{addPolygon(){}});
  group.updateMatrixWorld(true);
  function hit(u,y){
    const origin=new Vector3(x+tx*u-tz*1.6,b.yg+.14+y,z+tz*u+tx*1.6);
    const ray=new Ray(origin,new Vector3(tz,0,-tx)),target=new Vector3();
    let closest=Infinity,result;
    for(const [key,A,B,C] of faces){
      if(!ray.intersectTriangle(A,B,C,false,target))continue;
      const d=target.distanceTo(origin);
      if(d<closest){closest=d;result=[key,1.6-d];}
    }
    const cast=new Raycaster(ray.origin,ray.direction);
    for(const obj of group.children)if(obj.isInstancedMesh){
      for(const q of cast.intersectObject(obj,false)){
        if(q.distance<closest){closest=q.distance;result=[obj.material.name,1.6-closest];}
      }
    }
    assert.ok(result,id+' missing face at '+u+','+y);
    return result;
  }
  if(id===2670&&edge===2){
    for(const u of [4.93,5.43,5.92])assert.equal(hit(u,5.66)[0],'winGlassModern');
    assert.equal(hit(5.1,2.50)[0],'winGlassModern');
    assert.equal(hit(6.7,1.87)[0],'winGlassModern');
    assert.equal(hit(7.91,2.83)[0],'winGlassModern');
    assert.equal(hit(7.4,3.98)[0],'roofBrownTile');
    assert.ok(hit(6.78,6.93)[1]>.3);
    continue;
  }
  if(id===2670&&edge===3){
    for(const u of [4.29,4.85,5.34,5.87,6.40,6.94])
      assert.equal(hit(u,5.12)[0],'winGlassModern');
    for(const u of [5.26,5.63,6])assert.equal(hit(u,6.13)[0],'winGlassModern');
    for(const u of [4.16,7.08])assert.equal(hit(u,5.55)[0],'plasterClean');
    for(const u of [3.18,7.39])assert.equal(hit(u,2.43)[0],'winGlassModern');
    continue;
  }
  if(id===2670){
    for(const u of [2.4,6.39])assert.equal(hit(u,2.4)[0],'winGlassModern');
    for(const u of [4.46,5.45])for(const h of [5.4,5.96]){
      const [m,d]=hit(u,h);
      assert.equal(m,'winGlassModern');assert.ok(Math.abs(d+.25)<.001);
    }
    assert.ok(Math.abs(hit(4.2,4.02)[1]-1.06)<.001);
    assert.ok(Math.abs(hit(4.39,4.82)[1]-1.034)<.001);
  }else{
    for(const u of [2.61,6.71]){
      const [m,d]=hit(u,2.26);
      assert.equal(m,'winGlassModern');assert.ok(Math.abs(d+.146)<.001);
    }
  }
}

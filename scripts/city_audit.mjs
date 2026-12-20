import {openSite102} from '../src/engine/openSites102.js';
import {isKupelnaCourt} from '../src/engine/kupelnaCourt99.js';
import {catholicPlan} from '../src/engine/catholicChurch.js';
import {reformedPlan} from '../src/engine/reformedChurch.js';
// Headless geometry pass used by city_audit.py. Ignore browser-local overrides.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { residentialStoreys } from '../src/engine/blockLayout.js';
import { buildLoD3Buildings } from '../src/engine/buildings3d.js';
import { buildRimavskaSobotaLandmarks } from '../src/engine/landmarks.js';
import { hekschovCollider, HEKSCHOV_EAVE } from '../src/engine/hekschov.js';
import * as orol from '../src/engine/ciernyOrol.js';
import { DemField } from '../src/engine/dem.js';
import { useMeasuredHeights } from '../src/engine/surveyHeights.js';
import { addOutbuildings } from '../src/engine/outbuildings.js';
import { fitFronts } from '../src/engine/photoGeometry.js';
const read = n=>JSON.parse(readFileSync(new URL('../public/data/'+n+'.json',import.meta.url)));
const dem = new DemField(read('rimavska-sobota-dem'));
const raw = read('rimavska-sobota-osm').buildings;
const models = read('rs-buildings-3d'), bu = read('rs-bu'), atlas = read('rs-scan-facades');
addOutbuildings(models,raw,dem);
useMeasuredHeights(models, bu, atlas.facades, read('rs-height-estimates'));
// Canvas artwork doesn't affect the world transforms or geometry.
const ctx = new Proxy({measureText:()=>({width:90})}, {get:(target,key)=>target[key]??(()=>{})});
globalThis.document = {createElement:()=>({getContext:()=>ctx})};
const mats = new Proxy({}, {get(target,key) {
  return target[key] ??= new THREE.MeshStandardMaterial({name:key,map:new THREE.Texture()});
}});
const {root} = buildRimavskaSobotaLandmarks(new THREE.Scene(),dem,mats,null,bu[2351]?.h ?? 5);
root.updateMatrixWorld(true);
// These local origins uniquely identify the architectural groups. Test this
// before taking measurements, so a new tree or sign cannot shift the IDs.
const specials = [
  [2165,-322,-103,'Kostol sv. Jána Krstiteľa'], [2099,-366,-15,'Reformovaný kostol'],
  [2046,-40,-166,'Gemersko-malohontské múzeum'],[2166,-165,102,'Dom kultúry'],
  [2168,-318,-44,'Sklenený pavilón'],[4049,-658,-350,'Evanjelický kostol'],
  [3055,-432,-107,'Slovenská sporiteľňa'],[2182,-405,-107,'Hekschov roh',HEKSCHOV_EAVE],
  [2351,-102,422,'Teátrium',bu[2351]?.h ?? 5], [2133,-112,436,'Správcovia'],
  [3213,-62,445,'Záboj'],[3897,877,926,'STK u Myšiaka'],[3868,820,685,'Mimesis']
];
if (orol.orolRaw) {
  raw[orol.OROL_ID] = orol.orolRaw;
  specials.push([orol.OROL_ID,-410,-68,'Čierny orol',orol.OROL_EAVE]);
}
const report = [];
for (const [i,x,z,n,h] of specials) {
  const groups = root.children.filter(g=>g.isGroup && Math.hypot(g.position.x-x,g.position.z-z)<2);
  if (groups.length!==1) throw Error('Check landmark anchor '+i+' ('+groups.length+' groups)');
  const g=groups[0], box=new THREE.Box3().setFromObject(g,true);
  const parts=[];
  g.traverse(o=>{
    if(!o.isMesh || o.geometry?.type!=='BoxGeometry') return;
    const m=o.geometry, a=m.attributes.position;
    const bounds=new THREE.Box3().setFromObject(o,true);
    const y=g.position.y+1.6;
    if(bounds.min.y>y || bounds.max.y<y || Math.min(m.parameters.width,m.parameters.depth)<1.2) return;
    const pts=[];
    for(let j=0;j<a.count;j++){
      const v=new THREE.Vector3().fromBufferAttribute(a,j).applyMatrix4(o.matrixWorld);
      pts.push([v.x,v.z]);
    }
    parts.push(pts);
  });
  const churchPlan=i===2165?catholicPlan:i===2099?reformedPlan:null;
  const p=churchPlan??(i===2182?hekschovCollider.pts:raw[i].p);
  report.push({i,n,h,p,parts:(churchPlan || i===2046)?[]:parts,baseY:g.position.y,top:box.max.y-g.position.y,kind:'landmark',c:'landmark',source:churchPlan?'airborne':i===2046?'scan':'landmark'});
}
// Tag each projected atlas entry with its original wall key; count only
// images that are actually emitted in the finished mesh. The Billa image
// is subsequently subdivided by fitFronts and counts once.
for (const key of Object.keys(atlas.surveyViews)) {
  if (atlas.facades[key]) atlas.facades[key][0] = key;
}
const edges = new Map(models.map(b => [b.i,b.f?.slice()]));
const scan = fitFronts(models,atlas,()=>{});
const grid = {addPolygon(){},addOrientedBox(){}};
for (const b of models) {
  const photos=new Set();
  // The actual rendered top includes TV masts. For the BU comparison
  // and roof sample search, collect a second bound from masonry and roofs.
  let high = -Infinity, structure = -Infinity, antenna = false, bad = false, triangles = 0;
  function collect(p){
    if (!p.every(Number.isFinite)) bad = true;
    high = Math.max(high,p[1]);
    if(!antenna)structure=Math.max(structure,p[1]);
  }
  const builder = {
    antennaPass(value){antenna=value;},
    addTri(k,a,b,c){collect(a);collect(b);collect(c);triangles++},
    addQuad(k,a,b,c,d){if(k.startsWith('scanAtlas_')) photos.add(k);collect(a);collect(b);collect(c);collect(d);triangles+=2},
    addPanel(k,vertices,uv,indices){vertices.forEach(collect);triangles+=indices.length/3}
  };
  // Include instanced architecture, exclude floating shop name labels.
  const g=buildLoD3Buildings([{...b,s:null}],dem,mats,builder,grid,scan);
  for(const mesh of g.children) if(mesh.isInstancedMesh) {
    mesh.computeBoundingBox();
    high=Math.max(high,mesh.boundingBox.max.y);
    structure=Math.max(structure,mesh.boundingBox.max.y);
    triangles+=mesh.count*12;
  }
  const {i,p,ho,yg,y0}=b;
  const site=openSite102(b);
  const court=isKupelnaCourt(b);
  // The old source class still selects a surveyed roof builder. Describe
  // the rendered object, not its superseded procedural template.
  const c=site?(site.category??'openSite'):court?'openCourt':b.i===1127&&b.cloudRoof90?.barrel?'industrial':b.c;
  const h=site?site.h:court?1.39:b.h;
  const f = edges.get(i);
  const source=site?(site.source??'scan'):court?'fence':b.airborneRoof||b.squareRoof||b.office4516||i===2178?'airborne':b.square?'square':b.estimate?.source==='scan'?'scan':b.zbgis?'zbgis':b.estimate?.source ?? (b.calibrated?'bu':'model');
  const baseY = c==='canopy'?y0:yg+.14;
  report.push({i,siteFlag:site?.flag,n:raw[i]?.n,p:b.shopParts ? raw[i].p : p,ho,c,h,f,yg,y0,baseY,source,bad,triangles,storeys:residentialStoreys(b),kind:'model',renderPhotos:photos.size,added:b.outbuilding,
    buFootprint:b.buFootprint,top:high-baseY,structureTop:structure<high?structure-baseY:undefined,ridge:!!b.surveyRidge});
}
process.stdout.write(JSON.stringify(report));

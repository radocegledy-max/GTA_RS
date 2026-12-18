import {roofTint} from '../src/engine/roofTint.js';
import {addOutbuildings} from '../src/engine/outbuildings.js';
import {OROL_ID,orolRaw,createOrolModel} from '../src/engine/ciernyOrol.js';
import {createHekschov} from '../src/engine/hekschov.js';
import { createCivicBuilding, civicTops, createTeatrium, createCatholicChurch, createReformedChurch } from '../src/engine/landmarks.js';
import * as THREE from 'three';
// Run with node scripts/building_objects.mjs > buildings.ndjson
import fs from 'node:fs';
import { residentialStoreys } from '../src/engine/blockLayout.js';
import { buildLoD3Buildings } from '../src/engine/buildings3d.js';
import { DemField } from '../src/engine/dem.js';
const read = name => JSON.parse(fs.readFileSync('public/data/'+name+'.json'));
const dem = new DemField(read('rimavska-sobota-dem'));
const osm = read('rimavska-sobota-osm').buildings;
if(osm.length===OROL_ID) osm.push(orolRaw);
import { fitFronts } from '../src/engine/photoGeometry.js';
const entries=read('rs-buildings-3d');
addOutbuildings(entries,osm,dem);
const models = new Map(entries.map(b=>[b.i,b]));
import { useMeasuredHeights } from '../src/engine/surveyHeights.js';
const survey=read('rs-bu');
useMeasuredHeights([...models.values()],survey,read('rs-scan-facades').facades,read('rs-height-estimates'));
const scans = fitFronts([...models.values()],read('rs-scan-facades'),()=>{});
// Material names carry roof tints into Blender. Only the civic constructors
// call .clone(), so use real Three.js materials for that group.
const mats = new Proxy({}, {get: (_,key)=>({name:key})});
const civicMats = new Proxy({}, {get: (cache,key)=>cache[key]??=new THREE.MeshStandardMaterial({name:key})});
const grid = {addPolygon(){},addOrientedBox(){}};
const landmarks = new Map([
  ...Object.keys(civicTops).map(k=>[Number(k),()=>createCivicBuilding(Number(k),dem,civicMats)]),
  [OROL_ID, () => createOrolModel(dem,mats)],
  [2182, () => createHekschov(dem,mats)],
  [2351, () => createTeatrium(dem,mats,survey[2351].h)],
  [2165, () => createCatholicChurch(dem,mats)],
  [2099, () => createReformedChurch(dem,mats)],
]);
for (const [i,raw] of osm.entries()) {
  const b = models.get(i) ?? {i,p:raw.p,yg:dem.heightAt(...raw.p[0]),y0:dem.heightAt(...raw.p[0]),
    h:i===2351?4.58:raw.h||5,c:raw.t,w:'plasterClean',r:'roofSlate',rf:{m:'flat'}};
  const faces=[];
  const builder={
    addTri(k,a,b,c,u,v,w,n,rgb){ faces.push([k,[a,b,c],[u,v,w],n,rgb]); },
    addQuad(k,a,b,c,d,u,v,w,q,n,rgb){ faces.push([k,[a,b,c,d],[u,v,w,q],n,rgb]); },
  };
  // Canvas shop signage is generated only by the browser.
  if (landmarks.has(i)) {
    const landmark=landmarks.get(i)();
    landmark.updateMatrixWorld(true);
    landmark.traverse(mesh=>{
      if(!mesh.isMesh) return;
      const {geometry:g}=mesh;
      const {position,uv}=g.attributes;
      const world=new THREE.Matrix4();
      for(let instance=0;instance<(mesh.isInstancedMesh ? mesh.count : 1);instance++){
        if(mesh.isInstancedMesh){
          mesh.getMatrixAt(instance,world);
          world.premultiply(mesh.matrixWorld);
        }else world.copy(mesh.matrixWorld);
        for(let j=0;j<(g.index?.count??position.count);j+=3) {
          const ids=[0,1,2].map(n=>g.index?g.index.getX(j+n):j+n);
          const points=ids.map(v=>new THREE.Vector3().fromBufferAttribute(position,v).applyMatrix4(world).toArray());
          const tex=uv ? ids.map(v=>[uv.getX(v),uv.getY(v)]) : [[0,0],[1,0],[0,1]];
          const slot=Array.isArray(mesh.material)
            ? g.groups.find(group=>j>=group.start && j<group.start+group.count)?.materialIndex ?? 0 : null;
          const mat=slot===null ? mesh.material : mesh.material[slot];
          const finish=mat?.name || (mat?.color ? 'CO_plaster_'+mat.color.getHexString() : 'anthraciteMetal');
          faces.push([finish,points,tex,null]);
        }
      }
    });
    console.log(JSON.stringify({i,name:raw.n,category:'landmark',source:'landmark',
      base:landmark.position.y,calibrated:i===2351,faces,boxes:[]}));
    continue;
  }
  const group=buildLoD3Buildings([{...b,s:null}],dem,mats,builder,grid,scans);
  const boxes=group.children.filter(m=>m.isInstancedMesh).map(m=>[m.material.name,Array.from(m.instanceMatrix.array)]);
  console.log(JSON.stringify({i,roofTint:roofTint(b),storeys:residentialStoreys(b),estimatedRidge:b.surveyRidge,estimate:b.estimate,calibrated:b.calibrated||i===2351,name:raw.n,base:b.yg??b.y0,category:b.c||"building",source:b.zbgis?'ZBGIS':models.has(i)?'model':'OSM',faces,boxes}));
}

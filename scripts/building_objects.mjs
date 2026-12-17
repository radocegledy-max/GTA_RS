import { createTeatrium } from '../src/engine/landmarks.js';
import * as THREE from 'three';
// Run with node scripts/building_objects.mjs > buildings.ndjson
import fs from 'node:fs';
import { buildLoD3Buildings } from '../src/engine/buildings3d.js';
import { DemField } from '../src/engine/dem.js';
const read = name => JSON.parse(fs.readFileSync('public/data/'+name+'.json'));
const dem = new DemField(read('rimavska-sobota-dem'));
const osm = read('rimavska-sobota-osm').buildings;
import { fitFronts } from '../src/engine/photoGeometry.js';
const models = new Map(read('rs-buildings-3d').map(b=>[b.i,b]));
import { useMeasuredHeights } from '../src/engine/surveyHeights.js';
const survey=read('rs-bu');
useMeasuredHeights([...models.values()],survey,read('rs-scan-facades').facades,read('rs-height-estimates'));
const scans = fitFronts([...models.values()],read('rs-scan-facades'),()=>{});
const mats = new Proxy({}, {get: (_,key)=>({name:key})});
const grid = {addPolygon(){},addOrientedBox(){}};
for (const [i,raw] of osm.entries()) {
  const b = models.get(i) ?? {i,p:raw.p,yg:dem.heightAt(...raw.p[0]),y0:dem.heightAt(...raw.p[0]),
    h:i===2351?4.58:raw.h||5,c:raw.t,w:'plasterClean',r:'roofSlate',rf:{m:'flat'}};
  const faces=[];
  const builder={
    addTri(k,a,b,c,u,v,w,n,rgb){ faces.push([k,[a,b,c],[u,v,w],n,rgb]); },
    addQuad(k,a,b,c,d,u,v,w,q,n,rgb){ faces.push([k,[a,b,c,d],[u,v,w,q],n,rgb]); },
  };
  // Canvas shop signage is generated only by the browser.
  if (i===2351) {
    const tea=createTeatrium(dem,mats,survey[i].h);
    tea.updateMatrixWorld(true);
    tea.traverse(mesh=>{
      if(!mesh.isMesh) return;
      const {geometry:g}=mesh;
      const {position,uv}=g.attributes;
      for(let j=0;j<(g.index?.count??position.count);j+=3) {
        const ids=[0,1,2].map(n=>g.index?g.index.getX(j+n):j+n);
        const points=ids.map(v=>new THREE.Vector3().fromBufferAttribute(position,v).applyMatrix4(mesh.matrixWorld).toArray());
        const tex=ids.map(v=>[uv.getX(v),uv.getY(v)]);
        faces.push([mesh.material.name||'anthraciteMetal',points,tex,null]);
      }
    });
    console.log(JSON.stringify({i,name:raw.n,source:'landmark',base:tea.position.y,calibrated:true,faces,boxes:[]}));
    continue;
  }
  const group=buildLoD3Buildings([{...b,s:null}],dem,mats,builder,grid,scans);
  const boxes=group.children.filter(m=>m.isInstancedMesh).map(m=>[m.material.name,Array.from(m.instanceMatrix.array)]);
  console.log(JSON.stringify({i,estimatedRidge:b.surveyRidge,estimate:b.estimate,calibrated:b.calibrated||i===2351,name:raw.n,base:b.yg??b.y0,category:b.c||"building",source:b.zbgis?'ZBGIS':models.has(i)?'model':'OSM',faces,boxes}));
}

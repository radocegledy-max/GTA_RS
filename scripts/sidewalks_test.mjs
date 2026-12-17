// Run with node scripts/sidewalks_test.mjs. Use actual triangle positions,
// including junction infills, in a small area around the Hatvaniho corner.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { buildRimavskaSobotaCity } from '../src/engine/city.js';
import { DemField } from '../src/engine/dem.js';

const read = name => JSON.parse(fs.readFileSync(new URL('../public/data/rimavska-sobota-'+name+'.json',import.meta.url)));
const { roads,buildings } = read('osm');
const dem = new DemField(read('dem'));
const local = roads.filter(r => r.p.some(([x,z]) => Math.hypot(x+412,z+119)<60));
const mats = { sidewalk:new THREE.MeshBasicMaterial(), roadPlain:new THREE.MeshBasicMaterial(),
  hlavneRoadGranite:new THREE.MeshBasicMaterial() };
// The tree-shadow canvas is the only browser dependency of this geometry pass.
globalThis.document = {createElement:()=>({getContext:()=>({
  createRadialGradient:()=>({addColorStop(){}}), fillRect(){}
})})};
const { cityRoot } = buildRimavskaSobotaCity(new THREE.Scene(), {roads:local,buildings}, dem, mats);
delete globalThis.document;

const pavement = [], lanes = [];
let edges = 0;
cityRoot.traverse(({material,geometry}) => {
  if (!Object.values(mats).includes(material)) return;
  const { position:p,normal } = geometry.attributes;
  for (let i=0; i<p.count; i+=3) {
    const tri = [i,i+1,i+2].map(j=>[p.getX(j),p.getZ(j),p.getY(j)]);
    if (!tri.some(([x,z])=>x>-438 && x<-389 && z>-141 && z<-96)) continue;
    if (material !== mats.sidewalk) { lanes.push(tri); continue; }
    const heights = tri.map(([x,z,y])=>y-dem.heightAt(x,z));
    if (normal.getY(i)<.9) {
      assert(Math.min(...heights)<-.19,'Exposed sidewalk edge above ground');
      edges++;
    } else {
      // Residential street level is +17 cm and the curb rise is 11 cm.
      assert(heights.every(h=>Math.min(Math.abs(h-.17),Math.abs(h-.28))<.006),
        'Sidewalk diverges from DEM');
      pavement.push(tri);
    }
  }
});
assert(pavement.length && lanes.length && edges);

// Separating axes of two convex polygons. Allow 1 mm for shared float32
// vertices on the asphalt boundary. A raised curb is part of the sidewalk.
function separated(a,b) {
  return a.some(([x,z],i)=>{
    const [u,v] = a[(i+1)%a.length];
    const project = ([px,pz])=>((px-x)*(z-v)+(pz-z)*(u-x))/Math.hypot(x-u,z-v);
    const left = a.map(project), right = b.map(project);
    return Math.max(...left)<=Math.min(...right)+.001 || Math.max(...right)<=Math.min(...left)+.001;
  });
}
for (const walk of pavement) {
  for (const road of lanes) assert(separated(walk,road)||separated(road,walk),'Paving over asphalt');
  // Require a separating axis even for the full hulls of the adjoining
  // structures. No under-plinth allowance on this side of the square.
  for (const id of [3124,2183]) {
    const wall = buildings[id].p;
    assert(separated(walk,wall)||separated(wall,walk),'Paving crosses building '+id);
  }
}

// Sample the fitted palace wall every 5 cm, including the tapered corner.
// Away from the intersection at least 2.8 m of paving must reach the wall.
const c = Math.cos(.619), s = Math.sin(.619);
for (let i=0; i<=780; i++) {
  const v = -i/20;
  for (const setback of (v>-3 ? [0,.5,1] : [0,.5,1,1.5,2,2.5,2.8])) {
    const u = -.4+.073*v-setback;
    const px = -404.6+u*c+v*s, pz = -106.7-u*s+v*c;
    const hit = pavement.some(t=>t.every(([x,z],j)=>{
      const [a,b] = t[(j+1)%3];
      return (px-x)*(b-z)-(pz-z)*(a-x)>=-1e-6;
    }));
    assert(hit,'Gap along Hatvaniho at '+[px,pz]);
  }
}
console.log({ pavement:pavement.length, lanes:lanes.length, edges, samplesAlongWall:781 });

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// OSM node identifiers © OpenStreetMap contributors (ODbL). Cross-checked
// with Ortofotomozaika SR 2024 © GKÚ Bratislava, NLC. Coordinates in the
// registered city grid, Y at the centre of the printed area above local ground.
// The V panel and three pylons also have SRF1 returns. At Šibeničný vrch
// only the position, orientation and width are known; height is a model.
// Adjacent panels were fitted independently to the two runs of returns on
// each line. Keep permanent IDs so signed artwork survives later refinements.
const placements = [
  // id, label, type, x, z, yaw, width, height, centre, viewing point
  ['osm_13507225705', 'P. Hostinského · dvojplocha', 'v', -212.54, 753.19, -2.03, 8.5, 4.3, 16.2, -216, 726],
  ['osm_9739679292', 'Šibeničný vrch · billboard', 'double', 1157.36, -233.74, -1.555, 5.1, 2.4, 3.4, 1141, -244.6],
  // t_1_-12, tangent (0.642, -0.767). Local road lies ~2.6 m above the base DEM.
  ['srf_kosicka_1', 'Košická cesta · billboard 1', 'panel', 94.23, -898.43, -2.268, 5.1, 2.4, 3.6, 82, -910],
  ['srf_kosicka_2', 'Košická cesta · billboard 2', 'panel', 97.89, -902.81, -2.268, 5.1, 2.4, 3.6, 85, -913],
  // t_-19_-6, tangent (0.806, 0.591). Two tall signs above the car park.
  ['srf_cukrovarska_1', 'Cukrovarská · billboard 1', 'panel', -1507.44, -417.94, -.633, 5.1, 2.4, 6.4, -1520, -401],
  ['srf_cukrovarska_2', 'Cukrovarská · billboard 2', 'panel', -1502.25, -414.13, -.633, 5.1, 2.4, 6.4, -1515, -397],
  ['osm_12564975353', 'Cukrovarská · totem', 'totem', -1752.5, -598.09, -2.107, 1.9, 7.3, 4.0, -1771.9, -594.21],
  ['osm_12645142629', 'Košická cesta · totem', 'totem', 19.56, -949.09, -1.983, 2.5, 6.5, 3.8, 8.21, -966.73],
  ['osm_13361563476', 'Školská · totem', 'totem', 1024.57, 1028.24, -2.338, 1.5, 5.9, 3.2, 1009, 1024],
];

export const roadsideSlots = placements.map(([id,label,roadside,x,z,rotY,w,h,yOff,viewX,viewZ]) => ({
  id,label,roadside,x,z,rotY,w,h,yOff,viewX,viewZ,
  builtin:true, enabled:true, mode:'text', title:'', subtitle:'', imageData:'', url:'',
  bg:'#d5d5cd', fg:'#182027', glow:false,
}));

// Where the printed faces of a board sit, in the board's own frame: `u` along
// the board, `yaw` about the vertical, `depth` of the cabinet (the print is on
// its front), `reverse` when the back carries a print too. Shared by the
// model below and by anything that hangs artwork on the real faces.
export function roadsidePanels(slot, w) {
  if (slot.roadside === 'v') {
    const angle = 1.27, offset = (w/2+.16)*Math.cos(angle)+.11;
    return [-1,1].map(side => ({ u:side*offset, yaw:side*angle, depth:.23, reverse:false }));
  }
  if (slot.roadside === 'totem') return [{ u:0, yaw:0, depth:.49, reverse:true }];
  return [{ u:0, yaw:0, depth:.24, reverse:slot.roadside === 'double' }];
}

// One pickable mesh per site, even from the opposite approach. Each face
// has outward winding and its own UVs so the reverse is never mirror text.
export function roadsideGeometry(slot, w, h, dem) {
  const frames = [], faces = [];
  const box = (dx,dy,dz) => new THREE.BoxGeometry(dx,dy,dz);
  const post = (u,d,width,depth,top) => {
    const c = Math.cos(slot.rotY), s = Math.sin(slot.rotY);
    const bottom = dem.heightAt(slot.x+c*u+s*d, slot.z-s*u+c*d)
      - dem.heightAt(slot.x,slot.z) - slot.yOff - .25;
    if (bottom < top) frames.push(box(width,top-bottom,depth).translate(u,(bottom+top)/2,d));
  };
  const panel = (u,yaw,depth,reverse=false) => {
    frames.push(box(w+.15,h+.15,depth).rotateY(yaw).translate(u,0,0));
    for (const angle of reverse ? [yaw,yaw+Math.PI] : [yaw]) {
      faces.push(new THREE.PlaneGeometry(w,h).translate(0,0,depth/2+.012).rotateY(angle).translate(u,0,0));
    }
  };
  if (slot.roadside === 'v') {
    const angle = 1.27, offset = (w/2+.16)*Math.cos(angle)+.11;
    for (const side of [-1,1]) panel(side*offset,side*angle,.23);
    post(0,-.8,1.05,1.05,.08);
    for (const d of [-.8,.8]) frames.push(box(2*offset+.7,.32,.28).translate(0,0,d));
  } else if (slot.roadside === 'totem') {
    panel(0,0,.49,true);
    post(0,0,w*.94,.45,-h/2);
  } else {
    panel(0,0,.24,slot.roadside === 'double');
    for (const u of [-w*.28,w*.28]) post(u,0,.16,.18,-h/2);
  }
  return { frame:mergeGeometries(frames), face:mergeGeometries(faces) };
}

import {terrainInset} from './terrainInset.js';
import grade from '../data/narcisova-ground.json' with {type:'json'};

// Local DMR inset at the Narcisová works. The 31.5 m source grid runs
// diagonally through two roofs here. Keep it intact for registering SRF1.
// The render mesh uses 4 x 4 subcells per 15.75 m terrain quad. The new
// heights are deltas above the same bilinear DEM, in millimetres.
const patch=terrainInset(grade);

// Activated when the 3D city is assembled. Standalone DemField samplers
// in the scan pipeline continue to see the original registration heights.
export function rebaseNarcisova(models,dem){
  if(dem.res!==grade.res||dem.span!==grade.span||dem.centerMeters!==grade.center_m)return;
  dem.narcisovaGround=patch;
  for(const b of models){
    if(!grade.ids.includes(b.i)||!b.p?.length||b.p.some(v=>!patch.replaces(...v)))continue;
    const heights=b.p.map(v=>dem.heightAt(...v));
    // These seven polygons have no street-tagged edges. Use the same
    // vertex mean as compile_buildings_3d.py and the low corner for BU.
    b.y0=+Math.min(...heights).toFixed(2);
    b.yg=+(heights.reduce((s,v)=>s+v,0)/heights.length).toFixed(2);
    b.narcisovaGrade=true;
    if(b.i===5782&&b.zbgis==='4D0210E0-D27B-48FE-AA66-30DB29D960A9'){
      b.h=+(3-.08-(b.yg-b.y0)).toFixed(2);
      b.calibrated=true;
    }
  }
}

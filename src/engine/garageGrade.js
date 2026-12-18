import grade from '../data/garage-grade.json' with {type:'json'};

// The six garage rows at Sídlisko Rimava lie in a false depression in
// the coarse grid. Apply the registered road fit once, to the private
// copy of the DEM. Keep its native 31.5 m bilinear cells so the terrain,
// streets, colliders and vehicles all interpolate the same elevations.
const corrected = new WeakSet();
const patches=[grade,grade.sobotka,grade.court].filter(Boolean);
export function applyGarageGrade(field, source) {
  if (source.res!==grade.res || source.span!==grade.span ||
      source.center_m!==grade.center_m || corrected.has(field)) return;
  for (const patch of patches) for (const [j,line] of patch.delta.entries()) {
    const start=(patch.row+j)*field.res+patch.col;
    for (const [i,dy] of line.entries()) field.h[start+i]+=dy;
  }
  corrected.add(field);
}

function affected([x,z]) {
  const scale=(grade.res-1)/grade.span;
  const i=Math.floor((x+grade.span/2)*scale);
  const j=Math.floor((z+grade.span/2)*scale);
  return patches.some(({col,row,delta})=>
    delta[j-row]?.[i-col] || delta[j-row]?.[i-col+1] ||
    delta[j-row+1]?.[i-col] || delta[j-row+1]?.[i-col+1]);
}

// Recompute only baked anchors that sample a modified DEM cell. Use the
// street midpoints and fallback to vertices, as in compile_buildings_3d.py.
// Run before fitting roofs to absolute survey elevations.
export function rebaseGarageZone(models,dem) {
  if(!corrected.has(dem))return;
  for(const b of models) {
    if(!b.p?.some(affected))continue;
    const heights=b.p.map(([x,z])=>dem.heightAt(x,z));
    const street=[];
    for(const [i,[x,z]] of b.p.entries()) {
      if(!(b.f?.[i]&2))continue;
      const [u,v]=b.p[(i+1)%b.p.length];
      street.push(dem.heightAt((x+u)/2,(z+v)/2));
    }
    const samples=street.length ? street : heights;
    b.y0=Math.min(...heights);
    b.yg=samples.reduce((a,v)=>a+v,0)/samples.length;
  }
}

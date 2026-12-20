// Plan dimensions are in metres. Only the openings are suppressed. The original
// perimeter (including the sides of each lift core) stays in the solid shell.
const cache = new WeakMap();
const empty = new Set();

// These shallow stair landings have visible glazing above the entry. Each
// pair is building ID -> individual face IDs from rs-scan-facades.json
// (photoKeys, atlas + UV rectangle at facades[building + '_' + face]).
// Never infer glazing from the neighbouring landing or put it on the returns.
const glazedLandings = {
  2201: [13,17],
  855: [6,10,18],
  // The left stair strip alone is glazed. SRF1 confirms its depth
  // separately from the solid lift on the right, see estateFacades70.
  927: [1,5,13,17,26,35],
  929: [21,33,37,41,45,49,53],
  // The eight landing strips and the south loggias on 1751 are
  // separately verified in SRF1. Split balcony faces are opened
  // only on the joined wall in svoboduShell72.
  930: [0,4,8,12,16,20,24,30,34,39,44,49,53,58,63,69,73],
  931: [15,19],
  936: [32],
  // The opposite stairs no longer project to the roof on Gorkého.
  // The ochre recesses on 4885_9 and _13 and the split 4/5 remain.
  4885: [4,9,13],
};

// Česká. Each lift shares a wide front wall with the adjacent stair.
// In the SRF1 returns the orange lift strip stays solid through the
// full height. Only the narrow stack to its left is glazed. Distances
// follow the original p[i] -> p[i+1] direction, including map offsets.
const ceskaStairs={4:1.50,12:1.94,16:1.70,24:1.64,28:1.51,36:1.61,40:1.61,48:1.65};
export function landingGrid(id,edge){
  const axis=id===936 && ceskaStairs[edge];
  if(axis)return {windows:[[axis,.96]],balconies:[],landing:true};
}

function projections(p) {
  const count = p.length;
  const edges = p.map(([x, z], i) => {
    const [u, v] = p[(i+1) % count];
    return { x: u-x, z: v-z, length: Math.hypot(u-x, v-z) };
  });
  const candidates = [];
  for (let i=0; i<count; i++) {
    // Set up a local frame along the preceding flat stretch. A core comes
    // out of that plane and returns to it before the wall continues.
    const prev = edges[(i+count-1) % count];
    if (prev.length < 1.6) continue;
    const tx = prev.x / prev.length, tz = prev.z / prev.length;
    const along = e => tx*e.x + tz*e.z;
    const across = e => tx*e.z - tz*e.x;
    const rises = (x,z) => z > .15 && Math.abs(x) <= Math.max(.12,.48*z);
    if (!rises(along(edges[i]),across(edges[i]))) continue;

    // Ignore bays on the short ends of a slab. On square towers either axis
    // can carry a lift core. Extents in this local frame also handle rotation.
    let x0=Infinity, x1=-Infinity, z0=Infinity, z1=-Infinity;
    for (const [x,z] of p) {
      const t = tx*x + tz*z, n = tx*z - tz*x;
      x0 = Math.min(x0,t); x1 = Math.max(x1,t);
      z0 = Math.min(z0,n); z1 = Math.max(z1,n);
    }
    if (x1-x0 < .82*(z1-z0)) continue;
    let width=0, depth=0, peak=0, best;
    // Some surveyed cores have a stepped side and split collinear edges.
    // Prefer the complete return to the wall over its first shallow step.
    for (let k=0; k<Math.min(10,count-2); k++) {
      const e = edges[(i+k) % count], next = edges[(i+k+1) % count];
      const dx = along(e), dz = across(e);
      width += dx;
      depth += dz;
      peak = Math.max(peak,depth);
      if (dx < -.5 || depth < -.4 || peak > 6.4 || width > 5.85) break;
      if (k < 2 || width < 1.3 || !rises(dx,-dz)) continue;
      if (along(next) < 1.6 || Math.abs(across(next)) > .32*along(next)) continue;
      if (Math.abs(depth) > Math.max(.45,peak*.55)) continue;
      best = { start:i, size:k+1, width, depth:peak-depth/2, tx, tz };
    }
    if (best) candidates.push(best);
  }
  return candidates;
}

// The staggered towers at Sídlisko Rimava have paired solid end returns.
// Each ~4.5 m strip is recessed by ~1 m from the adjacent 16 m wall.
function towerReturns(p, blind) {
  const n = p.length;
  const lengths = p.map(([x,z],i) => Math.hypot(p[(i+1)%n][0]-x,p[(i+1)%n][1]-z));
  const returns = [];
  for (let i=0; i<n; i++) {
    if (lengths[i] < 4 || lengths[i] > 5.1) continue;
    for (const dir of [-1,1]) {
      const len = k => lengths[(i+dir*k+n)%n];
      if (len(1)<1.3 && len(2)>15 && len(2)<17 && len(-1)>10) returns.push(i);
    }
  }
  if (returns.length === 2) for (const index of returns) blind.add(index);
}

// Call after useMeasuredHeights. The same read-only Set is shared by the
// geometry, detail and lighting passes and uses original b.p edge indices.
export function blindEdges(b) {
  const {p, h, c} = b;
  if (!p || p.length < 8 || (c !== 'cinziak' && c !== 'tower')) return empty;
  const cached = cache.get(p);
  if (cached && cached.height === h && cached.type === c && cached.id === b.i) return cached.edges;
  // All photo IDs use the clockwise map ring. Normalize reversed inputs
  // before measuring the flanks, then map indices back to the caller's ring.
  let area = 0;
  for (let i=0; i<p.length; i++) {
    const [x,z] = p[i], [u,v] = p[(i+1)%p.length];
    area += x*v - z*u;
  }
  let edges = classify(area > 0 ? p.slice().reverse() : p, h, c, b.i);
  if (area > 0) edges = new Set([...edges].map(i => (2*p.length-2-i)%p.length));
  // The two measured projection faces are red loggias, opposite
  // the actual stair cores on Novomeského 1752.
  if(b.court158){edges.delete(7);edges.delete(11);}
  if(b.svobodu153){
    // 929_29 and registered traces behind the low flight on 929_17.
    // Only the left strip is glazed on each of the seven wide cores.
    edges.delete(15);edges.delete(29);
    // Opposite projected loggias have glazing in all 8 rows. Their
    // eligibility must not depend on the old 6 m false tower.
    edges.delete(4);edges.delete(8);
  }
  cache.set(p,{height:h,type:c,id:b.i,edges});
  return edges;
}

function classify(p, h, c, id) {
  const blind = new Set();
  if (c === 'tower') towerReturns(p,blind);
  const cores = projections(p);
  for (const core of cores) {
    const {start,size,width,depth,tx,tz} = core;
    // Low walk-ups with shallow glazed stair bays and deep rows of loggias
    // have a similar plan. Compare both elevations before closing the bay.
    if (h < 11 || (h < 15.5 && depth < 2.8)) continue;
    if (depth < .4 && h < 30) continue;
    if (width > 4.7 && depth < 1.5) continue;
    if (width > 2.3 && depth < 2.25 &&
        cores.some(q => q.depth >= 1.55 && q.depth > depth*1.5 && tx*q.tx+tz*q.tz < -.9)) continue;
    for (let k=0; k<size; k++) blind.add((start+k)%p.length);
  }
  for (const face of glazedLandings[id] ?? []) blind.delete(face);
  if(id===936)for(const edge of Object.keys(ceskaStairs).map(Number)){
    blind.delete(edge);
    blind.add(edge-1);
    blind.add(edge+1);
  }
  return blind;
}

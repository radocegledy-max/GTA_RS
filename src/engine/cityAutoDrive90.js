import { clampToWorld } from './worldBounds.js';

// Autonomous Non-Repeating Full-City Car Driver (v42.52)
// Builds a real intersection-split road graph from Rimavská Sobota OSM + Sobôtka + Kurinec
// drivable car streets and drives the active player vehicle smoothly across EVERY street
// without repeating already-visited segments (using Dijkstra shortest-transit only to exit
// dead-ends / exhausted sub-blocks and reach the nearest unvisited street).

const DRIVABLE_TYPES = new Set([
  'primary',
  'primary_link',
  'secondary',
  'secondary_link',
  'tertiary',
  'tertiary_link',
  'residential',
  'unclassified',
  'living_street',
]);

function dist2D(ax, az, bx, bz) {
  return Math.hypot(bx - ax, bz - az);
}

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function resamplePolyline(pts, maxStep = 5.5) {
  if (pts.length < 2) return pts.slice();
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const d = dist2D(ax, az, bx, bz);
    if (d < 0.05) continue;
    const steps = Math.max(1, Math.ceil(d / maxStep));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      out.push([ax + (bx - ax) * t, az + (bz - az) * t]);
    }
  }
  return out;
}

function polylineLength(pts) {
  let sum = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    sum += dist2D(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
  }
  return sum;
}

function classifyDistrict(x, z) {
  if (z > 1850) return 'Kurinec – Zelená voda';
  if (x < -1650) return 'Sobôtka';
  if (x < -550 && z < 200) return 'Sídlisko Západ';
  if (x < -420 && z >= 200) return 'Malohontská';
  if (x > 250 && z < 150) return 'Rožňavská / Východ';
  if (x > 180 && z >= 150) return 'Šibeničný vrch / Školská';
  if (z > 160 && x >= -420 && x <= 250) return 'Sídlisko Rimava';
  return 'Centrum mesta';
}

// Build an intersection-split road graph keeping the largest connected component.
export function buildCityRoadGraph(osmRoads = [], kurinecRoads = []) {
  const rawRoads = [];
  for (const r of [...(osmRoads || []), ...(kurinecRoads || [])]) {
    if (!r || !DRIVABLE_TYPES.has(r.t) || !Array.isArray(r.p) || r.p.length < 2) continue;
    const clean = [];
    for (const pt of r.p) {
      if (!Array.isArray(pt) || pt.length < 2) continue;
      const x = Number(pt[0]), z = Number(pt[1]);
      if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
      if (clean.length && dist2D(clean[clean.length - 1][0], clean[clean.length - 1][1], x, z) < 0.4) continue;
      clean.push([x, z]);
    }
    if (clean.length >= 2) {
      rawRoads.push({ pts: clean, name: r.n || '', type: r.t });
    }
  }

  // 1. Snap nearby road vertices (within 3.2 m) into shared graph vertices.
  const CELL = 3.2;
  const grid = new Map();
  const verts = []; // { x, z, sumX, sumZ, count }

  function snapVertex(x, z) {
    const gx = Math.floor(x / CELL);
    const gz = Math.floor(z / CELL);
    let bestId = -1;
    let bestD = 3.2;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const bucket = grid.get(`${gx + dx},${gz + dz}`);
        if (!bucket) continue;
        for (const id of bucket) {
          const v = verts[id];
          const d = dist2D(x, z, v.x, v.z);
          if (d < bestD) {
            bestD = d;
            bestId = id;
          }
        }
      }
    }
    if (bestId >= 0) {
      const v = verts[bestId];
      v.sumX += x;
      v.sumZ += z;
      v.count++;
      v.x = v.sumX / v.count;
      v.z = v.sumZ / v.count;
      return bestId;
    }
    const id = verts.length;
    verts.push({ x, z, sumX: x, sumZ: z, count: 1 });
    const key = `${gx},${gz}`;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(id);
    return id;
  }

  // Map every road polyline to vertex IDs and count incidence so intersections are detected.
  const mappedRoads = rawRoads.map(r => {
    const vids = [];
    for (const [x, z] of r.pts) {
      const id = snapVertex(x, z);
      if (!vids.length || vids[vids.length - 1] !== id) vids.push(id);
    }
    return { ...r, vids };
  });

  // Also detect T-junctions where a road endpoint lands within 4.5 m of another road's segment.
  const vertIncidentCount = new Int32Array(verts.length);
  for (const r of mappedRoads) {
    if (r.vids.length < 2) continue;
    // Endpoints always split
    vertIncidentCount[r.vids[0]] += 2;
    vertIncidentCount[r.vids[r.vids.length - 1]] += 2;
    for (let i = 1; i < r.vids.length - 1; i++) {
      vertIncidentCount[r.vids[i]] += 1;
    }
  }

  // Also project endpoints onto nearby road segments to stitch T-junctions cleanly.
  const segGrid = new Map();
  const SEG_CELL = 25;
  for (let ri = 0; ri < mappedRoads.length; ri++) {
    const vids = mappedRoads[ri].vids;
    for (let si = 0; si < vids.length - 1; si++) {
      const a = verts[vids[si]], b = verts[vids[si + 1]];
      const minX = Math.floor(Math.min(a.x, b.x) / SEG_CELL);
      const maxX = Math.floor(Math.max(a.x, b.x) / SEG_CELL);
      const minZ = Math.floor(Math.min(a.z, b.z) / SEG_CELL);
      const maxZ = Math.floor(Math.max(a.z, b.z) / SEG_CELL);
      for (let gx = minX; gx <= maxX; gx++) {
        for (let gz = minZ; gz <= maxZ; gz++) {
          const k = `${gx},${gz}`;
          if (!segGrid.has(k)) segGrid.set(k, []);
          segGrid.get(k).push([ri, si]);
        }
      }
    }
  }

  const extraSplits = new Map(); // "ri,si" -> [{ t, vid }]
  for (let ri = 0; ri < mappedRoads.length; ri++) {
    const vids = mappedRoads[ri].vids;
    if (vids.length < 2) continue;
    for (const endVid of [vids[0], vids[vids.length - 1]]) {
      const p = verts[endVid];
      const gx = Math.floor(p.x / SEG_CELL);
      const gz = Math.floor(p.z / SEG_CELL);
      const bucket = segGrid.get(`${gx},${gz}`);
      if (!bucket) continue;
      let best = null;
      for (const [ori, osi] of bucket) {
        if (ori === ri) continue;
        const ov = mappedRoads[ori].vids;
        const va = ov[osi], vb = ov[osi + 1];
        if (va === endVid || vb === endVid) continue;
        const a = verts[va], b = verts[vb];
        const dx = b.x - a.x, dz = b.z - a.z;
        const l2 = dx * dx + dz * dz;
        if (l2 < 1.0) continue;
        const t = ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2;
        if (t <= 0.06 || t >= 0.94) continue;
        const px = a.x + dx * t, pz = a.z + dz * t;
        const d = dist2D(p.x, p.z, px, pz);
        if (d < 4.5 && (!best || d < best.d)) {
          best = { ori, osi, t, d };
        }
      }
      if (best) {
        const key = `${best.ori},${best.osi}`;
        if (!extraSplits.has(key)) extraSplits.set(key, []);
        extraSplits.get(key).push({ t: best.t, vid: endVid });
        vertIncidentCount[endVid] += 2;
      }
    }
  }

  // Rebuild mappedRoads with T-junction splits inserted
  for (let ri = 0; ri < mappedRoads.length; ri++) {
    const vids = mappedRoads[ri].vids;
    if (vids.length < 2) continue;
    const expanded = [vids[0]];
    for (let si = 0; si < vids.length - 1; si++) {
      const splits = extraSplits.get(`${ri},${si}`);
      if (splits?.length) {
        splits.sort((a, b) => a.t - b.t);
        for (const sp of splits) {
          if (expanded[expanded.length - 1] !== sp.vid) expanded.push(sp.vid);
        }
      }
      if (expanded[expanded.length - 1] !== vids[si + 1]) expanded.push(vids[si + 1]);
    }
    mappedRoads[ri].vids = expanded;
  }

  // 2. Split every road at intersection vertices (vertIncidentCount >= 2) into edges.
  const rawEdges = [];
  const edgeDedup = new Set();

  for (const r of mappedRoads) {
    const vids = r.vids;
    if (vids.length < 2) continue;
    let startIdx = 0;
    for (let i = 1; i < vids.length; i++) {
      const isEnd = i === vids.length - 1;
      const isJunction = vertIncidentCount[vids[i]] >= 2;
      if (!isEnd && !isJunction) continue;

      const u = vids[startIdx];
      const v = vids[i];
      if (u !== v) {
        const segPts = [];
        for (let k = startIdx; k <= i; k++) {
          segPts.push([verts[vids[k]].x, verts[vids[k]].z]);
        }
        const len = polylineLength(segPts);
        if (len >= 7.0) {
          const mid = segPts[Math.floor(segPts.length / 2)];
          const key = `${Math.min(u, v)}_${Math.max(u, v)}_${Math.round(mid[0] / 4)}_${Math.round(mid[1] / 4)}`;
          if (!edgeDedup.has(key)) {
            edgeDedup.add(key);
            const pts = resamplePolyline(segPts, 5.5);
            rawEdges.push({
              u,
              v,
              pts,
              length: len,
              name: r.name || '',
              type: r.type,
              midX: mid[0],
              midZ: mid[1],
              district: classifyDistrict(mid[0], mid[1]),
            });
          }
        }
      }
      startIdx = i;
    }
  }

  // 3. Extract the largest connected component so every target road is 100% reachable!
  const adjAll = new Map();
  for (let ei = 0; ei < rawEdges.length; ei++) {
    const e = rawEdges[ei];
    if (!adjAll.has(e.u)) adjAll.set(e.u, []);
    if (!adjAll.has(e.v)) adjAll.set(e.v, []);
    adjAll.get(e.u).push(ei);
    adjAll.get(e.v).push(ei);
  }

  const seenNode = new Set();
  let bestCompNodes = new Set();
  for (const nid of adjAll.keys()) {
    if (seenNode.has(nid)) continue;
    const comp = new Set([nid]);
    const q = [nid];
    seenNode.add(nid);
    while (q.length) {
      const cur = q.shift();
      for (const ei of adjAll.get(cur) || []) {
        const e = rawEdges[ei];
        const nxt = e.u === cur ? e.v : e.u;
        if (!seenNode.has(nxt)) {
          seenNode.add(nxt);
          comp.add(nxt);
          q.push(nxt);
        }
      }
    }
    if (comp.size > bestCompNodes.size) bestCompNodes = comp;
  }

  // Compact node & edge IDs for the main connected network
  const nodeMap = new Map();
  const nodes = [];
  const edges = [];
  const adj = [];

  function getNode(oldId) {
    if (nodeMap.has(oldId)) return nodeMap.get(oldId);
    const id = nodes.length;
    nodeMap.set(oldId, id);
    nodes.push({ id, x: verts[oldId].x, z: verts[oldId].z });
    adj.push([]);
    return id;
  }

  let totalLengthM = 0;
  for (const e of rawEdges) {
    if (!bestCompNodes.has(e.u) || !bestCompNodes.has(e.v)) continue;
    const u = getNode(e.u);
    const v = getNode(e.v);
    const id = edges.length;
    const edge = {
      id,
      u,
      v,
      pts: e.pts,
      length: e.length,
      name: e.name,
      type: e.type,
      midX: e.midX,
      midZ: e.midZ,
      district: e.district,
    };
    edges.push(edge);
    adj[u].push({ edgeId: id, to: v, forward: true });
    adj[v].push({ edgeId: id, to: u, forward: false });
    totalLengthM += e.length;
  }

  return { nodes, edges, adj, totalLengthM };
}

function getEdgePoints(edge, forward) {
  return forward ? edge.pts : [...edge.pts].reverse();
}

function edgeExitDir(edge, forward) {
  const pts = getEdgePoints(edge, forward);
  const n = pts.length;
  const a = pts[Math.max(0, n - 2)];
  const b = pts[n - 1];
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const l = Math.hypot(dx, dz) || 1;
  return [dx / l, dz / l];
}

function edgeEntryDir(edge, forward) {
  const pts = getEdgePoints(edge, forward);
  const a = pts[0];
  const b = pts[Math.min(pts.length - 1, 1)];
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const l = Math.hypot(dx, dz) || 1;
  return [dx / l, dz / l];
}

function offsetTrackPoint(pts, idx, laneOffset) {
  const n = pts.length;
  const p = pts[idx];
  const prev = pts[Math.max(0, idx - 1)];
  const next = pts[Math.min(n - 1, idx + 1)];
  const tx = next[0] - prev[0];
  const tz = next[1] - prev[1];
  const l = Math.hypot(tx, tz) || 1;
  // Right-hand side in Three.js XZ (where +X is East, +Z is South, heading 0 is +Z):
  // Moving along (tx/l, tz/l), right vector is (-tz/l, tx/l).
  const rx = -tz / l;
  const rz = tx / l;
  // Taper lane offset cleanly to 0 near endpoints so turns across junctions are smooth.
  const edgeFade = Math.min(1, idx / 2, (n - 1 - idx) / 2);
  const off = laneOffset * edgeFade;
  return [p[0] + rx * off, p[1] + rz * off];
}

export function createCityAutoDrive90(osmRoads, kurinecRoads, callbacks = {}) {
  const graph = buildCityRoadGraph(osmRoads, kurinecRoads);
  const visitedEdges = new Set();
  const visitedStreets = new Set();

  let active = false;
  let paused = false;
  let speedMult = 1.0; // cycles 1.0 -> 1.5 -> 2.0
  let totalDrivenM = 0;
  let visitedLengthM = 0;

  let currentLeg = null;   // { edgeId, forward, pts, wpIdx, laneOffset, isTransit }
  let nextLeg = null;      // pre-planned next edge for smooth junction lookahead
  let transitQueue = [];   // [{ edgeId, forward }]
  let completedAll = false;
  let lastStreetName = '';
  let lastDistrict = 'Centrum mesta';

  // Stuck watchdog state
  let stuckTimer = 0;
  let lastWatchX = 0;
  let lastWatchZ = 0;

  function markVisited(edgeId) {
    if (visitedEdges.has(edgeId)) return;
    visitedEdges.add(edgeId);
    const e = graph.edges[edgeId];
    if (e) {
      visitedLengthM += e.length;
      if (e.name) visitedStreets.add(e.name);
    }
  }

  function laneOffsetFor(edge) {
    if (edge.type === 'primary' || edge.type === 'secondary' || edge.type === 'tertiary') return 1.25;
    if (edge.type === 'unclassified') return 0.90;
    return 0.65;
  }

  function makeLeg(edgeId, forward, isTransit = false) {
    const e = graph.edges[edgeId];
    const rawPts = getEdgePoints(e, forward);
    const laneOffset = laneOffsetFor(e);
    const pts = rawPts.map((_, idx) => offsetTrackPoint(rawPts, idx, laneOffset));
    return {
      edgeId,
      forward,
      toNode: forward ? e.v : e.u,
      fromNode: forward ? e.u : e.v,
      pts,
      wpIdx: 1,
      laneOffset,
      isTransit,
      name: e.name || e.district,
      district: e.district,
    };
  }

  // Dijkstra shortest-distance path from startNode to nearest node touching an unvisited edge.
  function findShortestTransitToUnvisited(startNode) {
    const n = graph.nodes.length;
    const dist = new Float64Array(n).fill(Infinity);
    const prevNode = new Int32Array(n).fill(-1);
    const prevEdge = new Int32Array(n).fill(-1);
    const prevFwd = new Uint8Array(n);
    const done = new Uint8Array(n);

    dist[startNode] = 0;
    // Simple binary-heap-free scan is super fast for <2000 nodes (<0.5 ms)
    const open = [startNode];
    let targetNode = -1;

    while (open.length) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) {
        if (dist[open[i]] < dist[open[bi]]) bi = i;
      }
      const u = open.splice(bi, 1)[0];
      if (done[u]) continue;
      done[u] = 1;

      if (u !== startNode) {
        const hasUnvisited = graph.adj[u].some(a => !visitedEdges.has(a.edgeId));
        if (hasUnvisited) {
          targetNode = u;
          break;
        }
      }

      for (const a of graph.adj[u]) {
        const w = graph.edges[a.edgeId].length;
        const nd = dist[u] + w;
        if (nd < dist[a.to]) {
          dist[a.to] = nd;
          prevNode[a.to] = u;
          prevEdge[a.to] = a.edgeId;
          prevFwd[a.to] = a.forward ? 1 : 0;
          open.push(a.to);
        }
      }
    }

    if (targetNode < 0) return null;
    const path = [];
    let cur = targetNode;
    while (cur !== startNode && prevNode[cur] >= 0) {
      path.push({ edgeId: prevEdge[cur], forward: !!prevFwd[cur], isTransit: true });
      cur = prevNode[cur];
    }
    path.reverse();
    return path;
  }

  // Choose the next non-repeating edge departing from node `nodeId` given incoming direction.
  function planNextFrom(nodeId, inDirX, inDirZ, lastEdgeId = -1) {
    if (transitQueue.length) {
      const nxt = transitQueue.shift();
      return makeLeg(nxt.edgeId, nxt.forward, true);
    }

    // 1. Prefer any unvisited incident edge (NEVER repeats a street when an unvisited one is adjacent!)
    const candidates = (graph.adj[nodeId] || []).filter(a => !visitedEdges.has(a.edgeId));
    if (candidates.length) {
      let best = null;
      let bestScore = -Infinity;
      for (const c of candidates) {
        const e = graph.edges[c.edgeId];
        const [ex, ez] = edgeEntryDir(e, c.forward);
        const dot = inDirX * ex + inDirZ * ez; // +1 straight, 0 90-deg turn, -1 U-turn
        // Prefer smooth continuation, staying on same named street / district, and avoiding dead-end oscillation
        const sameStreetBonus = lastStreetName && e.name === lastStreetName ? 0.45 : 0;
        const sameDistrictBonus = e.district === lastDistrict ? 0.30 : 0;
        const nextDeg = (graph.adj[c.to] || []).filter(a => !visitedEdges.has(a.edgeId) && a.edgeId !== c.edgeId).length;
        // Slightly prefer finishing leaf dead-ends immediately if right here so we don't come back for them later!
        const leafFinishBonus = nextDeg === 0 ? 0.35 : 0.15;
        const score = dot * 1.4 + sameStreetBonus + sameDistrictBonus + leafFinishBonus;
        if (score > bestScore) {
          bestScore = score;
          best = c;
        }
      }
      if (best) return makeLeg(best.edgeId, best.forward, false);
    }

    // 2. All incident edges already visited -> Dijkstra shortest transit to nearest unvisited street!
    if (visitedEdges.size >= graph.edges.length) {
      completedAll = true;
      return null;
    }

    const transit = findShortestTransitToUnvisited(nodeId);
    if (!transit || !transit.length) {
      completedAll = true;
      return null;
    }
    transitQueue = transit.slice(1);
    return makeLeg(transit[0].edgeId, transit[0].forward, true);
  }

  // Find closest graph edge to vehicle's current (x, z) and align heading to start smoothly.
  function pickInitialLeg(vx, vz, heading) {
    let best = null;
    let bestDist = Infinity;
    const hdx = Math.sin(heading);
    const hdz = Math.cos(heading);

    for (const e of graph.edges) {
      // Prefer unvisited edges if any are within 90 m
      const penalty = visitedEdges.has(e.id) ? 85 : 0;
      for (let i = 0; i < e.pts.length; i++) {
        const d = dist2D(vx, vz, e.pts[i][0], e.pts[i][1]) + penalty;
        if (d < bestDist) {
          bestDist = d;
          best = { edge: e, ptIdx: i };
        }
      }
    }
    if (!best) return null;
    const e = best.edge;
    // Choose direction closest to vehicle's current heading
    const i0 = Math.max(0, best.ptIdx - 1);
    const i1 = Math.min(e.pts.length - 1, best.ptIdx + 1);
    const dx = e.pts[i1][0] - e.pts[i0][0];
    const dz = e.pts[i1][1] - e.pts[i0][1];
    const l = Math.hypot(dx, dz) || 1;
    const forward = (dx / l) * hdx + (dz / l) * hdz >= 0;

    const leg = makeLeg(e.id, forward, false);
    // Start at nearest waypoint along the leg
    let closestIdx = 0;
    let minD = Infinity;
    for (let i = 0; i < leg.pts.length; i++) {
      const d = dist2D(vx, vz, leg.pts[i][0], leg.pts[i][1]);
      if (d < minD) { minD = d; closestIdx = i; }
    }
    leg.wpIdx = Math.min(leg.pts.length - 1, closestIdx + 1);
    return leg;
  }

  function start(vehicle) {
    if (!graph.edges.length || !vehicle) return false;
    active = true;
    paused = false;
    completedAll = false;
    transitQueue = [];

    currentLeg = pickInitialLeg(vehicle.pos.x, vehicle.pos.z, vehicle.heading);
    if (!currentLeg) return false;

    // Snap car smoothly onto the starting road point if currently off-road (e.g. Hlavné námestie plaza)
    const startPt = currentLeg.pts[Math.max(0, currentLeg.wpIdx - 1)];
    const targetPt = currentLeg.pts[currentLeg.wpIdx];
    const distToRoad = dist2D(vehicle.pos.x, vehicle.pos.z, startPt[0], startPt[1]);
    if (distToRoad > 9.0) {
      vehicle.pos.x = startPt[0];
      vehicle.pos.z = startPt[1];
      vehicle.heading = Math.atan2(targetPt[0] - startPt[0], targetPt[1] - startPt[1]);
      vehicle.speed = 2.0;
    }
    markVisited(currentLeg.edgeId);
    lastStreetName = currentLeg.name;
    lastDistrict = currentLeg.district;

    const [ex, ez] = edgeExitDir(graph.edges[currentLeg.edgeId], currentLeg.forward);
    nextLeg = planNextFrom(currentLeg.toNode, ex, ez, currentLeg.edgeId);
    stuckTimer = 0;
    lastWatchX = vehicle.pos.x;
    lastWatchZ = vehicle.pos.z;
    callbacks.onStateChange?.(getStats());
    return true;
  }

  function stop() {
    if (!active) return;
    active = false;
    paused = false;
    callbacks.onStateChange?.(getStats());
  }

  function togglePause() {
    if (!active) return;
    paused = !paused;
    callbacks.onStateChange?.(getStats());
  }

  function cycleSpeed() {
    speedMult = speedMult < 1.25 ? 1.5 : speedMult < 1.8 ? 2.0 : 1.0;
    callbacks.onStateChange?.(getStats());
    return speedMult;
  }

  function resetTour(vehicle) {
    visitedEdges.clear();
    visitedStreets.clear();
    visitedLengthM = 0;
    totalDrivenM = 0;
    completedAll = false;
    transitQueue = [];
    if (active && vehicle) start(vehicle);
    else callbacks.onStateChange?.(getStats());
  }

  // Jump cleanly to an unvisited road in a DIFFERENT district (great for exploring Sobôtka / Kurinec / Západ!)
  function jumpToNextDistrict(vehicle) {
    if (!vehicle || !graph.edges.length) return false;
    const unvisited = graph.edges.filter(e => !visitedEdges.has(e.id));
    if (!unvisited.length) {
      callbacks.onToast?.('🎉 Už si prešiel 100 % všetkých ulíc v meste!');
      return false;
    }
    const differentDistrict = unvisited.filter(e => e.district !== lastDistrict);
    const pool = differentDistrict.length ? differentDistrict : unvisited;
    // Prefer a road from a district far from current position so each click shows a new area
    pool.sort((a, b) => {
      const da = dist2D(vehicle.pos.x, vehicle.pos.z, a.midX, a.midZ);
      const db = dist2D(vehicle.pos.x, vehicle.pos.z, b.midX, b.midZ);
      return Math.abs(da - 900) - Math.abs(db - 900);
    });
    const chosen = pool[0];
    transitQueue = [];
    currentLeg = makeLeg(chosen.id, true, false);
    const p0 = currentLeg.pts[0];
    const p1 = currentLeg.pts[Math.min(1, currentLeg.pts.length - 1)];
    vehicle.pos.x = p0[0];
    vehicle.pos.z = p0[1];
    vehicle.heading = Math.atan2(p1[0] - p0[0], p1[1] - p0[1]);
    vehicle.speed = 6.0;
    vehicle.steerAngle = 0;
    markVisited(chosen.id);
    lastStreetName = currentLeg.name;
    lastDistrict = currentLeg.district;
    const [ex, ez] = edgeExitDir(chosen, true);
    nextLeg = planNextFrom(currentLeg.toNode, ex, ez, chosen.id);
    stuckTimer = 0;
    lastWatchX = vehicle.pos.x;
    lastWatchZ = vehicle.pos.z;
    callbacks.onToast?.(`⏭ Presun do štvrte: ${chosen.district}${chosen.name ? ' · ' + chosen.name : ''}`);
    callbacks.onStateChange?.(getStats());
    return true;
  }

  // Advance car smoothly along planned non-repeating route
  function step(vehicle, dt, colliderGrid) {
    if (!active || paused || !vehicle || !currentLeg) return false;
    if (!(dt > 0)) return false;
    const subDt = Math.min(dt, 0.05);

    // Advance waypoint index along current leg
    while (currentLeg.wpIdx < currentLeg.pts.length - 1) {
      const wp = currentLeg.pts[currentLeg.wpIdx];
      if (dist2D(vehicle.pos.x, vehicle.pos.z, wp[0], wp[1]) < 4.5) {
        currentLeg.wpIdx++;
      } else {
        break;
      }
    }

    // Reached end of current leg -> seamlessly transition to pre-planned nextLeg!
    const endPt = currentLeg.pts[currentLeg.pts.length - 1];
    if (currentLeg.wpIdx >= currentLeg.pts.length - 1 && dist2D(vehicle.pos.x, vehicle.pos.z, endPt[0], endPt[1]) < 5.5) {
      if (!nextLeg) {
        const [ex, ez] = edgeExitDir(graph.edges[currentLeg.edgeId], currentLeg.forward);
        nextLeg = planNextFrom(currentLeg.toNode, ex, ez, currentLeg.edgeId);
      }
      if (!nextLeg) {
        // 100% of all city roads covered!
        vehicle.speed = Math.max(0, vehicle.speed - 8 * subDt);
        completedAll = true;
        paused = true;
        callbacks.onToast?.('🎉 Auto-jazda dokončená! Prešiel si 100 % ulíc Rimavskej Soboty bez opakovania.');
        callbacks.onStateChange?.(getStats());
        return true;
      }
      currentLeg = nextLeg;
      markVisited(currentLeg.edgeId);
      lastStreetName = currentLeg.name;
      lastDistrict = currentLeg.district;
      const [ex, ez] = edgeExitDir(graph.edges[currentLeg.edgeId], currentLeg.forward);
      nextLeg = planNextFrom(currentLeg.toNode, ex, ez, currentLeg.edgeId);
      callbacks.onStateChange?.(getStats());
    }

    // Build short lookahead chain (remaining points of currentLeg + start of nextLeg)
    const lookDist = Math.max(5.2, Math.min(14.5, 5.2 + Math.abs(vehicle.speed) * 0.42));
    let targetX = endPt[0], targetZ = endPt[1];
    let accum = 0;
    let prevX = vehicle.pos.x, prevZ = vehicle.pos.z;
    let found = false;

    const chain = [];
    for (let i = currentLeg.wpIdx; i < currentLeg.pts.length; i++) chain.push(currentLeg.pts[i]);
    if (nextLeg) {
      for (let i = 1; i < Math.min(nextLeg.pts.length, 6); i++) chain.push(nextLeg.pts[i]);
    }

    for (const [cx, cz] of chain) {
      const seg = dist2D(prevX, prevZ, cx, cz);
      if (accum + seg >= lookDist) {
        const rem = Math.max(0, lookDist - accum);
        const f = seg > 1e-4 ? rem / seg : 1;
        targetX = prevX + (cx - prevX) * f;
        targetZ = prevZ + (cz - prevZ) * f;
        found = true;
        break;
      }
      accum += seg;
      prevX = cx;
      prevZ = cz;
    }
    if (!found && chain.length) {
      targetX = chain[chain.length - 1][0];
      targetZ = chain[chain.length - 1][1];
    }

    // Pure-Pursuit heading & curvature error
    const desiredHeading = Math.atan2(targetX - vehicle.pos.x, targetZ - vehicle.pos.z);
    const angleErr = wrapAngle(desiredHeading - vehicle.heading);
    const absErr = Math.abs(angleErr);

    // Smooth U-turn handling at cul-de-sac dead-ends (when absErr > 120 deg)
    const isUTurn = absErr > 2.05;
    const baseCruise = (currentLeg.isTransit ? 15.0 : 12.6) * speedMult; // ~45 km/h normal, ~54 km/h transit
    let targetSpeed = baseCruise;
    if (isUTurn) {
      targetSpeed = 5.2;
    } else if (absErr > 0.75) {
      targetSpeed = 6.2 * Math.min(1.25, speedMult);
    } else if (absErr > 0.35) {
      targetSpeed = 9.2 * Math.min(1.4, speedMult);
    }

    // Accelerate or brake smoothly
    const braking = vehicle.speed > targetSpeed + 0.6;
    const rate = braking ? 9.5 : 5.2;
    if (vehicle.speed < targetSpeed) {
      vehicle.speed = Math.min(targetSpeed, vehicle.speed + rate * subDt);
    } else {
      vehicle.speed = Math.max(targetSpeed, vehicle.speed - rate * subDt);
    }

    // Smooth steering & yaw rate (physical wheelbase Ackermann curve + clean U-turn assist)
    const wb = vehicle.spec?.wheelbase || 2.68;
    const maxSteer = 0.64;
    const rawSteer = Math.max(-maxSteer, Math.min(maxSteer, angleErr * 1.45));
    vehicle.steerAngle = (vehicle.steerAngle || 0) + (rawSteer - (vehicle.steerAngle || 0)) * Math.min(1, subDt * 10);

    const maxYawRate = isUTurn ? 2.45 : Math.min(2.15, (Math.abs(vehicle.speed) / wb) * Math.tan(maxSteer) + 0.35);
    const yawStep = Math.max(-maxYawRate * subDt, Math.min(maxYawRate * subDt, angleErr * Math.min(1, subDt * (isUTurn ? 4.8 : 4.2))));
    vehicle.heading = wrapAngle(vehicle.heading + yawStep);

    // Advance car position
    const travel = vehicle.speed * subDt;
    const nextX = vehicle.pos.x + Math.sin(vehicle.heading) * travel;
    const nextZ = vehicle.pos.z + Math.cos(vehicle.heading) * travel;
    const [cx, cz] = clampToWorld(nextX, nextZ);
    vehicle.pos.x = cx;
    vehicle.pos.z = cz;

    // Gentle obstacle clearance: if a tight street edge nudges a building collider, pull smoothly toward road centerline
    if (colliderGrid?.resolve) {
      const hit = colliderGrid.resolve(vehicle.pos, 1.05);
      if (hit?.hit) {
        const wp = currentLeg.pts[Math.min(currentLeg.wpIdx, currentLeg.pts.length - 1)];
        vehicle.pos.x += (wp[0] - vehicle.pos.x) * 0.25;
        vehicle.pos.z += (wp[1] - vehicle.pos.z) * 0.25;
      }
    }

    totalDrivenM += Math.abs(travel);

    // Watchdog: guarantee zero stuck loops even on ultra-tight historic alleys
    stuckTimer += subDt;
    if (stuckTimer >= 2.2) {
      const moved = dist2D(vehicle.pos.x, vehicle.pos.z, lastWatchX, lastWatchZ);
      if (moved < 2.2) {
        const wp = currentLeg.pts[Math.min(currentLeg.wpIdx, currentLeg.pts.length - 1)];
        vehicle.pos.x = wp[0];
        vehicle.pos.z = wp[1];
        const nxt = currentLeg.pts[Math.min(currentLeg.wpIdx + 1, currentLeg.pts.length - 1)];
        if (nxt !== wp) vehicle.heading = Math.atan2(nxt[0] - wp[0], nxt[1] - wp[1]);
        vehicle.speed = 5.0;
      }
      stuckTimer = 0;
      lastWatchX = vehicle.pos.x;
      lastWatchZ = vehicle.pos.z;
    }

    return braking;
  }

  function getStats() {
    const totalEdges = graph.edges.length;
    const visitedCount = visitedEdges.size;
    const pct = totalEdges ? Math.min(100, (visitedCount / totalEdges) * 100) : 0;
    return {
      active,
      paused,
      completedAll,
      speedMult,
      visitedEdges: visitedCount,
      totalEdges,
      pct,
      visitedKm: visitedLengthM / 1000,
      totalKm: graph.totalLengthM / 1000,
      drivenKm: totalDrivenM / 1000,
      uniqueStreets: visitedStreets.size,
      streetName: currentLeg?.name || lastStreetName || 'Rimavská Sobota',
      district: currentLeg?.district || lastDistrict,
      isTransit: !!currentLeg?.isTransit,
    };
  }

  return {
    graph,
    start,
    stop,
    togglePause,
    cycleSpeed,
    resetTour,
    jumpToNextDistrict,
    step,
    isActive: () => active,
    isPaused: () => paused,
    getStats,
  };
}

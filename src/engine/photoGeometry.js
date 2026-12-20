// RS_billa, 11 May 2026. Preserve original edge IDs for the other scan atlases.
// Offsets in metres along the outward normal, sampled every 10 m.
export const officeDepths2795=Object.freeze([-0.68, -0.61, -0.50, -0.34, -0.17, -0.13, 0.06, -0.17, -0.25, -0.12]);
const fronts = [{
  building: 2795, edge: 3,
  depths: officeDepths2795,
}];

export function fitFronts(buildings, scans, install) {
  const facades = { ...scans?.facades };
  for (const { building, edge, depths } of fronts) {
    const b = buildings.find(item => item.i === building);
    if (!b || b.p?.length!==5 || (!b.office2795 && (b.rf?.m !== 'flat' || b.rf.e))) continue;
    const [x, z] = b.p[edge];
    const [endX, endZ] = b.p[edge + 1];
    const length = Math.hypot(endX - x, endZ - z);
    const tx = (endX - x) / length, tz = (endZ - z) / length;
    const steps = [0, ...depths.map((_, i) => 5 + i * 10), length];
    const offsets = [depths[0], ...depths, depths.at(-1)];
    const vertices = steps.map((u, i) => [
      x + tx * u - tz * offsets[i], z + tz * u + tx * offsets[i],
    ]);
    const key = `photo_${building}_${edge}`;
    install(key);
    // The roof, collision polygon and wall panels must use the same outline.
    const extra = vertices.length - 2;
    for (let i = b.p.length - 1; i > edge; i--) {
      const old = `${building}_${i}`;
      if (facades[old]) facades[`${building}_${i + extra}`] = facades[old];
    }
    b.p.splice(edge, 2, ...vertices);
    b.f.splice(edge, 1, ...Array(extra + 1).fill(b.f[edge]));
    for (let i = 0; i < steps.length - 1; i++) {
      facades[`${building}_${edge + i}`] = [key, steps[i] / length, 0, steps[i+1] / length, 1];
    }
  }
  return { ...scans, facades };
}

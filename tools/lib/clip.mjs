/**
 * Thin wrappers over Clipper (robust integer polygon clipping + offsetting).
 * World coordinates are metres [x, z]; Clipper works on centimetre integers.
 */
import ClipperLib from 'clipper-lib';

const S = 100;
const { Clipper, ClipperOffset, PolyTree, ClipType, PolyType, PolyFillType, JoinType, EndType } = ClipperLib;

export const toPath = (pts) => pts.map((p) => ({ X: Math.round(p[0] * S), Y: Math.round(p[1] * S) }));
export const fromPath = (path) => path.map((p) => [p.X / S, p.Y / S]);

export function pathBounds(paths) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const path of paths) {
    for (const p of path) {
      if (p.X < minX) minX = p.X;
      if (p.X > maxX) maxX = p.X;
      if (p.Y < minY) minY = p.Y;
      if (p.Y > maxY) maxY = p.Y;
    }
  }
  return { minX: minX / S, minZ: minY / S, maxX: maxX / S, maxZ: maxY / S };
}

/** Buffer an open polyline into closed polygon path(s). */
export function bufferLine(pts, halfWidth, { round = true } = {}) {
  if (pts.length < 2) return [];
  const co = new ClipperOffset(2, 0.08 * S);
  co.AddPath(toPath(pts), round ? JoinType.jtRound : JoinType.jtMiter, round ? EndType.etOpenRound : EndType.etOpenButt);
  const out = [];
  co.Execute(out, halfWidth * S);
  return out;
}

/** Grow (delta > 0) or shrink (delta < 0) closed polygon paths. */
export function offsetPolys(paths, delta) {
  if (!paths.length) return [];
  const co = new ClipperOffset(2, 0.08 * S);
  co.AddPaths(paths, JoinType.jtMiter, EndType.etClosedPolygon);
  const out = [];
  co.Execute(out, delta * S);
  return out;
}

function run(type, subject, clip) {
  if (!subject.length) return [];
  const c = new Clipper();
  c.AddPaths(subject, PolyType.ptSubject, true);
  if (clip && clip.length) c.AddPaths(clip, PolyType.ptClip, true);
  const out = [];
  c.Execute(type, out, PolyFillType.pftNonZero, PolyFillType.pftNonZero);
  return out;
}

export const union = (paths) => run(ClipType.ctUnion, paths, null);
export const difference = (subject, clip) => (clip && clip.length ? run(ClipType.ctDifference, subject, clip) : subject);
export const intersection = (subject, clip) => run(ClipType.ctIntersection, subject, clip);

export function rectPath(minX, minZ, maxX, maxZ) {
  return toPath([[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]]);
}

/**
 * Resolve a soup of paths into polygons with holes: [{ outer: [[x,z]...], holes: [[[x,z]...]] }].
 * Slivers below `minArea` (m²) are dropped.
 */
export function toPolygons(paths, minArea = 0.05) {
  if (!paths.length) return [];
  const c = new Clipper();
  c.AddPaths(paths, PolyType.ptSubject, true);
  const tree = new PolyTree();
  c.Execute(ClipType.ctUnion, tree, PolyFillType.pftNonZero, PolyFillType.pftNonZero);
  const out = [];
  for (const ex of ClipperLib.JS.PolyTreeToExPolygons(tree)) {
    if (Math.abs(Clipper.Area(ex.outer)) / (S * S) < minArea) continue;
    out.push({
      outer: fromPath(ex.outer),
      holes: ex.holes.filter((h) => Math.abs(Clipper.Area(h)) / (S * S) >= minArea).map(fromPath),
    });
  }
  return out;
}

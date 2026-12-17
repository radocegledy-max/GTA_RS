import sills from '../data/rs-relief.json' with { type: 'json' };

// Only shallow sills are inferred. Keep glazing, joinery and their shadows
// in the photograph, and leave the rest of the original wall unobstructed.
export function addReveals(builder, id, edge, x0, z0, x1, z1, yStreet, yTop) {
  const openings = sills[id + '_' + edge];
  if (!openings) return;
  const length = Math.hypot(x1-x0, z1-z0);
  if (length < 0.1) return;
  const tx = (x1-x0)/length, tz = (z1-z0)/length;
  const out = [-tz,0,tx];
  const point = (u,h,d) => [x0 + tx*u - tz*d, h, z0 + tz*u + tx*d];
  const quad = (a,b,c,d,normal,w,h) => {
    builder.addQuad('trimWhite', a,b,c,d,[0,0],[w,0],[w,h],[0,h],normal);
  };
  for (const [left, right, v] of openings) {
    const l = left*length - 0.05, r = right*length + 0.05;
    const top = yStreet + v*(yTop-yStreet);
    const depth = 0.102, height = 0.055, drop = 0.012;
    // The back slopes very slightly to the outer lip for drainage.
    const a = point(l, top, 0), b = point(r, top, 0);
    const c = point(l, top-drop, depth), d = point(r, top-drop, depth);
    const e = point(l, top-height, 0), f = point(r, top-height, 0);
    const g = point(l, top-height, depth), h = point(r, top-height, depth);
    const slope = Math.atan2(drop, depth);
    quad(a,b,d,c,[out[0]*Math.sin(slope), Math.cos(slope), out[2]*Math.sin(slope)],r-l,depth);
    quad(e,f,h,g,[0,-1,0],r-l,depth);
    quad(g,h,d,c,out,r-l,height);
    quad(e,g,c,a,[-tx,0,-tz],depth,height);
    quad(f,h,d,b,[tx,0,tz],depth,height);
  }
}

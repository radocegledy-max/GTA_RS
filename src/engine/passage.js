// Škultétyho intersects the ground floor of RS_4529. The registered scan
// shows a ~6.6 m wide passage from edges 32/33 to 15. The lowest beam is
// 3.24 m above the local street, independently of upper storey edits.
export function addPassage(b, builder, grid) {
  const p = b.p;
  const length = i => Math.hypot(p[i+1][0]-p[i][0],p[i+1][1]-p[i][1]);
  const along = (i,d) => p[i].map((v,j)=>v+(p[i+1][j]-v)*d/length(i));
  const h = Math.min(3.24, b.h - .16);
  if (h < 2.15 || p.length !== 38) return null;
  const openings = {
    32:[.26,length(32),h],
    33:[0,length(33),h],
    15:[8.86,15.65,h],
  };
  const a=along(32,.26), m=p[33], c=p[34], d=along(15,8.86), e=along(15,15.65);
  // Preserve every other jog in the perimeter. These are also the exact
  // boundaries for the camera, vehicle, pedestrian and teleport checks.
  grid.addPolygon([...p.slice(16,33),a,e]);
  grid.addPolygon([...p.slice(34),...p.slice(0,16),d]);

  const top=b.yg+.14+h;
  grid.addCeiling?.([a,m,c,d,e],top);
  const at=([x,z],y)=>[x,y,z];
  const wall=(l,r)=>{
    const dx=r[0]-l[0],dz=r[1]-l[1],len=Math.hypot(dx,dz);
    const n=[-dz/len,0,dx/len];
    const band=(y0,y1,color)=>builder.addQuad('plasterClean',at(l,y0),at(r,y0),at(r,y1),at(l,y1),
      [0,0],[len/3,0],[len/3,(y1-y0)/3],[0,(y1-y0)/3],n,color);
    band(b.y0-2.5,b.yg+.64,[.16,.17,.18]);
    band(b.yg+.64,top,[.49,.47,.435]);
  };
  wall(a,e);
  wall(d,c);
  const soffit=(l,m,r)=>builder.addTri('plasterClean',at(l,top),at(m,top),at(r,top),
    ...[l,m,r].map(([x,z])=>[x/3,z/3]),[0,-1,0],[.47,.47,.46]);
  soffit(a,m,e);
  soffit(m,d,e);
  soffit(m,c,d);
  return {limits:i=>openings[i]};
}

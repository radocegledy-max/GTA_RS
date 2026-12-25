// v53: entrance annexes of the tower blocks on Malohontská / Rožňavská.
// The airborne lidar (2024) shows a flat-roofed annex in front of the
// only door of 2234, 2236 and 2311; the model had a bare door leaf in a
// twelve-storey wall. Each entry in entry-porches53.json is measured on
// that building: position along the edge, width, depth and roof height.
// Whether the front is glazed is not known; it is drawn as a plain wall
// with the house door moved to the front.
import porches from '../data/entry-porches53.json' with {type:'json'};

const wall=[.80,.79,.75],dark=[.23,.22,.22],floor=[.55,.55,.53];
export const hasPorch53=b=>porches[b.i]!=null;

export function renderEntryPorch53(b,builder,dem,grid,addDoor){
  const cfg=porches[b.i];
  if(!cfg||!['tower','cinziak'].includes(b.c))return false;
  const p=b.p,n=p.length,[x0,z0]=p[cfg.edge],[x1,z1]=p[(cfg.edge+1)%n];
  const L=Math.hypot(x1-x0,z1-z0);
  if(Math.abs(L-cfg.L)>.4)return false;
  const tx=(x1-x0)/L,tz=(z1-z0)/L;
  let area=0;
  for(let i=0;i<n;i++)area+=p[i][0]*p[(i+1)%n][1]-p[(i+1)%n][0]*p[i][1];
  const s=area>0?1:-1,nx=s*tz,nz=-s*tx;
  const at=(u,v)=>[x0+tx*u+nx*v,z0+tz*u+nz*v];
  const {u,w,d,h}=cfg,l=u-w/2,r=u+w/2;
  const ground=dem.surfaceAt(...at(u,d+.3)),y0=ground-.8,y1=ground+h;
  const P=(a,v,y)=>{const [x,z]=at(a,v);return [x,y,z];};
  const uv=[[0,0],[1,0],[1,1],[0,1]];
  const quad=(key,pts,N,col)=>builder.addQuad(key,...pts,...uv,N,col,true);
  const out=[nx,0,nz],right=[tx,0,tz],left=[-tx,0,-tz],up=[0,1,0];
  // Three walls; the fourth is the tower itself.
  quad('plasterClean',[P(l,d,y0),P(r,d,y0),P(r,d,y1),P(l,d,y1)],out,wall);
  quad('plasterClean',[P(l,0,y0),P(l,d,y0),P(l,d,y1),P(l,0,y1)],left,wall);
  quad('plasterClean',[P(r,d,y0),P(r,0,y0),P(r,0,y1),P(r,d,y1)],right,wall);
  // Flat roof with a dark verge that oversails the walls a little.
  const o=.18,t=y1+.16;
  quad('anthraciteMetal',[P(l-o,-.02,t),P(r+o,-.02,t),P(r+o,d+o,t),P(l-o,d+o,t)],up,dark);
  quad('anthraciteMetal',[P(l-o,-.02,y1),P(r+o,-.02,y1),P(r+o,d+o,y1),P(l-o,d+o,y1)],[0,-1,0],dark);
  quad('anthraciteMetal',[P(l-o,d+o,y1),P(r+o,d+o,y1),P(r+o,d+o,t),P(l-o,d+o,t)],out,dark);
  quad('anthraciteMetal',[P(l-o,-.02,y1),P(l-o,d+o,y1),P(l-o,d+o,t),P(l-o,-.02,t)],left,dark);
  quad('anthraciteMetal',[P(r+o,d+o,y1),P(r+o,-.02,y1),P(r+o,-.02,t),P(r+o,d+o,t)],right,dark);
  // Door on the front and a step slab before it.
  const [X,Z]=at(u,d);
  addDoor(X,ground+.04,Z,nx,nz,tx,tz,Math.atan2(-tz,tx),1.5,Math.min(2.1,h-.22));
  quad('plasterClean',[P(u-1.1,d,ground+.05),P(u+1.1,d,ground+.05),P(u+1.1,d+1.2,ground+.05),P(u-1.1,d+1.2,ground+.05)],up,floor);
  grid.addPolygon([at(l,0),at(l,d),at(r,d),at(r,0)]);
  return true;
}

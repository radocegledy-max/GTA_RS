import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// B. Bartóka 1056/40. Independent runs 16 and 20 see both slopes,
// the short hip and a low fence around the three overlapping awnings.
// Run 24 repeats ground and wall roughly 5.4 m higher. It cannot
// support a second storey above the eaves on the street frontage.
const outline=[[-8.7,224.5],[1.8,229.2],[12.5,206.9],[9.4,206.9],[9.8,196.7],
  [4.2,196.6],[4.2,196.8],[-6,196.5],[-7.1,206.3]];
export const bartok64Plan=b=>b.i===2570&&b.c==='commercial'&&!b.square&&!b.zbgis&&!b.ho?.length&&
  !b.airborneRoof&&!b.west&&b.p?.length===outline.length&&outline.every(([x,z],i)=>
    Math.hypot(x-b.p[i][0],z-b.p[i][1])<.001)&&[3,4,6].every(i=>!(b.f?.[i]&1));
const rgb=v=>new Color('#'+v).toArray();
const cream=rgb('e9d8b7'),sill=rgb('916b60'),trim=rgb('5b392e'),wood=rgb('9e4630');
const coping=rgb('e4d6c6'),fence=rgb('a05040'),steel=rgb('44403d');
const up=[0,1,0],down=[0,-1,0];
const tri=(builder,key,p,q,r,n,col)=>builder.addTri(key,p,q,r,
  [0,0],[Math.hypot(p[0]-q[0],p[2]-q[2])/3,0],[0,Math.hypot(...p.map((a,i)=>a-r[i]))/3],n,col,true);

// The red upper hatch is separated from the entrance by a strip
// of masonry. The two small attic lights flank it at a higher sill.
export function eastGable64(f,base,recess){
  const bays=[
    [.49,1.30,2.62,3.63,.24],[1.57,2.31,2.62,3.63,.24],
    [2.67,3.96,1.15,4.09,.49,1,3.42,true],[5.98,7.57,2.06,3.66,.23,2,3.03],
    [2.68,3.75,5.88,6.88,.18],[4.41,5.61,4.56,6.88,.39,1,null,false,wood],
    [6.31,7.39,5.88,6.88,.18],
  ].map(([l,r,b,t,d,n=1,rail,entry,cover])=>({l,r,b,t,d,n,rail,entry,cover}));
  for(const [l,r,top] of [[0,2.45,5.82],[2.45,7.78,7.62],[7.78,f.L,5.82]]){
    const cuts=bays.filter(q=>q.l>l&&q.r<r).map(q=>({...q,l:q.l-l,r:q.r-l}));
    perforatedWall(f.builder,f.at(l,0),[f.a,f.c],f.n,r-l,base,-3,top,cuts,cream);
  }
  for(const q of bays)recess(f,q,trim,q.entry,-q.d);
  for(const [u,v] of [[0,2.45],[f.L,7.78]]){
    tri(f.builder,'plasterClean',f.p(u,5.82,0),f.p(v,5.82,0),f.p(v,7.62,0),f.n,cream);
  }
  f.face(0,2.67,-2,1.34,.009,sill);
  f.face(3.96,f.L,-2,1.34,.009,sill);
  // Raised threshold, glazed transom and the utility cabinet on the right.
  f.face(2.76,3.87,3.48,4.01,-.47,undefined,'winGlassModern');
  f.box(2.48,4.08,-1,.95,-.015,.26,coping);
  f.box(2.43,4.13,-1,.76,.26,.54,sill);
  f.box(2.39,4.17,-1,.58,.54,.79,coping);
  f.box(8.06,9.09,1.14,2.21,0,.14,trim);
  f.face(8.14,9.01,1.22,2.12,.145,rgb('b67550'));
  f.box(2.41,7.82,7.57,7.68,0,.64,trim);
}

export function renderBartok64(b,builder,dem,wall,grid){
  if(!bartok64Plan(b)||b.reviewedEave!==5.82||b.surveyRidge!==9.51)return false;
  const base=b.yg+.14+b.h-5.82;
  const model=b.h===5.82?b:{...b,h:5.82};
  for(const i of [3,4,6])wall(model,i,builder,base,dem,grid);
  const F=i=>localFacade47(b,i,builder,base),g=F(3),west=F(7),h=5.82;
  for(const i of [5,7]){
    const f=F(i);
    f.face(0,f.L,-3,h,0,cream);
  }
  grid?.addPolygon([g.at(2.39,0),g.at(4.17,0),g.at(4.17,.79),g.at(2.39,.79)]);
  const rear=localFacade47({p:[b.p[8],b.p[3]]},0,builder,base);
  rear.face(0,rear.L,-3,h,0,cream);
  const w=west.p(west.L*.51,9.51,0),e=g.p(4.99,9.51,-1.46);
  const a=g.p(2.45,7.62,0),c=g.p(7.78,7.62,0);
  const v=i=>[b.p[i][0],base+h,b.p[i][1]];
  tri(builder,'plasterClean',v(7),v(8),w,west.n,cream);
  const roof=(p,q,r)=>tri(builder,'roofSlate',p,q,r,up);
  // Keep the 20 cm cadastral step on the north eave. Split the main
  // slopes at both shoulders of the clipped east gable.
  roof(v(4),v(5),e);roof(v(5),v(6),e);roof(v(6),v(7),e);
  roof(v(7),w,e);roof(v(4),c,e);roof(v(8),w,e);roof(v(8),v(3),e);roof(v(3),a,e);
  roof(a,c,e);
  roof(a,c,g.p(7.78,7.66,.63));roof(a,g.p(7.78,7.66,.63),g.p(2.45,7.66,.63));
  // Boundary wall at 1.94 m. Preserve the closed collision perimeter.
  for(const i of [0,1,2,8]){
    const f=F(i);
    f.box(0,f.L,-3,1.83,-.18,0,fence);
    f.box(0,f.L,1.83,1.95,-.22,.04,coping);
  }
  // Registered rows in plan. U is map X, V is Z minus 0.031 X.
  // Three separate lean-tos step down into the garden.
  for(const [l,r,L,R,s,t,hi,lo] of [
    [-2.27,8.71,-2.36,6.74,206.46,211.57,4.72,3.69],
    [-7.52,6.74,-7.95,5.49,211.34,216.47,4.61,3.08],
    [-7.95,5.49,-8.32,3.02,215.94,221.25,4.13,2.88],
  ]){
    const pts=[[l,s,hi],[r,s,hi],[R,t,lo],[L,t,lo]];
    const upper=pts.map(([x,z,y])=>[x,base+y,z+.031*x]);
    const lower=upper.map(([x,y,z])=>[x,y-.105,z]);
    for(const [q,n,key] of [[upper,up,'roofSlate'],[lower,down,'roofSoffit']]){
      builder.addQuad(key,...q,[0,0],[(r-l)/4,0],[(R-l)/4,(t-s)/4],[(L-l)/4,(t-s)/4],n,undefined,true);
    }
    for(let i=0;i<4;i++){
      const j=(i+1)%4,[x,y,z]=upper[i],dx=upper[j][0]-x,dz=upper[j][2]-z;
      builder.addQuad('plasterClean',lower[i],lower[j],upper[j],upper[i],
        [0,0],[1,0],[1,1],[0,1],[dz,0,-dx],steel,true);
      if(i>=2){
        const post=localFacade47({p:[[x,z],[x+1,z]]},0,builder,base);
        post.box(-.07,.07,-1,y-base-.07,-.07,.07,steel);
      }
    }
  }
  return true;
}

// A crown above the fenced open court, outside the rear awning. The
// centroid comes from three individual sections and the GKÚ/NLC ortho.
// The trunk is hidden. Estimate its position below the crown, not at
// the edge of the canopy nearest the scanner. The last number scales
// the shared leaf cards, not the height of the roof or a survey record.
export const bartokCourtyardTrees=[[-5.1,224.04,13,.7]];

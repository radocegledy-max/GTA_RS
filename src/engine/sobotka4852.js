import {Color} from 'three';
import {localFacade47} from './retail47.js';

// Sobôtka 4852, BU 289E0E64-261B-460A-8737-ACE4719DF74B.
// The outline has to match. Do not copy the open bays to adjacent sheds.
const ring=[[-2414.15,-1357.05],[-2398.54,-1366.18],[-2421.61,-1405.86],[-2437.22,-1396.73]];
const ink=x=>new Color('#'+x).toArray();
const burgundy=ink('784e55'),dark=ink('452f35'),inside=ink('30222b'),column=ink('706b56');
export const is4852=b=>b.i===6130&&b.sobotkaWork&&b.c==='industrial'&&b.h===7.1&&b.rise===2.4&&
  b.p.length===4&&ring.every(([x,z],k)=>x===b.p[k][0]&&z===b.p[k][1]);

// HRES GKÚ/NLC. Project the distinct sheet fields onto each pitch. Distances
// start at the southern end on both sides, across the slope from the eave.
// Colours include some of the aerial illumination. They are approximate.
const steel=ink('3d4856');
export function roof4852(builder,key,p,r,t,face){
  const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
  function strip(east,l,h,a,b,hex){
    const at=(x,s)=>mix(mix(p[east?1:0],p[east?2:3],s/45.9),mix(r,t,s/45.9),x/9.04);
    const tint=ink(hex).map((v,i)=>v/steel[i]);
    face(builder,key,at(l,a),at(l,b),at(h,b),at(h,a),tint);
  }
  strip(true,0,9.04,0,10,'89786f');
  strip(true,0,9.04,10,37,'786566');
  strip(true,0,9.04,37,45.9,'836c67');
  strip(false,0,9.04,0,9,'a48f87');
  strip(false,0,9.04,9,13,'c2ccce');
  strip(false,0,9.04,13,20,'cde2e9');
  strip(false,0,1.1,20,37,'ad9388');
  strip(false,1.1,9.04,20,21.6,'c8dfe6');
  strip(false,1.1,4.1,21.6,24.8,'c8dfe6');
  strip(false,4.1,5.7,21.6,24.8,'aa9085');
  strip(false,5.7,9.04,21.6,24.8,'c8dfe6');
  strip(false,1.1,9.04,24.8,28,'c8dfe6');
  strip(false,1.1,9.04,28,37,'c6d5dc');
  strip(false,0,4.6,37,42,'ad9a8d');
  strip(false,4.6,8.7,37,42,'c4d2d7');
  strip(false,8.7,9.04,37,42,'ac9187');
  strip(false,0,9.04,42,45.9,'a49387');
}

function quad(f,points,n,col){
  f.builder.addQuad('plasterClean',...points,[0,0],[1,0],[1,1],[0,1],n,col,true);
}
function leanTo(f,base,grid,l,r,D,h){
  const outline=[[l,0],[r,0],[r,D],[l,D]];
  const lower=outline.map(([u,v])=>f.p(u,h(u,v),v));
  const top=outline.map(([u,v])=>f.p(u,h(u,v)+.10,v));
  quad(f,lower,[0,-1,0],ink('b7a9ac'));
  quad(f,top,[0,1,0],ink('c2d5dd'));
  const axis=[f.a,0,f.c];
  for(let i=1;i<=3;i++){
    const j=(i+1)%4;
    quad(f,[lower[i],lower[j],top[j],top[i]],i===2?f.n:i===1?axis:axis.map(v=>-v),ink('94949a'));
  }
  grid?.addCeiling?.(outline.map(([u,v])=>f.at(u,v)),base+Math.min(...outline.map(([u,v])=>h(u,v))));
}
function west(f,base,dem,grid){
  const {L,box,face,side,slab,at}=f;
  // SRF1 has a solid front part and a line of posts from s=14.3 m.
  // Between them the scanner sees a second row about 15 m behind.
  // A tree partly hides the fourth pier. Do not imply vehicle access
  // under the openings where ground returns are interrupted.
  const posts=[14.25,18.55,23,27.5,31.98,36.45,40.65];
  box(L-14.25,L,-2,7.1,-.22,0,burgundy);
  box(0,L-40.65,-2,7.1,-.22,0,burgundy);
  box(L-40.65,L-14.25,6.6,7.1,-.22,0,dark);
  for(const [i,s] of posts.entries()){
    if(i>0&&i<6)box(L-s-.15,L-s+.15,-2,6.6,-.29,.018,column);
    if(i===6)break;
    const sill=i===0?1.67:i===1?2.16:2.62;
    box(L-posts[i+1]+(i<5?.15:0),L-s-(i?.15:0),-2,sill,-.20,0,dark);
  }
  for(const s of [18.38,22.94,27.46,31.99,36.31])box(L-s-.14,L-s+.14,-2,7,-15.5,-15.2,column);
  // Close the recess within the surveyed envelope. Beyond the second
  // row only a few returns exist. These shaded surfaces are estimates.
  face(L-40.65,L-14.25,-2,7.07,-17.8,inside);
  side(L-40.65,-2,7.07,-17.8,-.22,1,inside);
  side(L-14.25,-2,7.07,-17.8,-.22,-1,inside);
  slab(L-40.65,L-14.25,7.07,-17.8,-.22,[0,-1,0],inside);

  const soffit=(u,v)=>4.584-.03859*(L-u)-.1463*v;
  leanTo(f,base,grid,L-6.01,L,4.21,soffit);
  for(const [s,v,end] of [[.64,3.8,1.93],[5.1,3.67,3.93]]){
    const u=L-s;
    box(u-.09,u+.09,dem.surfaceAt(...at(u,v))-base-.06,soffit(u,v)+.027,v-.09,v+.09,ink('706960'));
    // Opposed diagonal returns between the posts and the underside.
    const tip=L-end,h=soffit(tip,v)+.01;
    const brace=(d,dy)=>[f.p(u,2.69+dy,v+d),f.p(tip,h+dy,v+d)];
    for(const d of [-.064,.064])quad(f,[...brace(d,0),...brace(d,-.14).reverse()],
      d>0?f.n:f.n.map(x=>-x),ink('54493e'));
    for(const dy of [0,-.14])quad(f,[...brace(-.064,dy),...brace(.064,dy).reverse()],
      dy===0?[0,1,0]:[0,-1,0],ink('584d44'));
    grid?.addPolygon?.([at(u-.09,v-.09),at(u+.09,v-.09),at(u+.09,v+.09),at(u-.09,v+.09)]);
  }
}
function east(f,base,grid){
  // The sloping end is measured. Only the plan extent of the roof
  // behind it is apparent from above. No conjectural rear supports.
  const h=(_,v)=>4.28-.439*v,axis=[-f.a,0,-f.c];
  leanTo(f,base,grid,0,5.55,3.92,h);
  const at=(u,v)=>f.p(u,h(u,v),v);
  for(const [a,b,col] of [[0,.72,burgundy],[.72,1.7,ink('826975')],[1.7,3.92,ink('a09ca3')]]){
    for(const u of [0,.16])quad(f,[f.p(u,-2,a),f.p(u,-2,b),at(u,b),at(u,a)],u===0?axis:axis.map(v=>-v),col);
  }
  f.face(0,.16,-2,h(0,3.92),3.92,ink('a09ca3'));
  grid?.addPolygon?.([f.at(0,0),f.at(.16,0),f.at(.16,3.92),f.at(0,3.92)]);
}
export function sobotka4852(b,i,builder,dem,grid){
  if(!is4852(b)||i===2)return false;
  const base=b.yg+.14,f=localFacade47(b,i,builder,base);
  if(i===3)west(f,base,dem,grid);
  else {
    f.face(0,f.L,-2,b.h,0,burgundy);
    if(i===1)east(f,base,grid);
  }
  return true;
}

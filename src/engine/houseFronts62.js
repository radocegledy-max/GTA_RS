import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {marketCorner67} from './houseFronts55.js';
import {housePitch62} from './houseSections.js';

// Side views in XGRIDS, paired with the local SRF1 sections. Only the
// measured edges below supersede the generic one/two-row window grids.
const paint=x=>new Color('#'+x).toArray();
const steel=paint('868783'),iron=paint('47403e'),pale=paint('e6e4df');
const match={
  2160:[7,3.13,6.6808,8,124.8,532.6,111.6,525.3],
  2653:[0,3.90,8.3106,12,414.8,598.4,406.2,593.3],
  2706:[1,5.34,9.4668,8,404.6,655,414.7,661.3]
};

// Kúpeľná 14, looking down the return from 1776946726.533110.
// The shutter and green gates face the road between 2160 and 3075.
// 659 points along the entrance at u=.63. The canopy covers most
// of the passage and drains to the central post.
function coveredGate(f,grid){
  const {box,at,p,builder}=f;
  const green=paint('465545'),light=paint('596859');
  box(.613,.665,.15,2.18,.14,2.64,steel);
  for(let j=0;j<21;j++){
    const d=.16+.119*j;
    box(.587,.613,.15,2.18,d,d+.035,paint('67696c'));
  }
  for(const [l,r] of [[2.93,3.88],[3.90,4.87],[4.92,5.79]]){
    box(.62,.67,.22,2.01,l,r,green);
    for(const d of [l,r-.034])box(.592,.62,.22,2.01,d,d+.034,light);
    for(const y of [.22,.77,1.975])box(.59,.62,y,y+.035,l,r,light);
  }
  box(.556,.605,1.19,1.29,4.92,4.96,iron);
  for(const d of [.07,2.77,5.88])box(.50,.75,-.14,2.43,d-.07,d+.07,steel);
  for(const [d,e,h,k] of [[0,2.77,2.56,2.41],[2.77,5.94,2.41,2.67]]){
    const l=.37,r=4.83,top=[p(l,h,d),p(r,h,d),p(r,k,e),p(l,k,e)];
    const low=top.map(([x,y,z])=>[x,y-.087,z]);
    const panel=(vertices,n,c)=>builder.addQuad('plasterClean',...vertices,
      [0,0],[1,0],[1,1],[0,1],n,c);
    panel(top,[0,1,0],steel);
    panel(low,[0,-1,0],iron);
    panel([low[0],low[3],top[3],top[0]],[-f.a,0,-f.c],iron);
    panel([low[1],low[2],top[2],top[1]],[f.a,0,f.c],iron);
  }
  const [x,z]=at(.625,2.97);
  grid?.addOrientedBox?.(x,z,.125,2.97,Math.atan2(-f.c,f.a));
  grid?.addCeiling?.([at(.37,0),at(.37,5.94),at(4.83,5.94),at(4.83,0)],f.base+2.32);
}

// Nová 4. Two of the three stacks in 1776946225.944668 fall past
// the stepped end of the source model. Building 4ADA1717-9B39-43AB-
// A6FE-902B0DB91E1C also extends to the back of this wing. The street
// roof (1,377 points) follows y=3.846-.004u-.768d. Carry this slope
// out past the last stack and stop short of the #2693 garage. The
// hidden back pitch is continued from the original mesh. Keep the
// original registry and window edge numbers, add a separate collider.
function novaWing(f,b,grid,key,rgb){
  const {p,box,builder,base}=f;
  const v=b.roof46.v.map(([x,z,y])=>[x,base+y,z]);
  v.push(p(14.70,3.83,-.02),p(14.93,5.62,-2.36),p(17,5.59,-2.36),
         p(17,8.20,-5.75),p(17,6.29,-8.2));
  for(const [i,j,k] of [[8,19,20],[20,21,22],[9,11,10],[8,7,6],[6,5,2],
    [6,1,19],[11,9,22],[1,6,2],[20,22,9],[19,8,6],[20,9,8],[11,22,23],[11,23,13]])
    housePitch62(builder,key,rgb,v[i],v[j],v[k]);
  const edge=[1,19,20,21,22,23,13],low=([x,,z])=>[x,base-3,z];
  for(let k=1;k<edge.length;k++){
    const a=v[edge[k-1]],d=v[edge[k]],dx=d[0]-a[0],dz=d[2]-a[2],L=Math.hypot(dx,dz);
    builder.addQuad('plasterClean',low(a),low(d),d,a,[0,0],[1,0],[1,1],[0,1],
      [-dz/L,0,dx/L],paint('ab9689'));
  }
  grid?.addPolygon?.([...edge,10,9,8,7,6,5].map(i=>[v[i][0],v[i][2]]));
  // 61, 32 and 22 returns over 7.72 m. Cap thickness inferred.
  for(const [u,d,h,w] of [[5.24,-3.96,8.54,.56],[12.97,-4.21,8.06,.72],[15.96,-4.19,7.90,.57]]){
    box(u-w/2,u+w/2,6.32,h-.064,d-.27,d+.27,paint('784c40'));
    box(u-w/2-.05,u+w/2+.05,h-.064,h,d-.32,d+.32,iron);
  }
  box(12.88,13.07,8.06,8.38,-4.30,-4.12,iron);
}

// Project the three roof lights from 1776946240.435646 onto the
// existing inclined front roof. Sills and caps lie on different
// triangles, so interpolate the four intersections for every light.
function skylight(f,u0,h0,u1,h1,d,w){
  const {builder,p}=f;
  const m=Math.hypot(u1-u0,h1-h0),nx=(h0-h1)/m,ny=(u1-u0)/m;
  const at=(s,t,offset)=>p(u0+t*(u1-u0)+offset*nx,h0+t*(h1-h0)+offset*ny,d+(s-.5)*w);
  const n=[nx*f.a,ny,nx*f.c];
  function face(l,r,s,t,off,c,key='plasterClean'){
    builder.addQuad(key,at(l,s,off),at(r,s,off),at(r,t,off),at(l,t,off),
      [0,0],[1,0],[1,1],[0,1],n,c);
  }
  face(0,1,0,1,.084,iron);
  face(.064,.936,.063,.937,.091,undefined,'winGlassModern');
  for(const [a,b] of [[[0,0],[0,1]],[[0,1],[1,1]],[[1,1],[1,0]],[[1,0],[0,0]]]){
    const x=at(...a,.084),y=at(...b,.084);
    const normal=a[0]===b[0]?f.n.map(k=>k*(a[0]?1:-1)):
      [f.a*ny,-nx,f.c*ny].map(k=>k*(a[1]?1:-1));
    builder.addQuad('plasterClean',x,y,at(...b,-.072),at(...a,-.072),
      [0,0],[1,0],[1,1],[0,1],normal,iron);
  }
}
function novaSide(f){
  const {box}=f;
  // 1776946245.432537 shows three small vents and one larger grille
  // on this white return. Only the front has two full-sized windows.
  for(const [u,w] of [[.25,.16],[4.40,.16],[6.81,.27],[8.65,.16]]){
    box(u-w/2,u+w/2,3.22,3.22+w,.009,.083,iron);
    if(w>.2)for(let k=0;k<4;k++)box(u-.106,u+.106,3.25+k*.057,3.267+k*.057,.083,.101,steel);
  }
  // White chimney and the slim upright just behind it.
  box(4.57,5.12,8.25,10.18,-4.18,-3.55,pale);
  box(4.46,5.23,10.18,10.30,-4.29,-3.44,iron);
  f.builder.antennaPass?.(true);
  box(4.92,4.99,9.02,11.26,-4.61,-4.53,steel);
  f.builder.antennaPass?.(false);
  skylight(f,.47,6.10,1.13,6.81,-7.41,.74);
  skylight(f,.45,6.03,1.32,6.86,-4.85,.88);
  skylight(f,.54,6.04,1.56,6.94,-2.46,.82);
}

export function renderHouseFront62(b,i,builder,base,walls,grid,key,rgb){
  if(b.i===2825)return marketCorner67(b,i,builder,base,walls);
  const q=match[b.i];
  if(!q||b.c!=='house'||b.zbgis||b.west||b.ho?.length||b.sectionWindows?.[i]||
    !walls||b.h!==q[1]||b.sectionEave!==q[1]||b.roof46?.crest!==q[2]||
    b.p.length!==q[3]||(b.f?.[i]&1)||(b.f?.[q[0]]&1))return false;
  const k=q[0],wing=b.i===2653;
  if((i!==k&&!(wing&&i>0&&i<8))||[...b.p[k],...b.p[(k+1)%b.p.length]]
    .some((x,j)=>Math.abs(x-q[4+j])>.001))return false;
  if(wing&&(b.roof46.v.length!==19||[5,6,7,8,9,10,13].some((j,n)=>
    Math.hypot(b.p[n+2][0]-b.roof46.v[j][0],b.p[n+2][1]-b.roof46.v[j][1])>.001)))return false;
  const f=localFacade47(b,i,builder,base);
  f.base=base;
  const plaster=wing?paint('ab9689'):b.i===2160?paint('b9a098'):pale;
  const line=wing?.71:b.i===2160?.99:.64;
  f.face(0,f.L,-3,line,0,paint(wing?'746256':b.i===2160?'937960':'493d39'));
  f.face(0,f.L,line,b.h,0,plaster);
  walls[i]={tint:plaster,exposed:!wing||i===0,street:false};
  if(b.i===2160)coveredGate(f,grid);
  if(b.i===2706)novaSide(f);
  if(wing&&i===0)novaWing(f,b,grid,key,rgb);
  return true;
}

import {Color} from 'three';
import earcut from 'earcut';
import {housePitch62} from './houseSections.js';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Školská 2. East elevation above the garage, XGRIDS 1776946599.811977,
// 1776946596.514031, 1776946594.215461. West gable seen through trees
// in 1776946907.920215. The west window axes come from SRF1 returns.
// The end of the roof at 4A follows the common cadastral boundary.
const rgb=c=>new Color('#'+c).toArray();
const cream=rgb('e1d7d0'),edge=rgb('bcb0ad'),pale=rgb('e5dfdb'),shadow=rgb('645453');
const metal=rgb('5f3838'),joint=rgb('8d3736'),pane=rgb('36363e');
const matches=b=>b?.i===2784&&b.c==='cinziak'&&!b.zbgis&&!b.ho?.length&&!b.airborneRoof&&
  JSON.stringify(b.p)==='[[217.7,352.8],[217.2,353.8],[216.8,353.5],[210.4,364.7],[209,367.3],[213.6,370.1],[212.8,371.4],[217.1,373.9],[226.9,356.2],[224.9,354.7],[224.6,355.1],[223.1,354.1],[222.4,355.5]]';
export function prepareSkolska2784(models){
  const b=models.find(q=>q.i===2784);
  if(!matches(b))return;
  b.h=7.95;b.surveyRidge=11.56;b.rise=3.61;
  b.rf={m:'flat'};b.r='roofFlatWhite';b.x='#e1d7d0';b.w='plasterClean';
  b.estimate={source:'scan',h:b.h};b.calibrated=false;b.skolska2784=true;
}

function openings(f,base,lo,hi,rows,back=false){
  const cells=rows.map(([u,width,b,t])=>({l:u-width/2,r:u+width/2,b,t}));
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,lo,hi,cells,cream);
  const d=back?-.28:-.19;
  for(const {l,r,b,t} of cells){
    const c=back?pale:shadow;
    f.side(l,b,t,d,0,1,edge);f.side(r,b,t,d,0,-1,edge);
    f.slab(l,r,t,d,0,[0,-1,0],edge);f.slab(l,r,b,d,0,[0,1,0],pale);
    f.face(l,r,b,t,d,pane,'winGlassModern');
    for(const x of [l,r-.044])f.box(x,x+.044,b,t,d,d+.035,c);
    for(const y of [b,t-.044])f.box(l,r,y,y+.044,d,d+.035,c);
    if(back&&b>1)f.box((l+r)/2-.024,(l+r)/2+.024,b,t,d,d+.038,c);
    f.box(l-.03,r+.03,b-.035,b,d,.05,edge);
  }
}
function elevations(b,builder,base,f){
  const side=i=>localFacade47(b,i,builder,base);
  for(const i of [0,1,4,5,6,8,9,10,11,12]){
    const g=side(i);
    g.face(0,g.L,-2.5,7.63,0,cream);
  }
  // One continuous rear wall, with the two stair lights offset half a
  // storey. The leftmost lower cell is hidden and has no assigned opening.
  const west=localFacade47({p:[b.p[2],b.p[4]]},0,builder,base);
  const axes=[7.50,13.43,16.31];
  const rows=[
    ...[4.64,...axes].map(x=>[x,1.34,5.55,7.03]),
    ...axes.map(x=>[x,1.34,2.52,4.00]),
    [10.51,1.28,1.18,2.67],[10.51,1.28,4.19,5.67],[13.43,1.14,-.38,1.37]
  ];
  openings(west,base,-2.5,7.63,rows.map(([x,...rest])=>[17.70-x,...rest]),true);
  // There is no opening in either wing facing the garage. All five
  // openings are inside the central setback, between the two downpipes.
  f.face(0,f.L,-2.5,4.20,0,cream);
  f.slab(0,f.L,4.20,-1.08,0,[0,1,0],edge);
  f.face(0,7.04,4.20,7.87,-.46,cream);
  f.face(13.94,f.L,4.20,7.87,-.46,cream);
  for(const [x,dir] of [[0,-1],[f.L,1],[7.04,1],[13.94,-1]]){
    const inner=x===0||x===f.L;
    f.side(x,4.20,7.87,inner?-.46:-1.08,inner?0:-.46,dir,cream);
    if(!inner)f.box(x-.04,x+.04,4.20,7.90,-.55,-.37,metal);
  }
  const front=localFacade47({p:[f.at(7.04,-1.08),f.at(13.94,-1.08)]},0,builder,base);
  openings(front,base,4.20,7.87,[
    [.49,.54,6.03,7.06],[2.57,.31,6.26,6.94],
    [4.23,.33,6.75,7.12],[5.41,.33,6.75,7.12],[6.46,.33,6.75,7.12]
  ]);
  front.box(5.78,6.53,4.95,5.50,0,.39,pale);
  front.face(5.85,6.27,5.02,5.43,.4,shadow);
  for(let i=0;i<5;i++)front.face(5.86,6.26,5.04+.08*i,5.065+.08*i,.407,edge);
  f.slab(0,f.L,7.87,-1.08,0,[0,-1,0],cream);
  f.face(0,f.L,7.87,7.90,0,metal);
  f.box(0,f.L,7.82,7.91,-.01,.14,metal);
}

function roof(f,builder,key,tint){
  // The north end is hipped, the southwest end has a gable above a
  // low flat return. Horizontal coordinates here are metres on edge 7.
  const A=[1.54,.07,7.95],B=[20.68,.07,7.95],C=[20.42,-4.47,8.15];
  const D=[18.80,-4.47,9.42],E=[18.80,-7.95,9.42],F=[18.80,-9.98,7.99];
  const G=[17.76,-9.98,7.99],H=[17.76,-10.51,7.63],I=[1.54,-10.51,7.63];
  const P=[1.54,-4.95,11.56],R=[15.95,-4.95,11.56];
  const xyz=([u,d,h])=>f.p(u,h,d);
  function slope(poly){
    const ids=earcut(poly.flatMap(([x,y])=>[x,y]));
    for(let i=0;i<ids.length;i+=3)
      housePitch62(builder,key,tint,...ids.slice(i,i+3).map(j=>xyz(poly[j])));
  }
  slope([A,B,R,P]);slope([B,C,D,E,R]);slope([R,E,F,G,H,I,P]);
  slope([[0,.06,7.90],[1.68,.06,7.90],[1.68,-5.02,7.90],[0,-5.02,7.90]]);
  const outline=[A,B,C,D,E,F,G,H,I,P];
  // The change in pitch on the gable and the step in the party wall
  // are included in the skirt so it meets the roof along every edge.
  for(let i=0;i<outline.length;i++){
    const a=outline[i],b=outline[(i+1)%outline.length];
    const g=localFacade47({p:[f.at(a[0],a[1]),f.at(b[0],b[1])]},0,builder,0);
    const bottom=p=>xyz([p[0],p[1],i===0?7.90:7.625]);
    const low=p=>xyz([p[0],p[1],p[2]-.072]);
    if(i!==7)builder.addQuad('plasterClean',bottom(a),bottom(b),xyz(b),xyz(a),
      [0,0],[1,0],[1,1],[0,1],g.n,cream);
    const n=g.n;
    const lip=p=>[p[0]+n[0]*.012,p[1],p[2]+n[2]*.012];
    builder.addQuad('plasterClean',lip(low(a)),lip(low(b)),lip(xyz(b)),lip(xyz(a)),
      [0,0],[1,0],[1,1],[0,1],n,metal);
  }
  // Keep the under-eave returns inside the actual hip outline.
  const ids=earcut(outline.flatMap(([x,y])=>[x,y]));
  const under=outline.map(([u,d])=>f.p(u,7.626,d));
  for(let i=0;i<ids.length;i+=3)builder.addTri('roofSoffit',
    under[ids[i]],under[ids[i+1]],under[ids[i+2]],[0,0],[1,0],[0,1],[0,-1,0]);
  f.slab(0,1.63,7.875,-4.95,.06,[0,-1,0],cream,'roofSoffit');
  f.side(0,7.63,7.90,-4.97,0,-1,cream);
  f.box(0,1.68,7.63,7.90,-5.02,-4.90,cream);
  for(let i=1;i<=27;i++){
    const u=1.54+.52*i;
    for(const [d,h] of [[.07,7.95],[-10.51,7.63]]){
      const a=f.p(u,h+.015,d),c=f.p(u,11.575,-4.95);
      const b=f.p(u+.031,h+.015,d),e=f.p(u+.031,11.575,-4.95);
      builder.addQuad('plasterClean',a,b,e,c,[0,0],[1,0],[1,1],[0,1],[0,1,0],joint,true);
    }
  }
  // Three light stacks, two on the far slope. No family-wide pattern.
  for(const [u,d,h] of [[5.74,-4.12,12.12],[10.53,-4.03,12.12],[15.24,-3.93,12.12],
    [9.05,-6.11,11.88],[11.86,-6.13,11.88]]){
    f.box(u-.32,u+.32,10.16,h-.08,d-.29,d+.29,edge);
    f.box(u-.37,u+.37,h-.08,h,d-.34,d+.34,shadow);
  }
  for(const x of [5.59,5.90])f.box(x-.055,x+.055,12.12,12.40,-4.18,-4.06,shadow);
}
export function renderSkolska2784(b,builder,base,key,tint){
  if(!matches(b)||!b.skolska2784||b.h!==7.95)return false;
  const f=localFacade47(b,7,builder,base);
  elevations(b,builder,base,f);
  roof(f,builder,key,tint);
  return true;
}

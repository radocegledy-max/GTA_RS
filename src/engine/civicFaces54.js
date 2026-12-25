import {roofBox} from './rimava.js';
import {Color} from 'three';
import {schoolFace} from './schoolFronts.js';

// SRF1 cross-sections and available registered wall photographs.
// Distance is measured from the first end of the original edge. Where
// trees obscure part of a run the visible posts set the remaining pitch.
const plans=new Map();
const color=s=>new Color('#'+s).toArray();
const light=(x,w,b,t,type='light')=>({x,w,b,t,type});
const door=(x,w,t)=>light(x,w,0,t,'door');
const row=(xs,w,...levels)=>levels.flatMap(([b,t])=>xs.map(x=>light(x,w,b,t)));
const band=(b,t,tint,l=0,r=100)=>({b,t,l,r,color:color(tint)});
const add=(id,edges,tint,cells=[],bands=[],canopy)=>{
  for(const j of edges)plans.set(id+'_'+j,{cells:cells.flat(),bands,color:color(tint),canopy});
};

// Čerenčianska, deep sheltered opening and a staircase beside it.
// The return (4656_3) retains its surveyed sash material in streetHouses.
add(4656,[0],'d7bcad',[light(6.37,8.85,0,4.14,'recess'),
  row([4.88],1.17,[4.67,5.95],[7.64,8.85],[10.49,11.73])]);

// Both end elevations have a deep brown pair of doors under the
// projecting glazing. The latter crosses the line of the eaves.
const stone=[band(-.5,.51,'868481')];
add(3716,[1],'e2d4c3',[door(3.78,1.91,3.21),light(.65,.89,1.1,2.45)],stone,[2.52,6.17,4.1,.94]);
add(3716,[4],'e2d4c3',[door(7.21,1.72,3.1),light(1.1,1.23,1.29,2.4)],stone,[4.91,8.79,4.1,.97]);

// Železničná. Eight regular axes frame the narrow stair bay.
// Short end has just one inset column with railings.
const apricot='efc6ae', chalk='e9d8d6';
add(4271,[0],apricot,[row([1.84,5.6,9.23,12.9,19.39,23.06,26.79,30.43],1.53,
  [2.38,3.97],[5.49,7.06],[8.45,10]),door(16.37,2.08,2.74),
  row([16.15],1.54,[3.93,5.31],[6.91,8.03],[8.16,9.78])],
  [band(-.6,1.23,'968979'),band(1.23,11.11,chalk,13.78,18.68)],[14.2,18.64,3.52,1.21]);
add(4271,[1],apricot,[row([6.89],1.42,[2.46,4.21],[5.54,7.26],[8.45,10.1])],
  [band(-.6,1.42,'968979'),band(1.42,11.11,chalk,5.68,8.36)]);

// Daxnerova. The basement windows sit underneath the taller sashes.
// The pediment caps sit on the same centres as the high openings.
const daxner=new Map([[3,[1.83,3.88,5.82]],[5,[4.04,7.63,9.73]]]);
for(const [i,xs] of daxner)add(4753,[i],'e6e1d4',[row(xs,1.14,[.33,1.42],[2.71,5.08])],
  [band(-.52,1.82,'bcb8ad'),band(1.82,2.05,'f5eedb'),band(6.11,6.26,'fff7e2')]);

// Green end under the taller, pitched roof section of 1145.
add(1145,[7],'91b372',[row([3.14,8.44],1.67,[1.57,2.87],[4.29,5.65])],
  [band(.44,7.55,'858d8e',4.19,7.18),...stone]);

const mint='b6cfbf',stairs=band(.43,9.95,'b3b0bb',4.36,7.85);
add(4926,[1],mint,[row([5.51],1.46,[3.12,4.31],[6.63,7.95])],[stairs,...stone]);
add(4926,[3],mint,[light(5.58,10.82,.66,3.19),
  light(6.08,1.69,4.13,6.95,'deepRibbon'),light(6.08,1.69,7.97,9.86,'deepRibbon')],
  [stairs,...stone]);

// The end of the office has two large blue fields. Lettering in
// the registered view is unreadable, so only model the panel outlines.
add(5266,[1],'e5e2d6',[row([8],1.21,[2.05,3.5],[4.97,6.37],[7.83,9.1],[10.72,12]),
  row([4.1,12.06],1.21,[4.97,6.37])],
  [[0,4.51],[11.17,15.4]].flatMap(([l,r])=>[band(7.55,9.72,'677d9c',l,r),
    band(9.78,12.31,'4771a7',l,r)]));
add(5266,[4],'e5e2d6',[row([1.63,5.05,8.65],1.99,[2.82,4.03],[5.37,6.83],[8.18,9.52],[10.66,12.04])]);

// Returns of the building on Kpt. Šmála, street side in westHomeFronts.
const red=[...stone,band(4.2,4.46,'994d45')];
add(1812,[2],'ede3ce',[row([1.55,4.65,6.95],.98,[2.01,3.45]),light(3.07,2.05,5.42,6.54)],red);
add(1812,[7],'ede3ce',[light(4.35,2.14,5.42,6.54),light(4.38,1.36,2.01,3.45),
  row([1.52],.86,[2,3.4],[4.18,5.2])],red);

// Recessed rear service door and one side light in the clear SRF1
// slices. The other end of this building is hidden by the neighbouring wing.
add(1593,[2],'94bec1',[door(4.79,1.77,2.77)],stone);
add(1593,[3],'94bec1',[light(4,1.43,1.36,2.77)],stone);

// Solid end walls and the two different ends on Školská.
add(1608,[1],'dfb8ad',[],stone);
add(5054,[1],'eabda4',[],stone);
add(1607,[2],'d3d5cc',[],stone);
add(3301,[1],'d99869',[],stone);
// The short white end in 3301_3 has five transoms and one stair
// axis above. Run 22 looks across the rear at a shallow angle.
// Past the broad paired lights, recesses at 3 m intervals narrow
// down to single panes. There are two separate ground-level doors.
// The far left wall has a different baseline in the survey polygon.
add(3301,[0],'e0dfd6',[row([1.37],1.13,[5.10,6.83],[8.08,9.82])
  .map(q=>({...q,depth:.34,rail:[]}))],stone);
add(3301,[3],'deded5',[row([1.53,4.04,6.54,9.02,11.52],1.43,[2.39,3.29]),
  row([6.56],1.34,[4.79,6.28],[8.46,9.88])],stone);
add(3301,[4],'e0dfd6',[row([1.73,4.78,7.89,10.91],2.12,[4.83,6.48]),
  row([1.73,4.78,7.89],2.12,[8.13,9.77]),
  ...[7.16,10.17].map(u=>({...door(u,.96,3.38),depth:.35,mullions:[]})),
  row([13.03,14.53,16.07,17.55],.78,[2.28,3.38]),
  row([13.14,16.38],.91,[5.01,6.48]),
  row([10.11,13.13,16.12],.89,[8.74,9.78])
], [...stone,band(3.42,3.85,'8293a5'),band(4.44,4.72,'a3aeba'),band(7.85,8.03,'a3aeba')]);

// The staggered strip on the GKÚ high-resolution ortho is visible
// from grade at U=18.0. Its SRF1 face lies 0.94 m ahead of edge 4.
// The two lower lights and four upper ones step by half a storey.
// The adjoining low link hides the second lower sill. Its level and
// the far jamb follow the visible windows and the link footprint.
function stair3301(b,builder,base,dem,grid,plan){
  const [x,z]=b.p[4],[a,c]=b.p[0],L=Math.hypot(a-x,c-z);
  const dx=(a-x)/L,dz=(c-z)/L;
  const at=(u,d)=>[x+dx*u-dz*d,z+dz*u+dx*d];
  const A=at(18,0),B=at(18,.94),C=at(24.55,.94),D=at(24.55,0);
  const side={...plan,cells:[],bands:stone};
  const lights=[...row([1.14,3.94],1.02,[3.75,4.95]),
    ...row([1.14,2.54,3.94,5.34],1.07,[7.06,8.52])];
  const front={...side,cells:lights.map(q=>({...q,depth:.32,rail:[]})),
    bands:[...stone,band(6.78,7.02,'929fb5'),band(8.67,9.13,'a7b3c5')]};
  for(const [l,r,section] of [[b.p[4],A,plan],[A,B,side],[B,C,front],[C,D,side],[D,b.p[0],side]]){
    if(!schoolFace(b,'3301_4',builder,base,dem,null,l,r,section))
      schoolFace(b,'3301_4',builder,base,dem,null,l,r,side);
  }
  const cap=([u,v])=>[u,base+b.h,v];
  builder.addQuad(b.r,cap(A),cap(B),cap(C),cap(D),[0,0],[0,.3],[2,.3],[2,0],[0,1,0]);
  grid?.addPolygon([A,B,C,D]);
  return true;
}
add(2910,[18],'ede3c9',[],[band(2.57,2.78,'dac69d'),band(6.76,6.94,'dac69d'),band(11.25,11.48,'dac69d')]);

// Školská 4890, adjoining the rear stair on 3301. The four deep
// uprights on wall 5 resolve in run 22. Beneath the two different
// canopies the door leaves reach the landings, not the pavement.
add(3311,[1,2],'ebc3a9',[]);
add(3311,[3],'efbca9',[
  light(1.04,.82,2.03,2.99),
  light(2.57,.82,.44,2.91,'door'),light(3.43,.83,1.52,2.91),
  light(5.25,1.54,1.51,3.07),
  light(9.41,.84,.44,3.06,'door'),light(10.30,.87,1.51,3.06)
].map(q=>({...q,depth:q.x>8?.25:.21,rail:[],mullions:q.x===5.25?[5.25]:[]})),
  [...stone,band(.41,3.65,'c85340',1.49,4.27),band(.38,3.68,'af3236',8.10),
    band(1.28,1.63,'f1bc96',10.87,12.41)]);
add(3311,[5],'a63e40',row([7.03,8.60,10.19,11.76],1.01,[1.72,3.04])
  .map(q=>({...q,depth:.24,rail:[]})),[...stone,band(1.55,3.19,'ab8981',6.32,12.49)]);

function porches3311(builder,grid,frame,base){
  const {x,z,dx,dz}=frame;
  const point=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v];
  const slab=(l,r,s,t,lo,hi,rgb,k='plasterClean')=>
    roofBox(builder,frame,(l+r)/2,(s+t)/2,base+lo,base+hi,r-l,t-s,k,rgb);
  const paving=color('afa399');
  for(const [l,r,d,feet,canopy,lo,hi,tint] of [
    [1.73,4.59,2.12,2.22,2.51,3.69,2.69,'bf5c4c'],
    [8.52,12.44,1.65,1.76,1.97,3.74,3.74,'942c32']
  ]){
    const paint=color(tint),L=l-.14,R=r+.14;
    const rect=(a,c,s,t)=>[point(a,s),point(a,t),point(c,t),point(c,s)];
    // The .44 m rise and outside edge are observed. Three equal
    // rises and the partly screened landing ends are estimates.
    slab(L,R,0,feet,-.72,.44,paving);
    for(let i=1;i<=2;i++)
      slab(l+.13,r-.13,feet+.28*(i-1),feet+.28*i,-.72,.44*(1-i/3),paving);
    grid?.addPolygon(rect(L,R,0,feet));
    grid?.addPolygon(rect(l+.13,r-.13,feet,feet+.56));
    for(const u of [l,r])slab(u-.106,u+.106,d-.105,d+.105,-.2,lo+(hi-lo)*d/canopy-.06,paint);
    // Closed canopy. The front rim of the first hood falls one metre.
    const corners=rect(L-.11,R+.11,0,canopy);
    const at=(j,y)=>[corners[j][0],base+(j===0||j===3?lo:hi)+y,corners[j][1]];
    const quad=(p,n,k,rgb)=>builder.addQuad(k,...p,[0,0],[1,0],[1,1],[0,1],n,rgb);
    const m=(lo-hi)/canopy,n=Math.hypot(m,1);
    const normal=[-dz*m/n,1/n,dx*m/n];
    quad([0,1,2,3].map(j=>at(j,0)),normal,'anthraciteMetal');
    quad([3,2,1,0].map(j=>at(j,-.13)),normal.map(t=>-t),'plasterClean',paving);
    const normals=[[-dx,0,-dz],[-dz,0,dx],[dx,0,dz],[dz,0,-dx]];
    for(let j=0;j<4;j++){
      const k=(j+1)%4;
      quad([at(j,-.13),at(k,-.13),at(k,0),at(j,0)],normals[j],'plasterClean',paint);
    }
    grid?.addCeiling?.(corners,base+Math.min(lo,hi)-.13);
  }
}

export const civicFaceKeys=Object.freeze([...plans.keys()]);
const ids=new Set(civicFaceKeys.map(k=>parseInt(k,10)));
export function renderCivicFace54(b,i,builder,base,dem,grid){
  if(!ids.has(b.i))return false;
  const key=b.i+'_'+i,plan=plans.get(key);
  if(!plan)return false;
  if(key==='3301_4'&&b.commercial45&&b.p.length===5&&b.h>10)return stair3301(b,builder,base,dem,grid,plan);
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length];
  if(!schoolFace(b,key,builder,base,dem,null,[x,z],[a,c],plan))return false;
  const len=Math.hypot(a-x,c-z),dx=(a-x)/len,dz=(c-z)/len;
  const p=(u,v,d)=>[x+dx*u-dz*d,base+v,z+dz*u+dx*d];
  const face=(material,l,r,s,t,d,col)=>builder.addQuad(material,p(l,s,d),p(r,s,d),p(r,t,d),p(l,t,d),
    [0,0],[1,0],[1,1],[0,1],[-dz,0,dx],col);
  const glazing=(l,r,s,t,count)=>{
    face('trimWhite',l-.08,r+.08,s-.08,t+.08,.042);
    face('winGlassModern',l,r,s,t,.054);
    for(let j=1;j<count;j++){
      const u=l+(r-l)*j/count;
      face('trimWhite',u-.032,u+.032,s,t,.069);
    }
    face('trimWhite',l,r,t-.43,t-.37,.072);
  };
  if(b.i===3716){
    const shift=b.h-5.1;
    if(i===1)glazing(2.65,6.3,4.28+shift,6.55+shift,4);
    else glazing(4.88,8.56,4.15+shift,6.25+shift,4);
    const q=plan.cells[0],l=q.x-q.w/2,r=q.x+q.w/2;
    face('plasterClean',l,r,.05,q.t-.57,-.15,color('60443c'));
    face('plasterClean',q.x-.026,q.x+.026,.05,q.t-.57,-.13,color('392825'));
  }
  if(key==='3311_3')porches3311(builder,grid,{x,z,dx,dz},base);
  if(key==='3301_3'){
    // The vertical steel access ladder at U=10.2. The protective
    // cage projects just over a metre. Stop at the roof in this LOD.
    const steel=(u,d,y,t,w,l)=>roofBox(builder,{x,z,dx,dz},u,d,base+y,base+t,w,l,'anthraciteMetal');
    for(const u of [9.97,10.46]){
      steel(u,.32,1.14,b.h,.049,.048);
      for(let y=1.34;y<b.h-.12;y+=1.69)steel(u,.16,y,y+.044,.049,.36);
    }
    for(let y=1.3;y<b.h;y+=.29)steel(10.215,.32,y,y+.031,.51,.04);
    for(const u of [9.79,10.64])steel(u,1.07,2.22,b.h,.03,.03);
    for(let y=2.23;y<b.h-.04;y+=.92){
      steel(10.215,1.07,y,y+.031,.88,.031);
      for(const u of [9.79,10.64]){
        steel(u,.69,y,y+.031,.031,.78);
        steel(u<10?9.88:10.55,.32,y,y+.031,.21,.031);
      }
    }
  }
  if(key==='1145_7'){
    const shift=b.h-7.55;
    for(const u of [3.14,8.44])glazing(u-.835,u+.835,7.35+shift,8.67+shift,2);
  }
  if(key==='4271_1'||key==='4926_3'){
    const ledges=key==='4271_1'?[2.46,5.54,8.45]:[4.13,7.97];
    const center=key==='4271_1'?6.89:6.08;
    for(const y of ledges){
      for(const h of [.07,.88])face('anthraciteMetal',center-.88,center+.88,y+h,y+h+.046,.086);
      for(let j=-5;j<=5;j++){
        const u=center+j*.17;
        face('anthraciteMetal',u-.018,u+.018,y+.02,y+.91,.08);
      }
    }
  }
  if(b.i===4753){
    for(const u of daxner.get(i)){
      for(const a of [-.65,.65])face('trimWhite',u+a-.07,u+a+.07,2.57,5.23,.05);
      roofBox(builder,{x,z,dx,dz},u,.075,base+5.23,base+5.35,1.69,.2,'trimWhite');
      builder.addTri('plasterClean',p(u-.83,5.35,.1),p(u+.83,5.35,.1),p(u,5.72,.1),
        [0,0],[1,0],[.5,.3],[-dz,0,dx],color('f7efd9'));
    }
  }
  return true;
}

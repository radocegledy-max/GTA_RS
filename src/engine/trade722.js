// Rožňavská 722/27. The cadastral outline includes the entrance
// platform and the low rear extension. Preserve the editable original.
// SRF1 tiles 6_1 and 7_1 resolve the piers, wall planes and light bands.
// Colour, mullions and obscured glass behind trees are estimates.
import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {schoolFace} from './schoolFronts.js';

const color=h=>new Color(h).toArray();
const pale=color('#c3c6cd'),edge=color('#b9bac1'),metal=color('#56576a');
const shade=color('#64636a'),cement=color('#9e9491'),brick=color('#935f5d');
const up=[0,1,0],down=[0,-1,0];
const piers=[5.92,11.89,17.92,23.87,29.89];
const inset=2.61,start=.69,end=35.65;

export function trade722(b,grid){
  const {p}=b;
  if(b.c!=='commercial'||b.h!==8.1||p.length!==12||b.ho?.length||
    p[6][0]!==579||p[6][1]!==104.5||p[7][0]!==549||p[7][1]!==83.2)return null;
  const {at,a,c}=localFacade47(b,6,null,0);
  // A 96 cm step up at the front. Behind the store the slab is
  // almost flush with the ground, with 5 separate load-bearing posts.
  grid.addPolygon([...p.slice(0,7),at(start,0),at(start,-inset),at(end,-inset),at(end,0),...p.slice(7)]);
  for(const u of piers)
    grid.addOrientedBox?.(...at(u,-.50),.15,.15,Math.atan2(-c,a));
  grid.addCeiling?.([at(start,0),at(start,-inset),at(end,-inset),at(end,0)],b.yg+.14+4.04);
  return [p[0],p[1],p[4],p[5],p[6],p[7],p[10],p[11]];
}

const light=(x,w,b,t,depth=.18,type='window')=>({x,w,b,t,depth,type,rail:[]});
function row(b,builder,base,dem,a,c,cells,bands=[],bottom=-2){
  if(!schoolFace(b,'trade722',builder,base,dem,null,a,c,{color:pale,cells,bands,bottom}))
    throw new Error('Invalid 722/27 survey row');
}

// The measured door heads remain below the 4.52 m canopy. Both rows
// continue behind the three posts. The pale panel at the centre of
// the upper strip is not legible in the scan.
function porch(b,builder,base,dem){
  const f=localFacade47({...b,p:[b.p[1],b.p[4]]},0,builder,base);
  const {box,face,L}=f;
  row(b,builder,base,dem,b.p[1],b.p[4],[
    light(2.53,4.59,1.66,4.07),
    ...[5.57,13.43,16.18].map(x=>light(x,1.29,1.01,4.08,.22,'door')),
    light(8.99,4.78,1.69,4.05),light(12.1,.94,1.69,4.05),
    light(14.86,1.12,1.69,4.05),light(17.53,1.03,1.69,4.05),
    light(3.43,6.17,6.51,7.63,.24),light(12.24,5.45,6.51,7.63,.23),
    light(16.72,2.77,6.51,7.63,.23)
  ],[{l:0,r:L,b:1,t:4.48,color:cement}]);
  for(const [a,c] of [[.33,6.53],[9.5,15.01],[15.3,18.12]]){
    box(a,c,6.43,6.51,0,.071,brick);
    box(a,c,7.63,7.71,0,.071,brick);
  }
  box(6.78,9.12,6.42,7.62,0,.045,pale);
  face(6.88,9.02,6.56,6.91,.049,color('#bd886c'));
  // The left end rises from .20 to .84, then reaches the 1.00 m
  // landing. The nosings at this corner have only sparse returns.
  box(1.63,L,-1.7,1,0,2.16,cement);
  for(let i=0;i<5;i++){
    const l=i*.326,y=.2+i*.16;
    box(l,l+.326,-1.7,y,0,2.16,cement);
    box(l,l+.041,y,y+.009,0,2.16,edge);
  }
  box(.08,L,4.51,4.76,.006,2.35,edge);
  box(.08,L,4.70,4.79,2.32,2.39,metal);
  for(const u of [.79,6.52,12.55]){
    box(u-.088,u+.088,u<1?.52:1,4.51,1.91,2.09,metal);
  }
}

function arcade(b,builder,base,dem){
  const {at,p,L,face,box,slab,side}=localFacade47(b,6,builder,base);
  // Wall colours and the first and last blind sections survive under
  // the trees. The interrupted run between them follows the pier grid.
  row(b,builder,base,dem,b.p[6],b.p[7],[
    ...[8.91,14.91,20.91,26.91].map(x=>light(x,5.65,5.82,7.67,.24)),
    light(34.84,2.58,6.45,7.62,.21)
  ],[],4.04);
  face(0,start,-2,4.04,0,cement);
  face(end,L,-2,4.04,0,cement);
  face(start,end,-2,4.04,-inset,shade);
  side(start,-2,4.04,-inset,0,1,shade);
  side(end,-2,4.04,-inset,0,-1,shade);
  slab(start,end,4.04,-inset,0,down,shade);
  box(0,L,4.06,4.23,0,.051,edge);
  for(const u of piers)box(u-.15,u+.15,-2,4.04,-.65,-.35,cement);
  // Keep the walk and the wheels at the local terrain, not at a
  // common scan elevation spanning the full length of the building.
  const path=(u,d)=>{
    const [x,,z]=p(u,0,d);
    return [x,dem.surfaceAt(x,z)+.11,z];
  };
  for(let i=0;i<12;i++){
    const l=start+i*(end-start)/12,r=start+(i+1)*(end-start)/12;
    builder.addQuad('sidewalk',path(l,-inset),path(r,-inset),path(r,0),path(l,0),
      [0,0],[1,0],[1,1],[0,1],up);
  }
}

function annex(b,builder,base,dem){
  const p=b.p,f=localFacade47({...b,p:[p[7],p[10]]},0,builder,base);
  f.face(0,f.L,4.59,b.h,0,pale);
  // The lower block terminates near 4.5 m at its outer end. The
  // projected outline and both high eaves remain independent.
  for(const i of [7,8,9]){
    const {L,face}=localFacade47(b,i,builder,base);
    face(0,L,-2,1.13,0,cement);
    face(0,L,1.13,4.41,0,edge);
    face(0,L,4.41,4.59,0,metal);
  }
  const corner=i=>[p[i][0],base+4.59,p[i][1]];
  builder.addQuad('roofBitumen',corner(7),corner(8),corner(9),corner(10),
    [0,0],[0,2],[2,2],[2,0],up);
  // Projected photograph 3322_10, white double leaves on the right.
  row(b,builder,base,dem,p[10],p[11],[light(4.32,2.09,0,3.26,.23,'door')],
    [{l:0,r:6.37,b:-1,t:4.08,color:shade}]);
}

export function tradeWall722(b,i,builder,base,dem){
  if(i===2)porch(b,builder,base,dem);
  else if(i===6)arcade(b,builder,base,dem);
  else if(i===8)annex(b,builder,base,dem);
  else if(i===11){
    row(b,builder,base,dem,b.p[11],b.p[0],[
      light(11.57,1.49,0,3.77,.25,'door'),
      ...[1.93,4.83,7.25,10.48].map((x,k)=>light(x,[2.8,2.41,2.17,3.85][k],6.17,7.72,.23)),
      light(17.66,2.79,6.48,7.64),light(22.16,5.3,6.48,7.64)
    ],[{l:0,r:15.49,b:.79,t:4.07,color:brick},{l:15.49,r:25.53,b:.73,t:4.08,color:cement}]);
  }else if(![1,3,7,9,10].includes(i))return false;
  return true;
}

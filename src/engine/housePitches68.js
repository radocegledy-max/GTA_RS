import {Color} from 'three';
import sections from '../data/house-pitches68.json' with {type:'json'};
import {localFacade47} from './retail47.js';

const color=h=>new Color('#'+h).toArray();
const white=color('f1efdf'),shade=color('554840'),brown=color('694533');
const blue=color('37383d'),brick=color('a86d55'),dark=color('422f29');
const finishes={
  2661:['f4d480',white,[[.66,1.56,1.99,2.88],[5.50,1.56,6.83,2.88]]],
  2672:['c2a676',white],2685:['f2d794',white],
  2752:['c3d6d3',white,[[2.27,2.03,3.38,2.78]]],
  2756:['c7a69a',brown,[[2.17,1.61,3.40,2.98],[6.36,1.61,8.17,2.98]]],
  2759:['ded3c7',dark,[[1.99,2.02,3.39,3.28],[5.61,2.02,7.01,3.28],[9.36,2.02,10.76,3.28]]],
  2850:['d2bbb0',dark],3077:['ccb5a1',shade]
};
function checked(b){
  const s=sections[b.i];
  if(!s||b.c!=='house'||b.zbgis||b.west||b.airborneRoof||b.roof46||b.sectionEave||
    b.h!==s.wall||b.surveyRidge!==s.ridge||b.rf?.e?.length!==s.p.length||b.p?.length!==s.p.length)return;
  if(s.p.every(([x,z],k)=>x===b.p[k][0]&&z===b.p[k][1]))return s;
}
export function houseGround68(b,i,L,groundAt){
  const s=checked(b);
  if(!s||s.edge!==i||b.ho?.length||b.homeDoors?.[i]||(b.f?.[i]&1)||
    JSON.stringify(b.sectionWindows?.[i]??null)!==JSON.stringify(s.previous))return null;
  const [hex,frame,cells]=finishes[b.i],windows=[];
  for(const [l,y,r,t] of cells??s.previous[1]){
    const sill=Math.max(y,groundAt((l+r)*.5)+.12);
    if(l<.14||r>L-.14||sill>t-.36||t>b.h-.16)return null;
    windows.push({kind:'window',l,r,b:sill,t,source:'survey'});
  }
  return {pitch68:true,windows,tint:color(hex),frame};
}
function casing(f,l,r,y,t,col,d=.09){
  f.box(l-.075,l,y-.04,t,d-.09,d,col);
  f.box(r,r+.075,y-.04,t,d-.09,d,col);
  f.box(l-.075,r+.075,t,t+.075,d-.09,d,col);
  f.box(l-.086,r+.086,y-.065,y,d-.09,d+.07,col);
}
export function houseTrim68(b,i,builder,base,side){
  const f=localFacade47(b,i,builder,base),id=b.i;
  for(const [j,{l,r,b:y,t}] of side.windows.entries()){
    casing(f,l,r,y,t,side.frame);
    const n=id===2672||id===2850||id===2756&&j===1?3:2;
    for(let k=1;k<n;k++){
      const u=l+(r-l)*k/n;
      f.box(u-.03,u+.03,y+.016,t-.016,-.105,.056,side.frame);
    }
    if(id===2672)f.box(l,r,t-.33,t-.27,-.11,.064,white);
  }
  if(id===2759){
    for(const u of [4.85,7.81])f.box(u-.055,u+.055,.20,3.68,.012,.16,shade);
    f.face(0,f.L,.37,.84,.026,brown);
  }
  if(id===2752){
    f.face(.04,f.L-.04,3.27,3.30,.025,shade);
    f.face(.04,f.L-.04,.4,.7,.021,shade);
  }
  if(id===2756)f.face(.06,f.L-.06,.43,1.55,.026,color('b39c96'));
}
function quad(f,pts,normal,col,material='plasterClean'){
  f.builder.addQuad(material,...pts,[0,0],[1,0],[1,1],[0,1],normal,col);
}
function tri(f,a,b,c,col){
  f.builder.addTri('plasterClean',a,b,c,[0,0],[1,0],[.5,1],f.n,col,true);
}
function light(f,l,r,y,t,n,trim,depth=.46){
  const a=depth+.06;
  casing(f,l,r,y,t,trim,a);
  f.face(l,r,y,t,depth+.025,undefined,'winGlassModern');
  for(let i=1;i<n;i++){
    const u=l+(r-l)*i/n;
    f.box(u-.028,u+.028,y,t,depth+.01,a,trim);
  }
}
// Ends visible in registered frames. The small returns sit on the
// measured front pitch. Position and width are independent of the ridge.
// [left foot, right foot, left cap, right cap, cap height, return depth,
//  landing height on the core, optional glazing and sash count].
const ends={
  2661:[[3.48,8.85,6.02,6.02,5.81,2.93,6.09]],
  2672:[[3.38,8.43,4.59,7.37,5.78,1.95,6.06,[4.9,7.07,4.82,5.57,4,white]]],
  2685:[[3.47,8.56,4.91,7.15,5.22,2.06,5.61,[5.53,6.66,4.38,4.86,5,white]]],
  2756:[[.65,4.79,2.73,2.73,5.09,2.43,5.29,[2.54,2.96,3.86,4.39,1,brown]]],
  2759:[[.07,4.84,1.56,3.34,5.32,2.86,6.04,[2.32,2.81,4.32,4.89,1,brown]],
        [7.89,12.02,9.12,10.96,5.36,2.44,6.04,[9.85,10.34,4.34,4.91,1,brown]]],
  2850:[[4.52,7.57,6.03,6.03,5.30,2.34,5.45]]
};
function attic(f,id,s,params,pitch){
  const [l,r,L,R,h,deep,z,glass]=params;
  // The face of 2672 is behind the wall plane. Its previous
  // projecting eave hid both measured stacks in the source view.
  const recess=id===2672?.66:0;
  const front=(u,v,d=.46)=>f.p(u,v,d-recess),tone=color(finishes[id][0]);
  const y=id===2672?4.44:s.eave,low=id===2672?y:s.wall-.049;
  const a=front(l,y),b=front(r,y),c=front(R,h),d=front(L,h);
  tri(f,a,b,c,tone);
  if(L!==R)tri(f,c,d,a,tone);
  if(y!==low){
    f.face(l,r,low,y,.46,tone);
    f.side(l,low,y,.004,.46,-1,tone);f.side(r,low,y,.004,.46,1,tone);
    f.slab(l,r,low,.004,.46,[0,-1,0],tone);
  }
  const A=front(l-.18,y+.044,.75),B=front(r+.18,y+.044,.75);
  const C=front(R,h+.194,.75),D=front(L,h+.194,.75);
  const E=front(L,z,-deep),F=front(R,z,-deep);
  pitch(A,D,E);pitch(B,F,C);
  if(L!==R){pitch(D,C,F);pitch(D,F,E);}
  pitch(A,E,front(l,y,-deep));pitch(B,front(r,y,-deep),F);
  if(id===2672){
    const sill=front(l,y-.22,.39),last=front(r,y-.22,.39);
    pitch(sill,last,b);pitch(sill,b,a);
  }
  for(const [x,w,p,q] of [[a,d,A,D],[d,c,D,C],[c,b,C,B]]){
    if(x===d&&L===R)continue;
    quad(f,[x,w,q,p],[0,-1,0],shade);
    const lip=([x,y,z])=>[x,y-.108,z];
    quad(f,[lip(p),lip(q),q,p],f.n,dark);
  }
  if(glass)light(f,...glass,.46-recess);
  if(id===2850)tri(f,front(5.49,4.55,.481),front(6.57,4.55,.481),front(6.03,4.98,.481),dark);
}
function dish(f,u=3.43,h=4.07){
  const centre=f.p(u,h,.72),tin=color('cacacc');
  const at=t=>f.p(u+.4*Math.cos(t),h+.4*Math.sin(t),.80+.08*Math.cos(t)-.05*Math.sin(t));
  f.box(u-.03,u+.03,h-.37,h,.02,.74,shade);
  for(let j=0;j<16;j++)tri(f,centre,at(j*Math.PI/8),at((j+1)*Math.PI/8),tin);
}
function endWall(f,id,a,c,peak){
  const tone=color(finishes[id][0]),lip=([x,y,z])=>[x,y-.13,z];
  tri(f,a,c,peak,tone);
  for(const [u,v] of [[a,peak],[peak,c]]){
    const shift=([x,y,z])=>[x+f.n[0]*.036,y,z+f.n[2]*.036];
    quad(f,[lip(shift(u)),lip(shift(v)),shift(v),shift(u)],f.n,id===2752?blue:brick);
  }
}
// The two gable faces at the junction of the wings and the high end of
// the blue house are structural triangles in the measured roof boundary.
export function housePitch68(b,builder,base,pitch){
  const s=checked(b);
  if(!s)return false;
  const id=b.i,f=localFacade47(b,s.edge,builder,base);
  const ring=b.rf.e.map(([x,z])=>[x,base+s.eave,z]);
  const v=ring.concat(s.v.map(([u,d,h])=>f.p(u,h,d)));
  for(const [i,j,k] of s.t)pitch(v[i],v[j],v[k]);
  for(const [i,a] of ring.entries()){
    const c=ring[(i+1)%ring.length],n=localFacade47(b,i,builder,base).n;
    const low=([x,y,z])=>[x,base+b.h-.046,z];
    const lip=([x,y,z])=>[x,y-.078,z];
    const tone=i===s.edge?color(finishes[id][0]):shade;
    if(s.eave>b.h+.036)quad(f,[low(a),low(c),lip(c),lip(a)],n,tone);
    quad(f,[lip(a),lip(c),c,a],n,blue,'anthraciteMetal');
  }
  for(const params of ends[id]??[])attic(f,id,s,params,pitch);
  if(id===2685)dish(f,7.19,3.95);
  if(id===3077){
    endWall(f,id,ring[3],ring[4],v[8]);
    endWall(localFacade47(b,1,builder,base),id,v[12],ring[2],v[9]);
    for(const u of [2.67,3.14])f.face(u-.058,u+.058,4.93,5.16,.41,brick);
    dish(f);
  }
  if(id===2752){
    endWall(f,id,ring[0],ring[1],v[13]);
    for(const l of [2.40,7.20]){
      light(f,l,l+.89,5.54,6.53,3,white,.43);
      for(const h of [5.82,6.18])f.box(l,l+.89,h,h+.04,.44,.49,white);
    }
    f.box(2.84,7.64,7.39,7.49,.38,.50,blue);
    f.box(4.65,4.75,7.39,9.01,.38,.50,blue);
    for(const n of [-1,1])quad(f,[[4.67,7.45],[4.77,7.45],[4.77+n*.97,8.43],[4.67+n*.97,8.43]]
      .map(([u,h])=>f.p(u,h,.48)),f.n,blue);
  }
  return true;
}

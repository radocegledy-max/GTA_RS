import {Color} from 'three';
import {perforatedWall} from './facadePlan.js';
import {localFacade47} from './retail47.js';
import {mlynskaWall2147} from './houseSections48.js';

// Mlynská 9. Atlas 2147_5 and 2147_6, plus 1776946952.392534,
// 1776946950.293841 and 1776946956.090234. Heights above yg+.14.
// Rail and frame sections and shadow colours are approximate.
const colour=hex=>new Color('#'+hex).toArray();
const wall=colour('ded4d1'),trim=colour('f0ece9'),reveal=colour('bcb0ab'),
  frame=colour('30272a'),panel=colour('5f4932'),dark=colour('302b28'),
  brick=colour('613e38'),joint=colour('97817a'),soffit=colour('a67e52');
const down=[0,-1,0],up=[0,1,0];

function recess(f,{l,r,b,t},d,inside=reveal){
  f.side(l,b,t,d,0,1,inside);
  f.side(r,b,t,d,0,-1,inside);
  f.slab(l,r,t,d,0,down,inside);
  f.slab(l,r,b,d,0,up,trim);
}
function sash(f,c,d,divisions){
  const {l,r,b,t}=c;
  f.face(l,r,b,t,d-.015,frame);
  const at=[l,...divisions.map(a=>l+(r-l)*a),r];
  for(let j=1;j<at.length;j++){
    f.face(at[j-1]+.045,at[j]-.045,b+.055,t-.055,d,undefined,'winGlassModern');
    if(j>1)f.box(at[j-1]-.042,at[j-1]+.042,b,t,d-.012,d+.046,frame);
  }
}
function loggia(f,c){
  const {l,r,b,t}=c;
  recess(f,c,-.93,brick);
  f.slab(l,r,t-.012,-.93,0,down,soffit);
  // The actual opening occupies the central 2.64 m of the brick return.
  const door={l:6.91,r:9.55,b:4.54,t:6.84};
  function bond(left,right,s,h){
    f.face(left,right,s,h,-.94,joint);
    for(let i=0;b+i*.112<h;i++){
      const a=Math.max(s,b+i*.112),z=Math.min(h,b+(i+1)*.112-.009);
      if(z<=a)continue;
      for(let x=l-(i%2)*.131;x<right;x+=.262){
        const u=Math.max(x,left),v=Math.min(x+.251,right);
        if(v>u)f.face(u,v,a,z,-.93,brick);
      }
    }
  }
  bond(l,door.l,b,t);bond(door.r,r,b,t);
  bond(door.l,door.r,door.t,t);bond(door.l,door.r,b,door.b);
  f.side(door.l,door.b,door.t,-1.16,-.93,1,reveal);
  f.side(door.r,door.b,door.t,-1.16,-.93,-1,reveal);
  f.slab(door.l,door.r,door.t,-1.16,-.93,down,reveal);
  f.slab(door.l,door.r,door.b,-1.16,-.93,up,trim);
  sash(f,door,-1.13,[.29,.74]);
  for(let j=0;j<=4;j++){
    const u=l+.06+j*(r-l-.12)/4;
    f.box(u-.021,u+.021,b,b+1.01,-.16,-.11,dark);
    if(j<4)f.box(u+.065,u+(r-l-.12)/4-.065,b+.18,b+.73,-.125,-.075,panel);
  }
  for(const s of [.12,.76,.98])f.box(l,r,b+s,b+s+.04,-.16,-.074,dark);
  f.box(l-.03,r+.03,b-.045,b,-.16,.057,trim);
}
export function mlynska2147(b,i,builder,base,walls){
  const row=walls&&mlynskaWall2147(b,i);
  if(!row)return false;
  const f=localFacade47(b,i,builder,base);
  const cells=row.map(([l,b,r,t])=>({l,b,r,t}));
  if(cells.some(q=>q.r>f.L))return false;
  walls[i]={street:false,tint:wall,exposed:true};
  const panelWall=(bottom,top,holes,tint,material)=>
    perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,bottom,top,holes,tint,material);
  if(i===5){
    panelWall(-3,1.15,cells.slice(0,3),undefined,'stonePlinth');
    panelWall(1.15,b.h,cells.slice(3),wall);
    f.box(0,f.L,1.135,1.18,0,.048,trim);
    f.box(5.96,6.018,1.17,b.h,0,.048,trim);
  }else panelWall(-3,b.h,cells,wall);
  for(const [j,c] of cells.entries()){
    if(i===5&&j===8){loggia(f,c);continue;}
    const depth=i===5?[.46,.34,.30,.29,.26,.25,.23,.21][j]:.19;
    recess(f,c,-depth-.015);
    sash(f,c,-depth,i===5?(j<3?[]:j===5?[.31,.75]:[.67]):[]);
    f.box(c.l-.024,c.r+.024,c.b-.052,c.b,-.046,.058,frame);
    f.box(c.l-.032,c.r+.032,c.t,c.t+.04,-.02,.024,trim);
  }
  // An opaque brown patch is visible through the fence. No measured
  // recess or visible threshold. Keep the solid wall underneath.
  if(i===8)f.face(1.74,2.44,1.22,2.04,.009,panel);
  return true;
}

import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Nová 886/2. Rectifications of 1776946441.710371 and 1776946469.093328.
// The high windows cross the 3.80 m eave of the rear wing. Only this
// continuous 31.45 m face replaces the industrial roof's vertical infill.
const front=new Set([1]);
export function fullHeightNova63(b){
  if(b.i===2604&&b.c==='industrial'&&b.industrialRoof&&b.h===3.8&&b.p?.length===7&&
     b.p[1][0]===430.9&&b.p[1][1]===535.3&&!(b.f?.[1]&1))return front;
}
const col=h=>new Color('#'+h).toArray();
const sand=col('b99f98'),offWhite=col('ebe9e3'),umber=col('61504c'),grey=col('83746f');
const dark=col('343238'),steel=col('8b929c'),dust=col('c3aca7');
const timber=['433d3e','3d393d','494141','3c383a','484244'].map(col);
const brick=['914e42','a2594c','9c5343','b17060','844c45','936157'].map(col);

// Local brick relief is an approximation of the surviving exposed
// masonry beneath every old opening, not an image pasted to the wall.
function brickwork(f,x,axis){
  const l=x-.62,r=x+.62;
  f.face(l,r,2.13,3.37,.012,sand);
  for(let j=0;j<12;j++){
    const y=2.14+j*.102;
    for(let i=0;i<4+(j%2);i++){
      const a=l+.31*(i-.5*(j%2));
      f.face(Math.max(l,a)+.007,Math.min(r,a+.31)-.007,y,y+.092,.019,brick[(axis*3+i*5+j*7+i*j)%6]);
    }
  }
}

function nova(f,base){
  const cells=Array.from({length:13},(_,i)=>{
    const x=8.01+i*1.786;
    return {l:x-.578,r:x+.578,b:3.41,t:5.11,blind:i%2===1};
  });
  for(const x of [4.85,5.75,30.77])cells.push({l:x-.273,r:x+.273,b:4.47,t:5.1,vent:true});
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,7.12,cells,sand);
  for(const [j,{l,r,b,t,blind,vent}]of cells.entries()){
    const depth=blind?-.09:-.165;
    f.side(l,b,t,depth,0,1,grey);f.side(r,b,t,depth,0,-1,grey);
    f.slab(l,r,t,depth,0,[0,-1,0],umber);f.slab(l,r,b,depth,0,[0,1,0],grey);
    if(vent){
      f.face(l,r,b,t,depth,dark);
      continue;
    }
    const mid=(l+r)/2;
    brickwork(f,mid,j);
    f.box(l-.036,r+.036,3.34,3.411,-.045,.082,blind?grey:offWhite);
    if(blind){
      f.face(l,r,b,t,depth,j===1||j===7?col('b2987d'):dust);
      f.face(l,r,4.23,4.255,depth+.005,grey);
    }else{
      f.face(l,r,b,t,depth,offWhite);
      if(j===0||j===6){
        for(const [s,h]of [[b+.07,4.17],[4.26,t-.07]])
          f.face(l+.064,r-.064,s,h,depth+.014,undefined,'winGlassModern');
      }else f.face(l+.064,r-.064,b+.07,t-.07,depth+.014,undefined,'winGlassModern');
    }
  }
  f.box(6.52,6.99,4.66,5.1,.005,.107,grey);
  f.face(6.56,6.95,4.7,5.06,.112,offWhite);
  f.box(7.08,30.27,5.39,5.49,.001,.083,grey);
  f.box(0,f.L,6.65,7.06,-.005,.34,umber);
  f.box(0,f.L,7.06,7.13,-.04,.42,steel);
  f.face(0,f.L,-2.5,2.13,.027,dark);
  const count=Math.round(f.L/.137),step=f.L/count;
  for(let i=0;i<count;i++)f.face(i*step,i*step+step-.012,-1.7,2.113,.036,timber[i%timber.length]);
  f.box(0,f.L,2.08,2.145,.017,.103,umber);
}

// 3860_0: solid dusty-pink wall above a dark blue base. The small
// framed board on the left is legible only as coloured bands.
function pump(f){
  f.face(0,f.L,-3,1.1,0,col('485c81'));
  f.face(0,f.L,1.1,6.12,0,col('b98e9c'));
  f.box(.03,.143,-.4,6.08,.002,.14,steel);
  f.box(.53,1.93,2.27,3.36,.002,.047,offWhite);
  f.face(.56,1.9,3.18,3.33,.052,brick[0]);
  f.face(.56,1.9,2.77,2.84,.052,dark);
  f.face(.56,1.23,2.32,2.51,.052,col('d5bf68'));
  f.box(0,f.L,6.02,6.12,-.025,.082,lead);
}
const lead=col('535563');
export function renderNova63(b,i,builder,base){
  if(i===1&&fullHeightNova63(b))nova(localFacade47(b,i,builder,base),base);
  else if(b.i===3860&&i===0&&b.industrialRoof&&b.h===6.12&&b.p?.length===12&&
    b.p[0][0]===797.1&&b.p[0][1]===960.8&&!(b.f?.[0]&1))pump(localFacade47(b,i,builder,base));
  else return false;
  return true;
}

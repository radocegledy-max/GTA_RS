import earcut from 'earcut';
import {Color} from 'three';
import {localFacade47,inset} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// #2601, the single-storey connector between #2598 and #2603.
// Retain the registered parcel outline and ID. The rear masonry is
// on a 3.0–3.16 m setback in SRF1. At the eastern end this coincides
// with the small kink of the party wall. Do not box in the whole yard.
const color=h=>new Color('#'+h).toArray();
const rust=color('ab6a56'),taupe=color('c8afa4'),dark=color('5e5657');
const metal=color('adb3bc'),white=color('ece5dc'),clay=color('74332b');
function applies(b){
  return b.i===2601&&b.c==='house'&&b.p?.length===16&&b.p[0][0]===395.6&&b.p[0][1]===470&&
    !b.airborneRoof&&!b.zbgis&&!b.ho?.length&&!b.square;
}
export function prepareLink62(models){
  for(const b of models)if(applies(b)){
    // SRF1: yard lip 5.08 above datum, yard surface .60. The upper
    // returns at 11–13 m occupy a thin vertical plane with sky colours.
    // 1776946476.688596 shows the roof edge and sky up to both neighbours.
    b.h=4.46;b.surveyRidge=b.h;b.rise=0;
    b.estimate={source:'scan',h:b.h};b.calibrated=false;
    b.r='roofBitumen';b.rf={m:'flat'};b.link62=true;
  }
}
function rear(f,builder,base,ground,height){
  // Projected photo coordinates re-registered on the measured plane
  // using the dark door, air conditioner and short grille at the right.
  const cells=[
    [.95,1.98,ground(1.47),2.19,'door'],
    [2.77,3.38,1.98,3.18],[3.86,4.46,1.98,3.18],
    [5.50,7.02,2.52,3.12],[8.49,9.98,2.52,3.12],
    [11.97,13.43,1.47,2.29],[15.18,16.26,1.95,2.43]
  ].map(([l,r,b,t,kind])=>({l,r,b,t,kind}));
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,height,cells,taupe);
  for(const cell of cells){
    const {l,r,b,t,kind}=cell;
    inset(f,cell,2601);
    if(kind==='door')f.face(l+.055,r-.055,b+.065,t-.06,-.113,clay);
    const n=Math.max(2,Math.round((r-l)/.155));
    if(l!==11.97)for(let k=1;k<n;k++){
      const u=l+k*(r-l)/n;
      f.face(u-.013,u+.013,b+.06,t-.06,-.03,dark);
    }
    if(l>2)f.face(l-.045,r+.045,t,t+.044,.012,white);
  }
  f.box(7.21,8.05,2.68,3.22,-.015,.4,white);
  f.face(7.26,7.73,2.73,3.17,.411,metal);
  for(let k=0;k<8;k++)f.face(7.27,7.71,2.76+.05*k,2.78+.05*k,.416,dark);
  f.box(14.34,14.43,-.65,4.05,-.005,.09,metal);
  f.box(0,f.L,4.255,height,-.03,.71,metal);
}
function street(f,builder,base,ground,height){
  const cells=[
    [.12,2.29],[3.66,6.18],[6.88,9.36],[10.05,12.41],[13.17,15.46],[16.29,18.86]
  ].map(([l,r])=>({l,r,b:.73,t:3.18,kind:'shop'}));
  cells.push({l:19.2,r:20.27,b:ground(19.72),t:3.11,kind:'door'});
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,height,cells,rust);
  for(const cell of cells){
    inset(f,cell,2601);
    if(cell.kind==='shop'){
      f.box(cell.l-.044,cell.r+.044,.67,.73,-.148,.09,dark);
      f.face(cell.l,cell.r,2.47,2.53,-.093,metal);
    }
  }
  f.face(0,f.L,3.38,4.02,.009,taupe);
  f.box(0,f.L,4.04,4.18,-.034,.32,metal);
}
export function renderLink62(b,builder,dem,grid){
  if(!b.link62||!applies(b))return false;
  const p=b.p,base=b.yg+.14,h=b.h;
  const a=p[1].map((x,i)=>x+.418*(p[0][i]-x));
  const ring=[p[0],a,...p.slice(3)];
  grid.addPolygon(ring);
  for(let i=0;i<ring.length;i++){
    const f=localFacade47({p:ring},i,builder,base);
    const ground=u=>dem.surfaceAt(...f.at(u,0))-base-.045;
    if(i===1)rear(f,builder,base,ground,h);
    else if(i===8)street(f,builder,base,ground,h);
    else{
      f.face(0,f.L,-3,h,0,i===4||i===6?rust:taupe);
      f.face(0,f.L,h-.12,h,.008,metal);
    }
  }
  const idx=earcut(ring.flat());
  for(let j=0;j<idx.length;j+=3){
    const tri=idx.slice(j,j+3).map(i=>ring[i]);
    builder.addTri(b.r,...tri.map(([x,z])=>[x,base+h,z]),...tri.map(([x,z])=>[x/4,z/4]),[0,1,0],undefined,true);
  }
  return true;
}

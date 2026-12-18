import {CanvasTexture,Color,MeshStandardMaterial,SRGBColorSpace} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// P. Hostinského 6098/1. U starts at the BU wall vertex, heights are over
// yg + 14 cm. SRF1 pass 20 sees the sloped cornice end to end. Pass 24
// confirms the divisions and shows the service side. Returns far beyond
// the two glass walls include reflections of the opposite apartment blocks.
const plan=[[9.9,325.1],[-4.4,350.3],[-2.8,356],[44.9,383.1],[42.2,387.9],[51.6,393.2],[70.7,359.7]];
function original(b){
  return b.i===3208&&b.c==='retail'&&b.w==='retailLidl'&&!b.ho?.length&&!b.airborneRoof&&
    b.p?.length===plan.length&&plan.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z&&!(b.f?.[i]&1));
}
const low=6.25,high=7.49,dock=4.66,soffit=3.85;
export function prepareHostinskeho65(models){
  for(const b of models){
    if(!original(b)||!Number.isFinite(b.yg))continue;
    b.h=low;b.rise=1.24;b.surveyRidge=high;
    b.rf={m:'shed'};b.estimate={source:'scan',h:low};b.calibrated=false;
    b.hostinskeho65=true;
  }
}
const c=hex=>new Color('#'+hex).toArray();
const steel=c('858f9a'),grey=c('a6afbb'),ash=c('c6cbd0'),porcelain=c('eaebeb');
const frame=c('37404a'),ink=c('29333d'),silver=c('dce1e4'),rail=c('737f8c');
const red=c('b92332'),blue=c('16397b'),up=[0,1,0],down=[0,-1,0];
const glass='winGlassModern';
const badgeKey='lidlHostinskeho65';
function badgeMaterial(mats){
  if(!mats)return false;
  if(Object.hasOwn(mats,badgeKey))return !!mats[badgeKey]?.map;
  if(typeof document==='undefined')return false;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext?.('2d');
  if(!ctx?.arc)return false;
  ctx.fillStyle='#153883';ctx.fillRect(0,0,512,512);
  ctx.beginPath();ctx.arc(256,256,239,0,2*Math.PI);
  ctx.fillStyle='#ffdf31';ctx.fill();
  ctx.strokeStyle='#e32733';ctx.lineWidth=7;ctx.stroke();
  ctx.font='900 154px Arial, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillStyle='#173e87';
  for(const [ch,x] of [['L',111],['D',309],['L',412]])ctx.fillText(ch,x,264,95);
  ctx.fillStyle='#e32733';
  ctx.beginPath();ctx.arc(185,180,23,0,2*Math.PI);ctx.fill();
  ctx.save();ctx.translate(205,254);ctx.rotate(-.8);
  ctx.fillRect(-18,-45,36,90);ctx.fillRect(-33,-45,56,15);ctx.fillRect(-33,32,63,15);
  ctx.restore();
  const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;
  mats[badgeKey]=new MeshStandardMaterial({map,roughness:.48});
  return true;
}
function badge(f,u,ready){
  f.box(u-1.16,u+1.16,3.88,6.2,-.04,.163,blue);
  if(ready)f.face(u-1.15,u+1.15,3.89,6.19,.175,undefined,badgeKey);
}

// The outer cladding spans the diagonal entrance only above the soffit.
// Derive the hidden corners from the actual source lines, not rounded
// copies. The collision polygon below the overhang stays cadastral.
function intercept(f,g){
  const u=((g.x-f.x)*g.c-(g.z-f.z)*g.a)/(f.a*g.c-f.c*g.a);
  const [x,z]=f.at(u,0);
  return [u,(x-g.x)*g.a+(z-g.z)*g.c,[x,z]];
}
function strip(f,l,r,b1,b2,t1,t2,d,col,material='plasterClean'){
  f.builder.addQuad(material,f.p(l,b1,d),f.p(r,b2,d),f.p(r,t2,d),f.p(l,t1,d),
    [0,0],[1,0],[1,1],[0,1],f.n,col);
}
function cornice(f,l,r,h1,h2){
  strip(f,l,r,h1-1.12,h2-1.12,h1-.36,h2-.36,0,grey);
  strip(f,l,r,h1-.36,h2-.36,h1-.26,h2-.26,0,frame);
  strip(f,l,r,h1-.26,h2-.26,h1,h2,0,silver);
}
function curtain(f,end,ready){
  const h=u=>low+(high-low)*u/end;
  f.face(0,.52,-2,h(.52)-1.12,0,porcelain);
  f.face(.52,f.L,-2,.43,0,frame);
  f.face(.52,f.L,.43,soffit,0,ink);
  strip(f,.52,end,soffit,soffit,h(.52)-1.12,high-1.12,0,ink);
  // Twelve standard fields followed by five narrower divisions. A dark
  // end post closes the gap to the diagonal pair of sliding doors.
  const posts=[.52,2.24,4.08,5.81,7.58,9.43,11.21,13.03,14.74,16.55,18.3,20.23,22,
    23.18,24.39,25.79,27.15,28.48,f.L,30.85,32.13,end];
  for(let i=1;i<posts.length;i++){
    const l=posts[i-1]+.034,r=posts[i]-.034;
    if(posts[i]<=f.L)f.face(l,r,.49,3.795,.012,undefined,glass);
    strip(f,l,r,4.025,4.025,h(l)-1.165,h(r)-1.165,.012,undefined,glass);
  }
  for(const x of posts)f.box(x-.034,x+.034,x<=f.L?.39:soffit,h(x)-1.12,-.055,.052,frame);
  f.box(.52,f.L,3.79,soffit,-.03,.095,frame);
  f.box(.52,end,soffit,4.025,-.03,.095,frame);
  cornice(f,0,end,low,high);
  badge(f,29.69,ready);
}
function entrance(f,bottom,ready){
  f.face(0,f.L,-2,soffit,-.038,frame);
  f.side(0,-2,soffit,-.038,0,1,frame);
  f.side(f.L,-2,soffit,-.038,0,-1,frame);
  f.slab(0,f.L,soffit,-.038,0,down,frame);
  const mid=f.L/2;
  for(const [l,r] of [[.06,1.58],[1.68,mid-.035],[mid+.035,f.L-1.68],[f.L-1.58,f.L-.06]]){
    const moving=l>1.6&&r<f.L-1.6;
    f.face(l,r,moving?bottom:.38,3.29,-.019,undefined,glass);
    f.face(l,r,3.38,3.76,-.019,undefined,glass);
    if(moving)f.face(l,r,.72,2.31,.004,red);
  }
  if(ready)f.face(mid-.69,mid+.69,.83,2.21,.024,undefined,badgeKey);
  for(const u of [.035,1.63,mid,f.L-1.63,f.L-.035])f.box(u-.032,u+.032,bottom,3.8,-.04,.05,rail);
  f.box(0,f.L,3.29,3.38,-.04,.074,silver);
  f.box(0,f.L,3.76,soffit,-.04,.1,frame);
}
function panels(f,base,top,cells,paint=porcelain){
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-2,top,cells,paint);
  for(const {l,r,b,t,kind} of cells){
    const d=kind==='gate'?-.32:-.16;
    f.side(l,b,t,d,0,1,steel);f.side(r,b,t,d,0,-1,steel);
    f.slab(l,r,t,d,0,down,steel);f.slab(l,r,b,d,0,up,steel);
    f.face(l,r,b,t,d,frame);
    if(kind==='window'){
      f.face(l+.05,r-.05,b+.07,t-.07,d+.012,undefined,glass);
      f.box(l-.03,r+.03,b-.045,b,d,.08,steel);
    }else if(kind==='gate'){
      f.face(l+.27,r-.27,b,t-.55,d+.012,rail);
      for(let y=t-.96;y>b;y-=.43)f.face(l+.27,r-.27,y,y+.034,d+.026,ink);
      for(const u of [l,r-.19])f.box(u,u+.19,b,t,d,.078,ink);
      f.box(l,r,t-.45,t,0,.084,ink);
    }else{
      f.face(l+.064,r-.064,b,t-.075,d+.014,kind==='pale'?grey:ink);
      f.box(r-.3,r-.12,b+1.03,b+1.07,d+.014,d+.09,silver);
    }
  }
}
function service(f,base,ground,start,ready){
  // The two boards between the glazing and the small opening belong
  // to AdStudio. Leave this part of the wall clear for their housings.
  panels(f,base,4.12,[
    {l:.09,r:3.68,b:.42,t:3.79,kind:'window'},
    {l:19.63,r:21.98,b:1.28,t:2.43,kind:'window'},
    {l:34.78,r:36.03,b:ground(f,35.42),t:2.43},
    {l:37.47,r:38.67,b:ground(f,38.07),t:2.43}
  ]);
  f.face(start,0,soffit,4.12,0,frame);
  f.face(start,3.72,4.12,high-1.12,0,frame);
  for(const [l,r] of [[start,-2.16],[-2.16,.06],[.06,1.86],[1.86,3.72]]){
    f.face(l+.047,r-.047,4.13,high-1.15,.011,undefined,glass);
  }
  f.box(1.81,1.91,.42,3.79,-.16,.045,frame);
  f.box(start,3.72,soffit,4.12,-.04,.072,frame);
  f.face(3.72,f.L,4.12,high-1.12,0,grey);
  cornice(f,start,f.L,high,high);
  for(const y of [4.12,4.86,5.6,6.34])f.face(3.72,f.L,y,y+.031,.014,rail);
  for(const [l,r] of [[3.72,34.78],[36.03,37.47],[38.67,f.L]])f.face(l,r,-1,.54,.009,steel);
  badge(f,-.82,ready);
}
function back(f,base,ground){
  panels(f,base,4.16,[
    {l:2.83,r:4.14,b:ground(f,3.48),t:3.08},
    {l:7.6,r:9.98,b:ground(f,8.79),t:3.08,kind:'window'},
    {l:15.49,r:16.35,b:ground(f,15.92),t:3.04,kind:'pale'}
  ]);
  f.face(0,f.L,4.16,low-1.12,0,ash);
  cornice(f,0,f.L,low,low);
  f.box(0,f.L,4.16,4.33,0,.14,steel);
  for(const x of [.16,10.8,20.8,32,36.4,42.4,53,63.4,66.2])
    f.box(x-.124,x+.124,-1,low-.35,-.014,.14,rail);
}
function loading(f,base,ground){
  panels(f,base,dock,[{l:1.15,r:4.86,b:ground(f,3),t:3.72,kind:'gate'}]);
  f.box(.02,f.L-.02,4.04,dock,-.02,2.12,ash);
  f.face(.02,f.L-.02,4.15,4.48,2.134,rail);
}
export function renderHostinskeho65(b,builder,base,key,rgb,dem,mats,grid){
  if(!b.hostinskeho65||!original(b)||b.h!==low||b.surveyRidge!==high||b.rf?.m!=='shed')return false;
  const f=b.p.map((p,i)=>localFacade47(b,i,builder,base)),ready=badgeMaterial(mats);
  const ground=(wall,u)=>dem.surfaceAt(...wall.at(u,0))-base-.04;
  const [end,start,corner]=intercept(f[0],f[2]),[step,limit,joint]=intercept(f[5],f[2]);
  curtain(f[0],end,ready);entrance(f[1],ground(f[1],2.96),ready);
  service(f[2],base,ground,start,ready);
  loading(f[3],base,ground);
  f[4].face(0,f[4].L,-2,dock,0,porcelain);
  f[4].face(0,f[4].L,4.09,dock,.018,steel);
  f[2].face(f[2].L,limit,dock,high-1.12,0,grey);
  cornice(f[2],f[2].L,limit,high,high);
  f[5].face(0,step,-2,dock,0,porcelain);
  strip(f[5],step,f[5].L,-2,-2,high-1.12,low-1.12,0,porcelain);
  cornice(f[5],step,f[5].L,high,low);
  back(f[6],base,ground);
  const [p0,p1,p2,p3,p4,p5,p6]=b.p;
  function roof(q,heights){
    builder.addTri(key,...q.map(([x,z],i)=>[x,base+heights[i],z]),...q.map(([x,z])=>[x/4,z/4]),up,rgb,true);
  }
  roof([p0,corner,joint],[low,high,high]);roof([p0,joint,p6],[low,high,low]);
  roof([p3,p4,p5],[dock,dock,dock]);roof([p3,p5,joint],[dock,dock,dock]);
  const cover=[p1,corner,p2];
  builder.addTri('roofSoffit',...cover.map(([x,z])=>[x,base+soffit,z]),...cover.map(([x,z])=>[x/4,z/4]),down,ash);
  grid?.addCeiling?.(cover,base+soffit);
  // Preserve all eight skylights measured in premises51. Set the curb
  // into the new inclined plane instead of floating above the lower side.
  const h=low+(high-low)*17.665/end;
  for(const u of [7.05,11.71,22.93,28.31,33.91,44.88,50.43,55.94]){
    f[0].box(16.88,18.45,h-.05,h+.155,-u-4.45,-u,ash);
    f[0].slab(17.02,18.31,h+.167,-u-4.3,-u-.15,up,steel);
    for(const d of [1.48,2.97])f[0].box(17,18.34,h+.159,h+.18,-u-d-.04,-u-d+.04,silver);
  }
  return true;
}

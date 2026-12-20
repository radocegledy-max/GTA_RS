import {Color} from 'three';
import {band,cap} from './sobotkaUtilities.js';
import {localFacade47} from './retail47.js';

// Two different plants beside the Rimava. The 2024 GKÚ/NLC image and both
// previous cycles agree with the 2026 cameras 1776945817.598955 and
// 1776945819.897523. SRF1 constrains the street elevations, the rear walls
// are schematic. Do not copy the other hall's openings to the river side.
const paint=n=>new Color(n).toArray();
const pale=paint(0xd3d4d0),white=paint(0xedeeeb),metal=paint(0x5d656d),dark=paint(0x353942);
const green=paint(0x477957),mint=paint(0x92ad85),light=paint(0xb9cbb2);
const gray=paint(0xb9bec1),ochre=paint(0xd8af5c),brick=paint(0x924e3c);
const key='plasterClean',up=[0,1,0];

export function prepareRimavaWorks116(b){
  const west=b.i===2847;
  if((!west&&b.i!==3123)||b.ho?.length||b.p?.length!==(west?9:10)||
     b.p[0][0] !== (west?12.1:39.9)||b.p[0][1] !== (west?766:739.3))return;
  const h=west?9.24:11.54;
  Object.assign(b,{c:'industrial',h,rf:{m:'flat'},r:'plasterClean',w:'plasterClean',
    calibrated:false,estimate:{source:'scan',h},rimavaWorks116:true});
  delete b.orthoRoofRgb;
  delete b.rise;
  delete b.surveyRidge;
}

function frame(b,builder,grid,origin,axis){
  const base=b.yg+.14,L=Math.hypot(...axis),a=axis[0]/L,c=axis[1]/L;
  const at=(u,v)=>[origin[0]+a*u-c*v,origin[1]+c*u+a*v];
  function prism(l,r,d,e,h,t,col,collide=false){
    const p=[at(l,d),at(l,e),at(r,e),at(r,d)];
    band(builder,p,base+h,base+t,key,col);
    cap(builder,p,base+t,key,col);
    if(collide)grid.addPolygon(p);
    return p;
  }
  function shell(l,r,d,e,t,col,roof){
    const p=prism(l,r,d,e,-2,t-.11,col,true);
    prism(l-.12,r+.12,d-.12,e+.12,t-.11,t+.04,roof);
    return [0,1,2,3].map(i=>localFacade47({p},i,builder,base));
  }
  return {at,base,prism,shell};
}

function ring([x,z],r,n=32){
  return Array.from({length:n},(_,i)=>[x+r*Math.cos(i*2*Math.PI/n),z-r*Math.sin(i*2*Math.PI/n)]);
}
function stack(builder,centre,low,top,lower,upper,col){
  const p=ring(centre,lower),q=ring(centre,upper);
  const xyz=([x,z],y)=>[x,y,z];
  for(let i=0;i<p.length;i++){
    const j=(i+1)%p.length,rad=-2*Math.PI*(i+.5)/p.length;
    builder.addQuad(key,xyz(p[i],low),xyz(p[j],low),xyz(q[j],top),xyz(q[i],top),
      [i/10,0],[(i+1)/10,0],[(i+1)/10,(top-low)/3],[i/10,(top-low)/3],
      [Math.cos(rad),(lower-upper)/(top-low),Math.sin(rad)],col,true);
  }
  const inside=ring(centre,upper*.83),lip=ring(centre,upper+.04);
  band(builder,lip,top-.12,top,key,metal);
  cap(builder,lip,top,key,gray,inside);
  band(builder,inside,top-1,top,key,dark,true);
  cap(builder,inside,top-1,key,dark);
  return p;
}

function opening(f,l,r,h,t,n){
  f.box(l-.07,r+.07,h-.07,t+.07,0,.052,pale);
  f.face(l,r,h,t,.055,dark,'winGlassModern');
  for(let j=1;j<n;j++){
    const x=l+(r-l)*j/n;
    f.box(x-.034,x+.034,h,t,.055,.098,pale);
  }
  f.box(l,r,t-.41,t-.35,.055,.098,pale);
  f.box(l-.08,r+.08,h-.08,h-.03,.01,.16,metal);
}

function gate(f,l,r,h){
  f.box(l-.14,r+.14,-.38,h+.16,0,.09,metal);
  f.face(l,r,-.12,h,.095,green);
  f.box(l-.06,r+.06,h+.04,h+.12,.09,.21,dark);
}

// The west wing has its own raised white tower. Its tall inset and the two
// short windows are visible only between the tree and stack in frame 5819.
function westPlant(b,builder,grid){
  const {base,at,prism,shell}=frame(b,builder,grid,[-10.9,731],[.8617,.5074]);
  const roof=paint(0xbbc5c6),warm=paint(0x946752);
  const front=shell(0,24.94,0,18.75,9.24,pale,roof)[3];
  front.face(.04,24.90,5.75,9.1,.014,warm);
  front.box(0,24.94,8.88,9.13,.02,.22,brick);
  gate(front,1.08,3.54,4.52);
  // Four light vents along the seam, visible in the last two orthophotos.
  prism(-.05,25.02,9.19,9.42,9.26,9.36,metal);
  for(const u of [3.8,9.32,14.89,20.47]){
    const p=ring(at(u,9.3),.4,16);
    band(builder,p,base+9.27,base+9.88,key,metal);
    cap(builder,p,base+9.88,key,white);
  }
  const tower=shell(24.93,31.68,-.28,18.85,14.41,pale,white)[3];
  tower.box(2.16,6.70,7.53,12.54,.01,.08,metal);
  tower.face(2.25,6.61,9.28,12.43,.09,warm);
  tower.face(2.25,6.61,7.6,9.22,.09,dark,'winGlassModern');
  opening(tower,2.32,3.98,5.14,7.02,2);
  for(const s of [4.94,6.14])opening(tower,s,s+.46,6.32,6.99,1);
  shell(31.67,37.6,0,18.51,8.86,gray,roof);
  // The freestanding tapered stack has its own ground collision. The
  // raw upper rim is at Y=27.92 in the game datum, not relative to the deck.
  const centre=[1.17,731.97];
  grid.addPolygon(stack(builder,centre,base-1.6,27.92,1.97,1.49,paint(0x8c5344)));
}

function eastPlant(b,builder,grid){
  const {base,at,prism,shell}=frame(b,builder,grid,[39.9,739.3],[.8585,.5128]);
  const wing=shell(.05,19.65,0,6.02,4.74,ochre,gray);
  opening(wing[3],10.4,12.42,1.73,3.3,2);
  opening(wing[3],14.03,14.52,1.73,3.3,1);
  const hall=shell(.05,20.59,6,22.15,11.54,pale,mint);
  gate(hall[0],1.47,5.3,5.13);
  opening(hall[3],8.28,10.64,5.45,7.12,3);
  opening(hall[3],11.41,15.68,5.45,7.12,4);
  hall[0].box(6.11,6.25,.06,11.43,.01,.12,gray);
  prism(5.21,16.1,10.48,18.48,11.53,12.95,mint);
  prism(5.15,16.17,10.42,18.55,12.92,13.07,light);
  shell(19.62,26.86,.02,6.01,8.92,pale,light);
  shell(20.58,26.86,6,15.95,8.92,pale,light);
  shell(26.85,28.83,11.2,15.95,8.92,pale,light);
  shell(.08,16.53,22.14,28.44,4.41,gray,white);
  // The two groups on the river-side deck are only seen from above.
  for(const u of [3,11.5]){
    prism(u-2.27,u+2.27,22.61,26.52,4.4,5.62,white);
    for(const i of [-1,1])for(const j of [-1,1])
      cap(builder,ring(at(u+i,24.56+j*.91),.49,12),base+5.64,key,metal);
  }
  // The upper green rim has direct returns. The narrower flue's position
  // comes from the aerial plan and its top from the two northern cameras.
  const vessel=at(18.55,24.12),outer=ring(vessel,2.51);
  grid.addPolygon(outer);
  band(builder,outer,base-1.3,9.1,key,green);
  cap(builder,outer,9.1,key,mint);
  band(builder,outer,8.95,9.2,key,metal);
  cap(builder,outer,9.2,key,metal,ring(vessel,2.44));
  stack(builder,at(4.5,25.09),base+4.41,27.68,.78,.70,green);
}

export function renderRimavaWorks116(b,builder,grid){
  if(!b.rimavaWorks116)return false;
  if(b.i===2847)westPlant(b,builder,grid);
  else if(b.i===3123)eastPlant(b,builder,grid);
  else return false;
  return true;
}

import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// XGRIDS 1776946608.406628, 1776946607.107438, 1776946605.808245.
// Physical recesses from the registered SRF1 returns. The new row is
// above the lean-to, on a separate wall 5.4 m behind the kerb-side one.
const rgb=hex=>new Color('#'+hex).toArray();
const plaster=rgb('ddd8d5'),shade=rgb('aaa4a1'),iron=rgb('39373b'),dark=rgb('25242b');
const cell=(x,w,b,t,d)=>({x,l:x-w/2,r:x+w/2,b,t,d:-d});
function recess(f,{l,r,b,t,d}){
  f.side(l,b,t,d,0,1,shade);f.side(r,b,t,d,0,-1,shade);
  f.slab(l,r,b,d,0,[0,1,0],shade);f.slab(l,r,t,d,0,[0,-1,0],shade);
}
function light(f,q,columns,transom){
  const {l,r,b,t,d}=q;
  recess(f,q);
  f.face(l,r,b,t,d,iron);
  f.face(l+.055,r-.055,b+.055,t-.055,d+.012,undefined,transom?'sashPane':'winGlassModern');
  for(let i=1;i<columns;i++){
    const x=l+i*(r-l)/columns;
    f.box(x-.034,x+.034,b+.04,t-.04,d+.014,d+.043,iron);
  }
  if(transom)f.box(l+.04,r-.04,2.935,3.015,d+.044,d+.062,iron);
  f.box(l-.036,r+.036,b-.034,b+.004,d+.02,.075,dark);
}
function pipe(f,x,b,t){
  f.box(x-.06,x+.06,b,t,.022,.142,dark);
  f.box(x-.078,x+.078,t-.18,t,.015,.405,dark);
}
export function annex2792(b,builder,base){
  const f=localFacade47(b,1,builder,base);
  if(Math.abs(f.L-19.25)>.15||b.h<4.2)return false;
  const windows=[[2.45,.39],[5.50,.34],[8.48,.31],[11.50,.22],
    [15.40,.28],[16.90,.34],[18.48,.17]].map(([x,d])=>cell(x,x<13?2.36:.78,2.24,4.04,d));
  const door=cell(13.8,.96,.29,2.38,.14);
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,b.h,[...windows,door],plaster);
  for(const q of windows)light(f,q,q.x<13?2:1,q.x<13);
  for(const x of [.81,10.10])pipe(f,x,-.32,4.5);
  for(const [l,r] of [[0,door.l],[door.r,f.L]])f.face(l,r,-2,.62,.01,shade);
  f.box(-.07,f.L+.07,4.44,4.68,0,.408,iron);
  f.box(-.10,f.L+.10,4.415,4.525,.405,.45,dark);

  // The door has a metal vent and a cluster of caution labels. Its
  // text is too small to transcribe. Keep the two visible utility covers.
  const brown=rgb('44282c'),aluminium=rgb('a9a8a2');
  const {l,r,t,d}=door;
  recess(f,door);
  f.face(l,r,door.b,t,d,brown);
  f.box(l-.02,r+.02,-.25,.285,0,.24,shade);
  f.face(l+.08,r-.08,2.07,2.29,d+.008,aluminium);
  for(let i=0;i<4;i++)f.face(l+.10,r-.10,2.09+.05*i,2.11+.05*i,d+.012,iron);
  f.face(l+.16,r-.16,1.34,2.025,d+.015,rgb('dfddd8'));
  f.face(l+.17,r-.17,1.80,2.016,d+.025,rgb('ccb94d'));
  f.box(17.06,17.92,.62,1.79,0,.055,rgb('cbc4bb'));
  f.box(18.01,18.86,.88,1.36,0,.062,rgb('754644'));
  f.box(13.58,13.95,3.28,3.62,0,.045,aluminium);
  return true;
}

// Intersect the actual sloping roof with both outer edges. Replace
// only its vertical step, leaving its pitches and both end walls intact.
export function clerestory2792(b,builder,base,section){
  const a=section.angle*Math.PI/180,nx=Math.cos(a),nz=Math.sin(a);
  const position=([x,z])=>x*nx+z*nz;
  const [offset,top]=section.points[2],low=section.points[3][1];
  const plane=Math.min(...b.p.map(position))+offset;
  const ends=[];
  b.p.forEach(([x,z],i)=>{
    const [u,v]=b.p[(i+1)%b.p.length],d=position([x,z]),e=position([u,v]);
    if((d-plane)*(e-plane)>=0)return;
    const k=(plane-d)/(e-d);
    ends.push([x+(u-x)*k,z+(v-z)*k]);
  });
  if(ends.length!==2)return builder;
  ends.sort((a,b)=>a[0]-b[0]);
  const f=localFacade47({p:ends},0,builder,base);
  if(f.L<18.9||f.L>19.65)return builder;
  const windows=[2.78,5.75,8.65,11.55,14.46,17.4].map(x=>cell(x,2.18,6.32,7.36,.23));
  perforatedWall(builder,ends[0],[f.a,f.c],f.n,f.L,base,low,top,windows,plaster);
  for(const q of windows)light(f,q,3,false);
  for(const x of [.42,f.L-.32])pipe(f,x,low-.11,top-.10);
  f.box(-.14,f.L+.14,top-.14,top,0,.59,iron);
  f.box(0,f.L,top-.34,top-.14,0,.39,plaster);
  for(const x of [4.23,7.14,10.06,12.99,15.92])f.box(x-.14,x+.14,top-.64,top-.33,0,.34,shade);
  const onPlane=([x,,z])=>Math.abs(x*nx+z*nz-plane)<1e-6;
  return {addTri(key,p,q,r,...args){
    if(key==='plasterClean'&&[p,q,r].every(onPlane))return;
    builder.addTri(key,p,q,r,...args);
  }};
}

import {Color} from 'three';
import {localFacade47} from './retail47.js';

const paint=s=>new Color(s).toArray();
const pale=paint('#e2e5e9'),ochre=paint('#e6bc8e'),metal=paint('#8192ab');
const panel=paint('#798fa9'),shadow=paint('#464451'),dark=paint('#232434');
const white=paint('#f5f5ee'),teal=paint('#598292'),glass=paint('#323444');
const frame=paint('#b5bcc4'),steel=paint('#626574');

// 4104_4 contains the small shield directly over the gate. These are the
// interior pixel bounds of the sign in the 511 x 113 survey patch. Use
// this rectangle alone. Neither the old shadows nor the photographed
// cantilevers should appear on the regenerated wall.
export function loadingSign(scans){
  const entry=scans?.facades?.['4104_4'];
  if(!entry||entry[0]!==19||scans.atlases?.[19]!=='atlas_19.jpg'||
    !scans.photoKeys?.includes('4104_4'))return null;
  const [page,l,b,r,t]=entry;
  if(Math.abs(l-.00171)>.00001||Math.abs(t-.71753)>.00001||
    Math.abs(b-.66333)>.00001||Math.abs(r-.25122)>.00001)return null;
  return {page,u:l+389/2048,v:t-46/2048,r:l+411/2048,t:t-24/2048};
}

// Longitudinal stations run from the 4104_3 corner. SRF1 locates the
// blue wall above the two-tone plinth and the middle gate (31.90–34.95 m).
// 4104_3 has no row of windows. Panel recesses and trim depth are estimates.
export function drawLoadingWall(b,i,builder,yStreet,mats,scans){
  if(b.i!==4104||(i!==3&&i!==4)||b.p[4]?.[0]!==-907.1||
     b.p[5]?.[0]!==-883.2||b.h<6.9)return false;
  const f=localFacade47(b,i,builder,yStreet);
  if(i===3){
    f.face(0,f.L,-2,.69,0,paint('#ad866d'));
    f.face(0,f.L,.69,b.h,0,metal);
    return true;
  }
  const openings=[[8.26,10.43,-.10,2.52],[31.90,34.95,0,3.06],[38.93,40.76,1.08,2.30]];
  for(const [a,c,color] of [[-2,.66,ochre],[.66,1.33,pale],[1.33,5.6,panel],
    [5.6,6.18,steel],[6.18,6.90,pale],[6.90,b.h,shadow]]){
    let u=0;
    for(const [l,r,s,t] of openings){
      if(s>=c||t<=a)continue;
      if(u<l)f.face(u,l,a,c,0,color);
      if(a<s)f.face(l,r,a,s,0,color);
      if(t<c)f.face(l,r,t,c,0,color);
      u=r;
    }
    if(u<f.L)f.face(u,f.L,a,c,0,color);
  }
  for(const [l,r,s,t]of openings){
    f.side(l,s,t,-.09,0,1,shadow);f.side(r,s,t,-.09,0,-1,shadow);
    f.slab(l,r,s,-.09,0,[0,1,0],frame);f.slab(l,r,t,-.09,0,[0,-1,0],shadow);
  }
  const [a,c,g]=openings;
  f.face(...a,-.09,teal);f.box(9.315,9.375,a[2],a[3],-.09,-.04,shadow);
  f.face(...g,-.09,glass);f.box(39.80,39.89,g[2],g[3],-.09,-.03,frame);
  f.box(g[0]-.05,g[1]+.05,g[2]-.064,g[2],-.09,.06,pale);
  // Photo and independent coloured returns resolve five columns and
  // six rows, starting with white at bottom left.
  for(let col=0;col<5;col++)for(let row=0;row<6;row++){
    const l=c[0]+col*.61,s=row*.51;
    f.face(l,l+.61,s,s+.51,-.09,(col+row)%2?dark:white);
  }
  const sign=loadingSign(scans),key=sign&&'scanAtlas_'+sign.page;
  f.box(32.38,34.47,3.19,4.48,-.01,.05,pale);
  if(sign&&mats?.[key]){
    const {u,v,r,t}=sign;
    builder.addQuad(key,f.p(32.41,3.22,.056),f.p(34.44,3.22,.056),
      f.p(34.44,4.45,.056),f.p(32.41,4.45,.056),[u,v],[r,v],[r,t],[u,t],f.n);
  }
  return true;
}

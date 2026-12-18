import {Color} from 'three';
import shell from '../data/kupelna84.json' with {type:'json'};
import {perforatedWall} from './facadePlan.js';
import {housePitch62} from './houseSections.js';
import {upperStrip} from './houseFronts58.js';
import {localFacade47} from './retail47.js';
import {roofBox} from './rimava.js';

// Kúpeľná 8. The cadastral ring covers the rear 48.26 m². An independent
// 60.24 m² visual wing and collider close the gap to the street. Preserve
// the source ring, edge IDs and property records. GKÚ/NLC Ortofoto HRES,
// SRF1 and frames 1776946733.528752 and 1776946736.726764.
// Coordinates (u,v) in the frame of wall 3076_1. Observed pitches at
// 2771 ground are .01u-.838v+10.933, -.016u+.799v+1.827 and the half
// hip .728u-.002v+5.099. The front is u=.18, v=2.48..8.52.
// Hidden courtyard openings are unknown. Finish, cap gauges and the
// length of the eave projection are estimates.
function valid(b){
  return b.i===2771&&b.c==='house'&&!b.west&&!b.zbgis&&!b.ho?.length&&!b.airborneRoof&&
    b.p?.length===shell.ring.length&&shell.ring.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z);
}
export function prepareKupelna84(models){
  for(const b of models){
    if(!valid(b)||b.h!==shell.previous||b.rf?.m!=='mansard'||b.roof46||b.sectionEave||b.surveyWings)continue;
    b.kupelna84=true;
    b.h=shell.h;
    b.r='roofBrownTile';
    b.rf={m:'hip',e:b.p};
    b.surveyRidge=shell.crest;
    b.rise=shell.crest-shell.h;
    b.estimate={source:'scan',h:b.h};
  }
}
const paint=h=>new Color('#'+h).toArray();
const mint=paint('b9d1c6'),edge=paint('82a79d'),cedar=paint('723f2e'),dark=paint('392924'),
  stone=paint('72956b'),basecoat=paint('506a47'),zinc=paint('787873'),iron=paint('41403e'),
  tile=paint('684437'),gravel=paint('c8b7a3'),clay=paint('ae7864');
function frame(f,{l,r,b:s,t},split){
  const {box}=f;
  f.side(l,s,t,-.2,0,1,edge);f.side(r,s,t,-.2,0,-1,edge);
  f.slab(l,r,t,-.2,0,[0,-1,0],edge);
  box(l-.02,r+.02,s-.04,s+.01,-.21,.094,dark);
  box(l-.02,r+.02,s,t,-.23,-.202,cedar);
  f.face(l+.058,r-.058,s+.059,t-.06,-.2,undefined,'winGlassModern');
  const mid=(l+r)/2;
  if(split)box(mid-.034,mid+.034,s+.023,t-.02,-.20,-.111,cedar);
  for(const u of [l,r])box(u-.032,u+.032,s,t,-.037,.018,edge);
  box(l-.031,r+.031,t-.01,t+.045,-.03,.024,edge);
}
function facade(f,heights){
  const {box,L,base}=f;
  const low={l:2.17,r:3.85,b:1.52,t:2.64};
  const high={l:2.65,r:3.39,b:4.08,t:4.51};
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,L,base,-3,3.22,[low],mint);
  for(let j=1;j<heights.length;j++){
    const [l,h]=heights[j-1],[r,k]=heights[j];
    if(!upperStrip(f,[high],mint,l,r,base+3.22,base+h,base+k)){
      f.builder.addQuad('plasterClean',f.p(l,3.22,0),f.p(r,3.22,0),f.p(r,k,0),f.p(l,h,0),
        [0,0],[1,0],[1,1],[0,1],f.n,mint);
    }
  }
  frame(f,low,true);frame(f,high,false);
  f.face(0,L,-.26,.84,.005,basecoat);
  for(let j=0;j<3;j++)for(let m=0;m<14;m++){
    const u=L*m/14,h=.076+j*.254;
    f.face(u+.006,u+L/14-.006,h,h+.241,.012,stone);
  }
  box(2.89,3.15,.94,1.18,.0,.029,iron);
  for(let i=0;i<5;i++)box(2.90,3.14,.966+i*.044,.978+i*.044,.029,.052,dark);
  box(.52,.92,.62,1.24,.006,.11,gravel);
  box(.62,.85,1.037,1.118,.11,.123,zinc);
  box(.76,.783,1.24,2.035,.007,.046,zinc);
  for(const u of [.071,L-.071]){
    box(u-.055,u+.055,-.15,3.63,.012,.124,zinc);
    box(u-.06,u+.06,3.56,3.68,.005,.35,zinc);
    for(const h of [.46,1.8,3.31])box(u-.063,u+.063,h,h+.027,.005,.14,iron);
  }
  // Small house numeral on the left reveal, retained only on this facade.
  for(const h of [3.048,3.123,3.198])box(.273,.384,h,h+.023,.002,.034,dark);
  for(const u of [.266,.367])box(u,u+.024,3.054,3.214,.002,.034,dark);
}
export function renderKupelna84(b,builder,grid){
  if(!b.kupelna84||!valid(b)||b.rf?.m!=='hip')return false;
  const extension=shell.extension.map(q=>q.slice());
  grid.addPolygon(extension);
  const p=[extension[0],extension[1],...b.p,extension[3]];
  const base=b.yg+.14+b.h-shell.h;
  const vertices=shell.v.map(([x,z,h])=>[x,base+h,z]);
  const tris=(a,c,d)=>housePitch62(builder,b.r,undefined,a,c,d);
  for(const [a,c,d] of shell.t)tris(vertices[a],vertices[c],vertices[d]);
  const front=localFacade47({p},0,builder,base);
  front.base=base;
  for(let j=0;j<p.length;j++){
    const f=j?localFacade47({p},j,builder,base):front;
    const breaks=[];
    for(const [x,z,h] of shell.v){
      const U=(x-f.x)*f.a+(z-f.z)*f.c,V=(z-f.z)*f.a-(x-f.x)*f.c;
      if(U>-.00001&&U<f.L+.00001&&Math.abs(V)<.00001)breaks.push([Math.min(f.L,Math.max(0,U)),h]);
    }
    breaks.sort((a,c)=>a[0]-c[0]);
    if(j===0)facade(f,breaks);
    else for(let k=1;k<breaks.length;k++){
      const [l,h]=breaks[k-1],[r,g]=breaks[k];
      const quad=(key,y,t,s,q,v,col)=>builder.addQuad(key,
        f.p(l,y,v),f.p(r,t,v),f.p(r,s,v),f.p(l,q,v),
        [l/4,y/4],[r/4,t/4],[r/4,s/4],[l/4,q/4],f.n,col);
      quad('plasterClean',-3,-3,g,h,0,mint);
      quad('plasterClean',-.33,-.33,.84,.84,.006,stone);
      quad('anthraciteMetal',h-.11,g-.11,g,h,.018,dark);
    }
  }
  // Half-hip overhang and its barge boards start at the actual roof contour.
  const contour=[0,1,9,10,11].map(j=>vertices[j]);
  const rim=contour.map(([x,y,z],i)=>{
    const u=(x-front.x)*front.a+(z-front.z)*front.c;
    const g=(i===0||i===4) ? .082 : .31;
    return front.p(u,y-base-g,.4);
  });
  for(let i=1;i<rim.length;i++){
    const a=contour[i-1],c=contour[i],d=rim[i],e=rim[i-1];
    tris(a,c,d);tris(d,e,a);
    const lower=([x,y,z])=>[x,y-.125,z];
    builder.addQuad('anthraciteMetal',lower(e),lower(d),d,e,[0,0],[1,0],[1,1],[0,1],front.n,dark);
    builder.addQuad('roofSoffit',lower(a),lower(c),lower(d),lower(e),[0,0],[1,0],[1,1],[0,1],[0,-1,0],tile);
  }
  // Stack positions in street-wall coordinates, with positive d into the lot.
  const stack=(u,d,w,s,h,k,col)=>{
    const axis={x:front.x,z:front.z,dx:front.a,dz:front.c};
    roofBox(builder,axis,u,-d,base+h,base+k-.08,w,s,'plasterClean',col);
    roofBox(builder,axis,u,-d,base+k-.08,base+k,w+.09,s+.09,'anthraciteMetal',iron);
  };
  stack(4.44,2.49,.48,.51,4.52,7.17,gravel);
  stack(3.35,12.72,.42,.45,5.50,7.01,clay);
  return true;
}

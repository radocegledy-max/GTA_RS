import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Železničná 29, edge 6. The atlas ends halfway up the four lights.
// SRF1 carries the full elevation, including the basement and the arch.
// The adjoining gables and two party wall joints locate a 1.4 m shift
// along the street. Apply that local registration only to the details.
// The framing, entries below the visible sill and colours are estimates.
const colour=h=>new Color('#'+h).toArray();
const wall=colour('ce946f'),trim=colour('e6d6c6'),plinth=colour('8b7b76');
const wood=colour('603d32'),dark=colour('39272a'),reveal=colour('927563');
const glass=colour('565768'),vent=colour('2b2829'),iron=colour('544343');
const up=[0,1,0],down=[0,-1,0];

function recessed(f,{l,r,b,t,d}){
  f.side(l,b,t,-d,0,1,reveal);
  f.side(r,b,t,-d,0,-1,reveal);
  f.slab(l,r,b,-d,0,up,plinth);
  f.slab(l,r,t,-d,0,down,reveal);
}

function light(f,q){
  const {face,box}=f,{l,r,b,t,d}=q,x=(l+r)/2;
  recessed(f,q);
  face(l,r,b,t,-d,glass,'sashPane');
  const stile=(l,r,s,t)=>face(l,r,s,t,.036-d,wood);
  for(const u of [l,x-.034,r-.068])stile(u,u+.068,b,t);
  for(const y of [b,3.69,t-.077])stile(l,r,y,y+.077);
  // A continuous pale reveal, projected sill on corbels, and two
  // separate lintel edges visible above the darker timber transom.
  for(const u of [l-.095,r+.095]){
    box(u-.095,u+.095,b-.04,t+.11,-.01,.087,trim);
    box(u-.082,u+.082,b-.32,b-.12,0,.135,reveal);
  }
  box(l-.26,r+.26,b-.135,b,.005,.23,trim);
  box(l-.19,r+.19,t,t+.13,0,.093,trim);
  box(l-.26,r+.26,t+.13,t+.19,0,.14,reveal);
  box(l-.17,r+.17,5.02,5.10,0,.105,reveal);
  box(l-.27,r+.27,5.10,5.22,0,.19,trim);
}

function gate(f,q){
  const {p,n,builder,face,box}=f,{l,r,b,t,d}=q,x=(l+r)/2;
  const span=(r-l)/2,spring=3.63;
  recessed(f,q);
  face(l,r,b,t,-d,dark);
  for(const [a,c] of [[l,x],[x,r]]){
    face(a+.028,c-.028,b+.06,3.17,.017-d,wood);
    for(const [s,h]of [[b+.18,1.05],[1.17,3.00]]){
      if(s+.11>=h)continue;
      face(a+.10,c-.10,s,h,.028-d,dark);
      face(a+.14,c-.14,s+.047,h-.047,.036-d,wood);
    }
    for(const u of [a+.047,c-.047])face(u-.03,u+.03,3.17,spring,.029-d,wood);
  }
  face(l,r,3.15,3.26,.034-d,wood);
  face(x-.04,x+.04,b,4.23,.063-d,wood);
  for(const u of [l-.11,r+.11]){
    box(u-.11,u+.11,b,spring,0,.12,trim);
    box(u-.16,u+.16,spring-.13,spring,0,.22,trim);
  }
  const arc=(j,w,z)=>{
    const a=j*Math.PI/20;
    return p(x+(span+w)*Math.cos(a),spring+(t-spring+w)*Math.sin(a),z);
  };
  const quad=(a,b,c,d,normal,rgb)=>builder.addQuad('plasterClean',a,b,c,d,
    [0,0],[1,0],[1,1],[0,1],normal,rgb);
  const ceiling=j=>{const v=arc(j,0,0);v[1]+=t-spring-(t-spring)*Math.sin(j*Math.PI/20);return v;};
  for(let j=0;j<20;j++){
    // The upper corners of the rectangular cut are plaster. The
    // opening follows the segmental arch all the way back to the gate.
    const a=arc(j,0,0),b=arc(j+1,0,0);
    if(j!==10)builder.addTri('plasterClean',a,b,ceiling(j),[0,0],[1,0],[0,1],n,wall);
    if(j!==9)builder.addTri('plasterClean',b,ceiling(j+1),ceiling(j),[1,0],[1,1],[0,1],n,wall);
    quad(a,b,arc(j+1,0,-d),arc(j,0,-d),null,reveal);
    quad(a,b,arc(j+1,0,.12),arc(j,0,.12),null,trim);
    quad(arc(j,0,.12),arc(j+1,0,.12),arc(j+1,.22,.12),arc(j,.22,.12),n,trim);
    quad(arc(j,.22,.12),arc(j+1,.22,.12),arc(j+1,.22,0),arc(j,.22,0),null,reveal);
  }
  box(x-.13,x+.13,t-.08,t+.31,.014,.18,trim);
}

export function renderZeleznicna65(b,i,builder,street,dem,walls){
  if(b.i!==4936||i!==6||b.c!=='house'||!walls||!(b.sectionEave>0)||(b.f?.[i]&1)||b.ho?.length||
    b.roof46?.crest!==9.95||b.p?.length!==8||b.p[6][0]!==322.6||b.p[6][1]!==-231.6||
    b.p[7][0]!==337||b.p[7][1]!==-232)return false;
  const base=street+b.h-b.sectionEave;
  const f=localFacade47(b,i,builder,base);
  const {face,box,L}=f;
  const threshold=dem.surfaceAt(...f.at(2.36,0))-base-.025;
  if(threshold>=2.73)return false;
  const entry={l:1.28,r:3.44,b:threshold,t:4.29,d:.29};
  const lights=[[5.05,1.15,.37],[7.28,1.17,.43],[10.23,1.13,.37],[12.52,1.14,.33]]
    .map(([x,w,d])=>({l:x-w/2,r:x+w/2,b:2.38,t:4.39,d}));
  const vents=lights.map(({l,r})=>({l:(l+r)/2-.34,r:(l+r)/2+.34,b:.61,t:1.11,d:.22}));
  const cap=5.56;
  perforatedWall(builder,b.p[6],[f.a,f.c],f.n,L,base,Math.min(-3,threshold-.1),cap,[entry,...lights,...vents],wall);
  for(const [l,r]of [[0,entry.l],[entry.r,L]]){
    face(l,r,-3,.58,.008,plinth);
    face(l,r,1.12,1.34,.008,plinth);
    box(l,r,1.34,1.46,0,.087,trim);
    box(l,r,1.46,1.51,0,.115,trim);
  }
  let start=entry.r;
  face(0,entry.l,.58,1.12,.008,plinth);
  for(const q of vents){
    face(start,q.l,.58,1.12,.008,plinth);
    recessed(f,q);
    face(q.l,q.r,q.b,q.t,-q.d,vent);
    for(let j=1;j<=4;j++){
      const u=q.l+j*(q.r-q.l)/5;
      face(u-.012,u+.012,q.b,q.t,-.12,iron);
    }
    start=q.r;
  }
  face(start,L,.58,1.12,.008,plinth);
  for(const q of lights)light(f,q);
  gate(f,entry);
  for(const x of [.58,3.97,8.79,13.87]){
    box(x-.17,x+.17,1.52,5.12,0,.073,trim);
    box(x-.22,x+.22,5.12,5.34,0,.145,trim);
    box(x-.27,x+.27,5.34,5.45,0,.19,trim);
  }
  box(.01,L-.01,5.45,5.55,0,.13,trim);
  // The actual eave is at 6.47..6.67 m. Keep the low courtyard
  // section in place and close just this facade to the roof mesh.
  walls[i]={exposed:true,street:true,tint:wall,cutStrip(l,r,_,a,c){
    const band=(low0,low1,high0,high1,depth,rgb)=>builder.addQuad('plasterClean',
      f.p(l,low0,depth),f.p(r,low1,depth),f.p(r,high1,depth),f.p(l,high0,depth),
      [0,0],[1,0],[1,1],[0,1],f.n,rgb);
    const y=a-base,z=c-base;
    band(cap,cap,y,z,0,wall);
    band(y-.43,z-.43,y-.30,z-.30,.05,reveal);
    band(y-.30,z-.30,y-.09,z-.09,.085,trim);
    return true;
  }};
  return true;
}

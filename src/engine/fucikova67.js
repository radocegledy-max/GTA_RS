import {Color} from 'three';
import model from '../data/fucikova67.json' with {type:'json'};
import {localFacade47} from './retail47.js';
import {upperStrip} from './houseFronts58.js';

// Fučíkova 796/17. Colab photo-cache-v3, 421699b7d22c8eba/
// 43484e1c7e102af1b4740daa.npz, 2937_0, 0–3.8 m. The two attic
// lights, small lateral window, roof and vents are above or outside
// that crop. They come from the separate registered SRF1 section.
// The rear roof fall, moulding profile and colours are approximate.
const paint=x=>new Color('#'+x).toArray();
const ivory=paint('ede8e2'),wall=paint('e5cec8'),shadow=paint('928082'),
  plinth=paint('aaa09f'),white=paint('e8e9e9'),red=paint('9a3843'),
  grey=paint('b9b8ba'),iron=paint('4d464a');
const lower=[
  [{l:1.55,r:3.1,b:1.43,t:3.21},{l:5.94,r:7.46,b:1.43,t:3.21}],
  [{l:6.04,r:6.62,b:2.41,t:3.14}]
];
const attic=[{l:1.68,r:2.24,b:4.59,t:5.32},{l:2.55,r:3.1,b:4.59,t:5.32}];

function light(f,{l,r,b,t}){
  const pair=r-l>1,d=pair?-.19:b>4?-.09:-.158;
  f.side(l,b,t,d,0,1,shadow);f.side(r,b,t,d,0,-1,shadow);
  f.slab(l,r,b,d,0,[0,1,0],ivory);f.slab(l,r,t,d,0,[0,-1,0],shadow);
  f.face(l,r,b,t,d,white);
  const x=(l+r)/2;
  const cols=pair?[[l+.074,x-.054],[x+.054,r-.074]]:[[l+.055,r-.055]];
  const rows=pair?[[b+.073,2.52],[2.65,t-.069]]:[[b+.06,t-.06]];
  for(const [a,c] of cols)for(const [y,h] of rows)
    f.face(a,c,y,h,d+.013,undefined,'winGlassModern');
  if(pair){
    f.box(x-.049,x+.049,b,t,d+.002,d+.06,white);
    f.box(l,r,2.53,2.64,d+.002,d+.07,white);
  }
  f.box(l-.061,r+.061,b-.062,b,-.039,.094,ivory);
}

export function fucikova67(b,i,builder,base,walls){
  if(!lower[i] || b.i!==2937 || b.c!=='house'||b.zbgis||b.square||b.west||b.ho?.length||
    !walls || b.h!==model.h || b.sectionEave!==model.h||b.surveyRidge!==model.crest||
    b.p.length!==model.edges||b.sectionWindows?.[i]||
    b.p.some(([x,z],j)=>x!==model.v[j][0]||z!==model.v[j][1]))return false;
  const f=localFacade47(b,i,builder,base),{face,box,L}=f;
  f.base=base;
  const tint=i?paint('d5d0cf'):wall;
  walls[i]={tint,street:false,exposed:true};
  if(!i)walls[i].cutStrip=(...args)=>upperStrip(f,attic,tint,...args);
  face(0,L,-3,.68,0,plinth);
  box(.01,L-.01,.665,.733,0,.041,ivory);
  let u=0;
  for(const q of lower[i]){
    face(u,q.l,.68,b.h,0,tint);
    face(q.l,q.r,.68,q.b,0,tint);
    face(q.l,q.r,q.t,b.h,0,tint);
    light(f,q);
    u=q.r;
  }
  face(u,L,.68,b.h,0,tint);
  if(i)return true;
  for(const q of attic)light(f,q);
  for(const [l,r] of [[.46,4.14],[5.19,8.48]]){
    box(l,r,1.31,1.375,0,.029,ivory);
    box(l,r,3.21,3.29,0,.049,ivory);
    for(const x of [l,r-.069])box(x,x+.069,1.37,3.21,0,.039,ivory);
  }
  // Two downpipes. The centre pipe bends around the gable return.
  for(const x of [.109,4.616])box(x-.062,x+.062,-.14,x<1?4.54:3.56,.014,.146,red);
  box(4.56,5.27,3.54,3.661,.014,.146,red);
  box(5.15,5.27,3.66,4.46,.014,.146,red);
  box(4.97,L,4.25,4.357,.008,.153,red);
  box(7.92,8.36,.33,.978,.001,.083,grey);
  box(8.27,8.31,.57,.694,.083,.101,iron);
  face(6.26,7.23,.024,.169,.012,iron);
  for(const x of [6.46,6.69,6.92])box(x,x+.021,.018,.178,.012,.03,grey);
  // Cap levels are independent of the two measured ridges.
  box(2.346,2.48,6.21,7.32,-.63,-.49,iron);
  box(2.28,2.54,7.32,7.42,-.70,-.43,grey);
  box(4.28,5.39,6.54,8.46,-7.34,-6.29,grey);
  box(4.22,5.45,8.46,8.66,-7.41,-6.22,iron);
  box(4.985,5.114,8.66,9.76,-6.97,-6.83,iron);
  box(4.908,5.19,9.76,10.62,-7.126,-6.691,grey);
  return true;
}

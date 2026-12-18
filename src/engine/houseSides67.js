import {Color} from 'three';
import sides from '../data/house-sides67.json' with {type:'json'};
import {localFacade47} from './retail47.js';

const colours={
  2643:['c99a83','f1ddc6'],2651:['f1cd9b','81462c'],2659:['c79457','dfbf93'],
  2666:['ac7865','673b33'],2683:['cfb9b4','977f78'],2685:['d7ab5c','573622'],
  2687:['ead8bc','866252'],2696:['e1d1b3','e5ded2'],2723:['8e8477','d9d4c8'],
  2758:['edd4bd','e6dad1'],2760:['d5b484','f5ece1'],2785:['e5ab97','ebbd68'],
  2856:['c6a691','a48e81'],2866:['d8d0c3','eee8d7'],2869:['d7a991','8c5749'],
  3077:['cbb69f','88634c'],3134:['b89c86','bba995']
};
const colour=h=>new Color('#'+h).toArray();
const ink=colour('675951'),pale=colour('ede5db'),oak=colour('684638');
const byHouse=new Set(Object.keys(sides).map(k=>Number(k.split('_')[0])));

// Planes registered to the camera in each record. The original surveyed
// row is retained as a fallback for other geometries and editor states.
// Partial views only model openings visible in a photograph or section.
export function houseSide67(b,i,L,groundAt){
  if(!byHouse.has(b.i)||b.c!=='house'||b.zbgis||b.west||b.ho?.length||b.homeDoors?.[i])return null;
  const s=sides[b.i+'_'+i];
  if(!s||b.h!==s.h||!b.p?.[i]||(b.f?.[i]&1)||
    JSON.stringify(b.sectionWindows?.[i]??null)!==JSON.stringify(s.previous))return null;
  const pair=[...b.p[i],...b.p[(i+1)%b.p.length]];
  if(!pair.every((v,n)=>v===s.p[n]))return null;
  const windows=[];
  for(const [l,y,r,t] of s.openings){
    const sill=Math.max(y,groundAt((l+r)*.5)+.12);
    if(l<.14||r>L-.14||sill>t-.36||t>b.h-.16)return null;
    windows.push({kind:'window',l,r,b:sill,t,source:'survey'});
  }
  const [tone,trim]=colours[b.i];
  return {windows,tint:colour(tone),frame:colour(trim)};
}

function dish(f){
  // Nová. Camera 1776946103.221065 and the adjacent panorama show the
  // bracket against an unbroken wall below the dark gutter.
  const metal=colour('bcbabc');
  f.box(8.43,8.48,2.50,3.04,.01,.41,ink);
  const mid=f.p(8.45,3.05,.43);
  const rim=t=>f.p(8.45+.53*Math.cos(t),3.05+.47*Math.sin(t),
    .55+.17*Math.cos(t)-.12*Math.sin(t));
  for(let j=0;j<16;j++){
    const t=j*Math.PI/8,u=t+Math.PI/8;
    f.builder.addTri('plasterClean',mid,rim(t),rim(u),[.5,.5],
      [.5+.5*Math.cos(t),.5+.5*Math.sin(t)],[.5+.5*Math.cos(u),.5+.5*Math.sin(u)],
      f.n,metal,true);
  }
  f.box(8.43,8.48,2.78,2.83,.41,.83,ink);
  f.box(8.39,8.52,2.76,2.87,.78,.91,metal);
}
export function sideTrim67(b,i,builder,base,side){
  const f=localFacade47(b,i,builder,base),id=b.i;
  if(id===2687)return dish(f);
  for(const [j,q] of side.windows.entries()){
    const {l,r,b:y,t}=q,w=id===2785?.13:.055,frame=side.frame;
    f.box(l-w,l,y-w,t+w,.003,.077,frame);
    f.box(r,r+w,y-w,t+w,.003,.077,frame);
    f.box(l,r,t,t+w,.003,.079,frame);
    f.box(l-.067,r+.067,y-.052,y,.007,.13,frame);
    if(r-l>1.17){
      for(const ratio of id===2760&&j===2?[.33,.67]:[.5]){
        const u=l+(r-l)*ratio;
        f.box(u-.03,u+.03,y+.016,t-.016,-.105,.056,id===2785?pale:frame);
      }
    }
  }
  if(id===2760){
    // Down shutter on the left. The central glazing is framed by a
    // brick strip continuing down to the darker base course.
    const red=colour('905544'),blind=colour('9e999c');
    f.face(0,f.L,.28,.66,.028,ink);
    f.face(5.15,7.10,.66,1.51,.021,red);
    f.face(5.15,7.10,2.68,3.59,.021,red);
    f.face(5.15,5.48,1.51,2.68,.021,red);
    f.face(6.83,7.10,1.51,2.68,.021,red);
    f.face(2.03,3.34,1.56,2.63,.085,blind);
    for(let n=0;n<12;n++)f.face(2.03,3.34,1.59+n*.085,1.60+n*.085,.091,ink);
  }
  if(id===2785){
    for(let n=0;n<6;n++)f.box(9.42,10.01,1.82+n*.94,2.25+n*.94,.008,.036,side.frame);
  }
  if(id===2723){
    f.face(.04,f.L-.04,.47,.86,.025,ink);
    f.box(12.54,12.63,.35,6.69,.008,.13,ink);
    f.box(4.79,5.06,4.27,4.54,.013,.126,oak);
  }
}

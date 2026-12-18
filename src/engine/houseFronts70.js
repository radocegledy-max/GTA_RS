import {Color} from 'three';
import {localFacade47} from './retail47.js';

const color=h=>new Color('#'+h).toArray();
const white=color('e3dbcf'),wood=color('6d4837'),tin=color('4e4644');
const front={
  // 1776946706.645486. A tall divided sash in the flaking plaster.
  2764:[11,4.54,[112,574.1,117.1,577],color('c38c7c'),[[2.71,1.69,3.63,3.27]]],
  // 1776946025.469465. The tree hides the two heads. The sill returns
  // and recessed bands in SRF1 constrain lower widths and positions.
  2879:[0,3.93,[276.4,822.3,271.2,816.2],color('806d61'),[[1.88,2.14,3.45,3.31],[4.92,2.14,6.49,3.31]]]
};

export function ground70(b,i,L,groundAt){
  const v=front[b.i];
  if(!v||b.c!=='house'||b.zbgis||b.west||b.ho?.length||b.homeDoors?.[i]||b.sectionEave||
    b.h!==v[1]||i!==v[0]||!b.p?.[i]||(b.f?.[i]&1)||!b.roofMesh44)return null;
  if(b.i===2879&&b.sectionWindows?.[i])return null;
  if(b.i===2764&&JSON.stringify(b.sectionWindows?.[i]?.[1])!==JSON.stringify(v[4]))return null;
  const pair=[...b.p[i],...b.p[(i+1)%b.p.length]];
  if(!pair.every((p,j)=>p===v[2][j]))return null;
  const windows=[];
  for(const [l,y,r,t] of v[4]){
    const sill=Math.max(y,groundAt((l+r)*.5)+.12);
    if(l<.14||r>L-.14||sill>t-.36||t>b.h-.16)return null;
    windows.push({kind:'window',l,r,b:sill,t,source:'survey'});
  }
  return {pitch70:true,windows,tint:v[3]};
}
function casing(f,l,r,y,t,col,d=.09){
  f.box(l-.075,l,y-.04,t,d-.09,d,col);
  f.box(r,r+.075,y-.04,t,d-.09,d,col);
  f.box(l-.075,r+.075,t,t+.075,d-.09,d,col);
  f.box(l-.086,r+.086,y-.065,y,d-.09,d+.07,col);
}
function masonry(f){
  // Visible left patch traced by horizontal courses. The slope follows
  // the exposed original wall above the darker fence.
  const mortar=color('d2ab92'),clay=color('c7977e');
  const limits=[[1.24,.14,2.33],[1.83,.14,2.54],[2.12,.26,2.34],[2.48,.10,2.27],
    [2.67,.42,2.09],[2.95,.49,2.16],[3.18,.87,2.03],[3.29,.87,2.28],[3.41,1.20,2.04]];
  const strip=profile=>{
    for(let j=1;j<profile.length;j++){
      const [y,l,r]=profile[j-1],[t,u,v]=profile[j];
      const count=Math.ceil((t-y)/.095);
      for(let k=0;k<count;k++){
        const w=(k+.5)/count;
        const x=l+(u-l)*w,X=r+(v-r)*w,low=y+(t-y)*k/count;
        const high=y+(t-y)*(k+1)/count;
        f.face(x,X,low,high,.019,mortar);
        f.face(x,X,low+.012,high-.009,.023,clay);
      }
    }
  };
  strip(limits);
  strip([[1.59,3.8,4.19],[1.84,3.75,4.51],[2.12,3.78,4.39],[2.28,4.09,4.77],
    [2.41,3.88,4.43],[2.68,3.91,4.35],[2.91,4.24,4.44],[3.18,4.08,4.79],
    [3.51,4.18,5.04],[3.65,4.26,4.78]]);
}
export function frontage70(b,i,builder,base,profile){
  const f=localFacade47(b,i,builder,base),old=b.i===2764;
  for(const {l,r,b:y,t} of profile.windows){
    const c=(l+r)/2;
    casing(f,l,r,y,t,old?wood:white);
    f.box(c-.031,c+.031,y,old?2.68:t,-.11,.082,old?wood:white);
    if(old)f.box(l,r,2.66,2.74,-.11,.086,wood);
  }
  if(old){
    masonry(f);
    f.box(2.99,3.02,4.84,6.82,.012,.082,tin);
    f.box(2.67,3.66,3.40,3.49,.04,.162,wood);
    return;
  }
  casing(f,2.80,5.23,5.15,6.47,white,.12);
  f.face(2.80,5.23,5.15,6.47,.062,undefined,'winGlassModern');
  f.box(3.98,4.06,5.15,6.47,.056,.132,white);
}
export function gablePaint70(b,original){
  const v=front[b.i];
  return v&&b.c==='house'&&b.h===v[1]&&b.roofMesh44&&!b.sectionEave?v[3]:original;
}

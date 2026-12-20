import {Color} from 'three';
import sections from '../data/krajna129.json' with {type:'json'};
import {localFacade47} from './retail47.js';
import {surveyedWall122,pitchedRoof122} from './tomasova122.js';

const rec=sections[0],copy=p=>p.map(q=>q.slice());
const same=(a,b)=>a?.length===b.length&&a.every(([x,z],i)=>Math.hypot(x-b[i][0],z-b[i][1])<.00001);
const rgb=h=>new Color('#'+h).toArray();
const rose=rgb('c7557e'),plinth=rgb('86777d'),steel=rgb('5f5e68'),plaster=rgb('c5bfc2');
const light=rgb('e9e4dc'),blue=rgb('acb7c8'),shade=rgb('643a50');

// Krajná 1309/12. The mapped house on C 757/2 continues into a
// long, low courtyard return. BU 2424836 across C 757/1 and 757/2
// covers the higher street wing. Keep both records as well as the
// measured union so the upper floor cannot seal the opening below it.
export function addKrajna129(models,raw){
  const b=models.find(q=>q.i===rec.i);
  if(!b||b.c!=='house'||b.zbgis||b.square||b.west||b.ho?.length||b.h!==3.8||
     b.roof46||!same(b.p,rec.old)||!same(raw?.[b.i]?.p,rec.raw)||
     models.some(q=>q.i!==b.i&&q.zbgis===rec.ref))return;
  const p=copy(rec.p),s=rec.section;
  Object.assign(b,{p,f:p.map(()=>0),buFootprint:copy(rec.official),krajna129:rec,
    rf:{m:'hip',e:p},h:s.h,sectionEave:s.h,roof46:s,zbgis:rec.ref,
    surveyRidge:s.crest,rise:s.crest-s.h,estimate:{h:s.h,source:'scan'},
    x:'#c7557e',r:'roofSlate'});
  raw[b.i]={...raw[b.i],p,zbgis:rec.ref,h:rec.height};
}
export function ground129(b){
  if(b.i===rec.i&&b.krajna129&&b.zbgis===rec.ref&&b.h===rec.section.h&&same(b.p,rec.p))return rec.ground;
}


// Keep the four openings surveyed on the original lower walls.
// SRF1 also resolves the window under the little gable, the loft
// light, two recessed balconies, the soffit and the pier clusters.
const openings={
  1:[[1.69,1.32,3.52,2.96,.29],[5.62,1.32,7.45,2.96,.27],
     [1.73,4.44,3.53,5.97,.16],[2.16,6.52,3.26,7.43,.19],
     [5.36,3.71,8.94,5.96,1.15]],
  2:[[5.32,2.30,5.92,2.92,.17],[6.79,2.32,7.99,2.96,.19]]
};
function rail(f,l,r,n){
  f.box(l-.03,r+.03,3.58,3.72,-.06,.08,light);
  for(const [a,b] of [[3.74,3.84],[4.32,4.46],[4.84,4.91]])f.box(l,r,a,b,-.067,.035,blue);
  for(let j=0;j<=n;j++){
    const u=l+j*(r-l)/n;
    f.box(u-.023,u+.023,3.71,4.91,-.037,.048,light);
  }
  for(let j=0;j<n;j++){
    const a=l+j*(r-l)/n,b=a+(r-l)/n;
    f.box(a+.027,b-.027,3.83,4.325,-.036,-.006,steel);
    f.box(a+.031,b-.031,4.46,4.86,-.035,-.011,blue);
  }
}
function upperFloor(builder,baseY,grid){
  const g={p:rec.upper};
  // Only the surveyed piers block the space below the projecting bay.
  for(const p of rec.posts){
    grid.addPolygon(p);
    const f=localFacade47({p},0,builder,baseY),w=Math.hypot(p[1][0]-p[2][0],p[1][1]-p[2][1]);
    f.box(0,f.L,-2,3.44,-w,0,rose);
    f.box(-.006,f.L+.006,-2,.69,-w-.006,.006,plinth);
  }
  grid.addCeiling?.(g.p,baseY+3.43);
  const panel=(y,n,tint)=>builder.addQuad('plasterClean',...g.p.map(([x,z])=>[x,baseY+y,z]),
    [0,0],[1,0],[1,1],[0,1],[0,n,0],tint);
  panel(3.43,-1,plaster);
  panel(3.70,1,light);
  for(let e=0;e<4;e++){
    const f=localFacade47(g,e,builder,baseY);
    f.face(0,f.L,3.43,3.70,0,rose);
    if(e===3)continue;
    const top=rec.extension[e],bottom=e===2?6.00:3.70;
    for(let k=1;k<top.length;k++){
      const [a,y]=top[k-1],[c,h]=top[k];
      builder.addQuad('plasterClean',f.p(a,bottom,0),f.p(c,bottom,0),f.p(c,h,0),f.p(a,y,0),
        [0,0],[1,0],[1,1],[0,1],f.n,rose);
    }
    if(e===2){
      const l=.34,r=f.L-.06;
      f.face(0,l,3.7,6,0,rose);
      f.face(r,f.L,3.7,6,0,rose);
      f.side(l,3.7,6,-1.49,0,1,rose);
      f.side(r,3.7,6,-1.49,0,-1,rose);
      f.slab(l,r,6,-1.49,0,[0,-1,0],plaster);
      f.face(l,r,3.70,6,-1.49,shade);
      rail(f,l,r,8);
    }
  }
}

export function renderKrajna129(b,builder,baseY,key,roofTint,grid){
  if(!ground129(b))return false;
  for(let e=0;e<rec.body.length;e++){
    const f=localFacade47({p:rec.body},e,builder,baseY);
    surveyedWall122(f,rec.profiles[e],openings[e]??[],e<=2?rose:plaster);
    f.face(0,f.L,-3,1.04,.008,plinth);
    if(e===2)f.face(9.12,f.L,1.04,3.59,.01,plaster);
    if(e===1)rail(f,5.36,8.94,5);
  }
  upperFloor(builder,baseY,grid);
  return pitchedRoof122(b,builder,baseY,key,roofTint,rec);
}

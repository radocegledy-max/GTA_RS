import {Color} from 'three';
import sections from '../data/pivovarska136.json' with {type:'json'};
import {localFacade47} from './retail47.js';
import {surveyedWall122,pitchedRoof122} from './tomasova122.js';

const rec=sections[0],copy=p=>p.map(q=>q.slice());
const same=(a,b)=>a?.length===b.length&&a.every(([x,z],i)=>Math.hypot(x-b[i][0],z-b[i][1])<.00001);
const rgb=h=>new Color('#'+h).toArray();


const light=rgb('bac2d0'),band=rgb('727e92'),rim=rgb('dddfe0'),base=rgb('67636a');
const posts=rgb('605246'),beams=rgb('51443a'),slate=rgb('56565f');

// Pivovarská 173/14, BU 1063642. The old model stopped partway
// across the slate hip and extended into the garden. The slope
// meeting the continuous eave was used where two survey passes
// disagree. The rear pitches are inferred, with no mapped addition
// beyond the boundary of the separate shed BU 1044656.
export function addPivovarska136(models,raw){
  const b=models.find(q=>q.i===rec.i);
  if(!b||b.c!=='house'||b.zbgis||b.square||b.west||b.ho?.length||b.h!==3.8||
     b.roof46||!same(b.p,rec.old)||!same(raw?.[b.i]?.p,rec.raw)||
     models.some(q=>q.i!==b.i&&q.zbgis===rec.ref))return;
  const p=copy(rec.p),s=rec.section;
  Object.assign(b,{p,f:p.map(()=>0),buFootprint:copy(rec.official),pivovarska136:rec,
    rf:{m:'hip',e:p},h:s.h,sectionEave:s.h,roof46:s,zbgis:rec.ref,
    surveyRidge:s.crest,rise:s.crest-s.h,estimate:{h:s.h,source:'scan'},
    x:'#bac2d0',r:'roofSlate'});
  raw[b.i]={...raw[b.i],p,zbgis:rec.ref,h:rec.height};
}
export function ground136(b){
  if(b.i===rec.i&&b.pivovarska136&&b.zbgis===rec.ref&&b.h===rec.section.h&&same(b.p,rec.p))return rec.ground;
}




// The crop 4066_3 shows a pale rim and sill on the darker centre
// panel. SRF1 places the two flanking lights outside that crop's
// clear section. The lateral door is set back under the lean-to.
const cells=[
  [1.40,2.18,2.31,3.69,.15],[6.36,2.18,7.29,3.69,.22],[10.40,2.18,11.31,3.69,.17]
];
function opening(f,[l,b,r,t,d]){
  f.side(l,b,t,-d,0,1,rim);
  f.side(r,b,t,-d,0,-1,rim);
  f.slab(l,r,b,-d,0,[0,1,0],rim);
  f.slab(l,r,t,-d,0,[0,-1,0],rim);
  f.face(l,r,b,t,-d-.009,rim);
  f.face(l+.058,r-.058,b+.058,t-.058,-d,undefined,'winGlassModern');
  f.box(l-.044,r+.044,b-.063,b,-d+.012,.093,rim);
}
function facade(f){
  const [l,b,r,t]=cells[1],a=5.39,c=9.49;
  f.face(a,l,.65,4.10,.009,band);
  f.face(l,r,.65,b,.009,band);
  f.face(l,r,t,4.10,.009,band);
  f.face(r,c,.65,4.10,.009,band);
}
function canopy(builder,baseY,grid){
  const verts=rec.awning.map(([x,h,z])=>[x,baseY+h,z]);
  const lo=verts.map(([x,y,z])=>[x,y-.135,z]);
  const p=rec.awning.map(([x,,z])=>[x,z]);
  const uv=[[0,0],[0,2],[1.5,2],[1.5,0]];
  const n=localFacade47({p},2,builder,baseY).n;
  const normal=[n[0]*.202,.979,n[2]*.202];
  builder.addQuad('plasterClean',...verts,...uv,normal,slate);
  builder.addQuad('plasterClean',...lo.slice().reverse(),...uv,normal.map(x=>-x),beams);
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    const f=localFacade47({p},i,builder,baseY);
    builder.addQuad('plasterClean',lo[i],lo[j],verts[j],verts[i],[0,0],[1,0],[1,1],[0,1],f.n,posts);
  }
  for(const post of rec.posts){
    const f=localFacade47({p:post},0,builder,baseY);
    f.box(0,f.L,-2,2.36,-.18,0,posts);
    grid.addPolygon(post);
  }
  // Approximate the varying headroom with short strips rather than
  // treating the entire covered drive as part of the ground contour.
  const at=(i,j,t)=>lo[i].map((x,k)=>x+(lo[j][k]-x)*t);
  for(let i=0;i<8;i++){
    const a=i/8,c=(i+1)/8;
    const strip=[at(0,3,a),at(1,2,a),at(1,2,c),at(0,3,c)];
    grid.addCeiling?.(strip.map(([x,,z])=>[x,z]),Math.min(...strip.map(v=>v[1])));
  }
}
function details(f){
  f.box(11.25,11.58,2.15,2.35,-1.55,4.13,beams);
  f.box(-2.10,-1.63,5.46,9.43,-2.62,-2.26,light);
  f.box(-2.15,-1.58,9.43,9.54,-2.67,-2.21,slate);
  f.box(-1.99,-1.84,9.54,9.69,-2.53,-2.38,beams);
  f.box(-1.49,-1.23,6.14,9.29,-1.33,-1.03,base);
  f.box(-1.54,-1.18,9.29,9.37,-1.38,-.98,slate);
}
export function renderPivovarska136(b,builder,baseY,key,roofTint,grid){
  if(!ground136(b))return false;
  for(let e=0;e<rec.body.length;e++){
    const f=localFacade47({p:rec.body},e,builder,baseY);
    const cuts=e===1?cells:e===2?[[.61,.62,2.28,3.18,.14]]:[];
    surveyedWall122(f,rec.profiles[e],cuts,light,e===2?undefined:opening);
    f.face(0,f.L,-3,e===2?.62:.65,.009,base);
    if(e===1)facade(f);
  }
  canopy(builder,baseY,grid);
  details(localFacade47({p:rec.frame},0,builder,baseY));
  return pitchedRoof122(b,builder,baseY,key,roofTint,rec);
}

import {Color} from 'three';
import {localFacade47} from './retail47.js';

// Opposite Jánošíkova 1531. In atlas_27, the left and right jambs
// run across six legal footprints. Keep them separate for selection,
// collision and the roof. The five doors are anchored by their centres.
// [id, access edge, first corner, last corner]
const chain=[
  [2208,0,[-570.7,-8.6],[-568.6,-10.4]],
  [2215,1,[-568.6,-10.4],[-566.6,-12.0]],
  [2210,2,[-566.6,-12.0],[-564.3,-14.0]],
  [2205,2,[-564.3,-14.0],[-562.1,-15.8]],
  [2213,2,[-562.1,-15.8],[-560.0,-17.6]],
  [2211,2,[-560.0,-17.6],[-557.9,-19.4]]
];
const axis={p:[chain[0][2],chain.at(-1)[3]]};
const same=(p,q)=>p?.[0]===q[0]&&p[1]===q[1];
function aligned(b,row){
  if(!row||!b||b.i!==row[0]||b.c!=='garage'||b.west||b.zbgis||b.square||
     !b.garageSlope||b.garageEntries||b.surveyGates||b.p?.length!==4)return false;
  const [,i,a,z]=row;
  return b.garageEntry===i && !(b.f?.[i]&1) && same(b.p[i],a) && same(b.p[(i+1)%4],z);
}

export function prepareJanosikova94(models){
  const found=chain.map(([id])=>models.find(b=>b.i===id));
  for(const b of found)if(b)delete b.janosikova94;
  if(found.every((b,j)=>aligned(b,chain[j])))
    found.forEach((b,j)=>{b.janosikova94=j+1;});
}

// Horizontal coordinates are metres from the end of 2208_0.
// [left, right, head above terrain, SRF1 colour on lower leaf,
//  observed glass bounds above terrain, observed vertical seams].
// The tree in 2205_2 covers one jamb and the left part of the fourth
// window. Model only the visible section of that window.
const gates=[
  [.55,3.26,1.93,0xcdc7d1,[.71,3.15,1.48,1.78],[1.80]],
  [3.91,6.27,1.87,0x9196a4,[4.02,6.14,1.27,1.72],[4.92]],
  [6.96,9.37,1.92,0x9b98a4,[7.09,9.19,1.46,1.79],[]],
  null,
  [10.16,12.61,1.89,0x913e41,[12.02,12.48,1.24,1.72],[]],
  [13.65,15.99,1.90,0xf38168,[13.75,15.91,1.12,1.69],[14.78]]
];

export function renderJanosikova94(b,i,builder,dem,steel,tints){
  const j=b.janosikova94-1,row=chain[j];
  if(!aligned(b,row)||i!==row[1])return false;
  const bay=gates[j];
  // 2205_2 has the right end of the third bay, a pier and the left
  // end of the fourth bay. A sixth gate here would cover both.
  if(!bay)return true;
  const [l,r,h,rgb,[a,z,s,t],seams]=bay;
  const {at,n}=localFacade47(axis,0,builder,0);
  const [px,pz]=at((l+r)/2,.060);
  const base=dem.surfaceAt(px,pz);
  const {box,face}=localFacade47(axis,0,builder,base);
  const col=new Color(rgb),trim=col.toArray().map(c=>c*.56);
  tints.push(col);
  steel.pushBox(px,base+h/2,pz,r-l,h,.07,Math.atan2(n[0],n[2]));
  for(const u of [l,r])box(u-.032,u+.032,0,h+.053,.005,.111,trim);
  box(l,r,h,h+.053,.005,.111,trim);
  box(a-.03,z+.03,s-.03,t+.03,.094,.108,trim);
  face(a,z,s,t,.11,undefined,'winGlassModern');
  for(const u of seams)box(u-.022,u+.022,0,h,.094,.129,trim);
  if(b.i===2211){
    for(const u of [14.10,14.43,15.08,15.41,15.73])
      box(u-.014,u+.014,s,t,.108,.13,trim);
    for(const u of [14.10,14.76,15.10,15.42,15.74])
      box(u-.021,u+.021,h+.056,2.38,.023,.08,new Color(0x605659).toArray());
    box(13.71,15.99,2.34,2.39,.025,.089,new Color(0x605659).toArray());
  }
  if(b.i===2210){
    // Cabinet on the pier, 2210_2. No legible text.
    box(6.45,6.76,1.39,1.82,.018,.093,new Color(0xa08273).toArray());
  }
  return true;
}

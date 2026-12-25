import * as THREE from 'three';
import paints from '../data/photo-paint53.json' with {type:'json'};

// A family house that shows a survey photograph on one wall keeps the
// plaster of that photograph on its gables and on the walls without a
// picture. The colours are the median render of each shown picture
// (public/textures/photo-walls), one entry per house, nothing is shared
// between houses.
const PLASTER=[.882,.855,.795];
const tints=new Map(Object.entries(paints).map(([id,hex])=>{
  const c=new THREE.Color(hex);
  return [+id,[c.r,c.g,c.b].map((v,i)=>Math.min(1.6,v/PLASTER[i]))];
}));
const house=idx=>idx>=1e6?Math.floor((idx-1e6)/100):idx;

export function photoPaint53(idx,b,wallRgb){
  const t=b.c==='house'&&tints.get(house(idx));
  if(t)wallRgb.splice(0,3,...t);
  return wallRgb;
}

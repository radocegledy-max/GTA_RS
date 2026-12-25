// v63: walls on which the game drew a window or glazing where the detailed
// cut-out of that wall shows a door or a garage gate. door-swaps63.json
// holds one entry per wall, measured on its picture; nothing is a rule for
// a class of houses. The walls are those drawn by streetHouses.js, in its
// own units: [sill, head, width, ...centres], sill 0 a door, null a gate.
import {Color} from 'three';
import data from '../data/door-swaps63.json' with {type:'json'};

const rgb=hex=>new Color(hex).toArray();
const walls=new Map(Object.entries(data.walls).map(([key,q])=>[key,{...q,leaf:(q.leaf??[]).map(o=>({u:o.u,rgb:rgb(o.hex)}))}]));
const grey=rgb('#45494a'),shade=rgb('#303030');

// An entry holds only while the edge still runs between its two corners.
const fits=(b,i,q)=>{
  const p=b.p[i],e=b.p[(i+1)%b.p.length];
  return Math.hypot(p[0]-q.a[0],p[1]-q.a[1])<.35&&Math.hypot(e[0]-q.b[0],e[1]-q.b[1])<.35;
};
const entry=(b,i)=>{
  const q=walls.get(b.i+'_'+i);
  return q&&fits(b,i,q)?q:null;
};

// The rows of one wall with the measured openings put in.
export function rows63(b,i,rows){
  const q=entry(b,i);
  if(!q||!(q.rows||q.drop))return rows;
  const kept=(rows??[]).map(([sill,head,w,...xs])=>[sill,head,w,
    ...xs.filter(x=>!(q.drop??[]).some(([s,u])=>s===sill&&Math.abs(u-x)<.05))]).filter(r=>r.length>3);
  return [...kept,...(q.rows??[])];
}

export const leaf63=(b,i,u)=>entry(b,i)?.leaf.find(o=>Math.abs(o.u-u)<.3)?.rgb;

// A plain leaf in a steel frame instead of glass. `face(rgb,l,r,y,t,d)`.
export function plainDoor63(face,leaf,l,r,y,t,d){
  const bar=.05,mid=(l+r)/2;
  face(leaf,l,r,y,t,d);
  for(const u of [l,r-bar])face(grey,u,u+bar,y,t,d+.02);
  face(grey,l,r,t-bar,t,d+.02);
  if(r-l>1.3)face(shade,mid-.012,mid+.012,y,t-bar,d+.014);
  const h=r-l>1.3?mid+.06:r-bar-.16;
  face(shade,h,h+.035,y+.95,y+1.12,d+.03);
}

export const glass63=(b,i)=>entry(b,i)?.glass??'sashPane';
export const canopies63=(b,i)=>entry(b,i)?.canopy??[];

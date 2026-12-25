// v63: cladding read from the cut-outs of that very wall and from the 2026
// ground scan (facades63.json). One entry is one building; the walls it
// does not list keep what they had.
import {Color} from 'three';
import data from '../data/facades63.json' with {type:'json'};

const PLASTER=[.882,.855,.795];
const tint=hex=>{
  const c=new Color(hex);
  return [c.r,c.g,c.b].map((v,i)=>Math.min(1.6,v/PLASTER[i]));
};
const boards=new Map(Object.entries(data.boards).map(([id,q])=>[+id,{...q,tint:tint(q.hex),on:new Set(q.edges)}]));

// An entry holds only while the plan still starts at the corner it was read on.
const entry=(b,i)=>{
  const q=boards.get(b.i);
  return q&&q.on.has(i)&&Math.hypot(b.p[0][0]-q.p0[0],b.p[0][1]-q.p0[1])<.35?q:null;
};

export const facadePaint63=(b,i)=>entry(b,i)?.tint;
export const facadeMaterial63=(b,i)=>entry(b,i)?'boards63':undefined;
export const facadeBands63=(b,i)=>entry(b,i)?.bands??[];

// Horizontal boards, 30 cm each: fourteen in the 4.2 m repeat of the wall
// texture coordinates. Neutral map, tinted through vertex colours.
export function facadeMaterials63(THREE,anisotropy){
  const cv=document.createElement('canvas');
  cv.width=8;cv.height=448;
  const ctx=cv.getContext('2d');
  for(let y=0;y<448;y+=32){
    const g=ctx.createLinearGradient(0,y,0,y+32);
    for(const [a,c] of [[0,'#8a8a8a'],[.1,'#d9d9d9'],[.2,'#f4f4f4'],[.85,'#e6e6e6'],[.93,'#bdbdbd'],[1,'#6f6f6f']])g.addColorStop(a,c);
    ctx.fillStyle=g;
    ctx.fillRect(0,y,8,32);
  }
  const map=new THREE.CanvasTexture(cv);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.colorSpace=THREE.SRGBColorSpace;
  map.anisotropy=anisotropy;
  return {boards63:new THREE.MeshStandardMaterial({map,vertexColors:true,side:THREE.DoubleSide,roughness:.85})};
}

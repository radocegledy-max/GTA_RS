// v53 facade corrections. Every entry of facades53.json names the
// picture of that wall it was read from; nothing here is a rule for a
// class of buildings.
//   paint    one cladding on every wall of a building
//   brick    brick structure with plaster fields on one wall
//   noInfill walls pictured blind, where inferred windows are left out
import {Color} from 'three';
import data from '../data/facades53.json' with {type:'json'};

const PLASTER=[.882,.855,.795];
const tint=hex=>{
  const c=new Color(hex);
  return [c.r,c.g,c.b].map((v,i)=>Math.min(1.6,v/PLASTER[i]));
};
const own=b=>b.partOf??b.i;
const edge=(b,i)=>b.edgeOf?.[i]??i;

const paints=new Map(Object.entries(data.paint).map(([id,q])=>[+id,{tint:tint(q.hex),material:q.material}]));
const bricks=new Map(Object.entries(data.brick).map(([key,q])=>[key,{...q,rgb:tint(q.hex),field:tint(q.panel)}]));
const tops=new Map(Object.entries(data.topBrick).map(([key,q])=>[key,{...q,rgb:tint(q.hex)}]));
const blind=new Map(Object.entries(data.noInfill).map(([id,q])=>[+id,q.at]));

export const facadePaint53=(b,i)=>paints.get(own(b))?.tint;
export const facadeMaterial53=(b,i)=>paints.get(own(b))?.material;
export const sheetRgb53=id=>paints.get(id)?.tint;
export const noInfill53=(id,x,z)=>!!blind.get(id)?.some(([a,c])=>Math.abs(a-x)<.06&&Math.abs(c-z)<.06);

// Brick between the stone window frames of the top storey of a period
// front. `classic` is the elevation plan of schoolFronts.js.
export function topBrick53(key,classic,len){
  const q=tops.get(key),row=classic?.floors?.at(-1);
  if(!q||!row)return null;
  const spans=row.openings.map(o=>[o.x-o.w/2-q.frame,o.x+o.w/2+q.frame]).sort((a,c)=>a[0]-c[0]);
  const rects=[];
  let l=q.end;
  for(const [a,c] of [...spans,[len-q.end,len]]){
    if(a-l>=.5)rects.push([l,a,row.bottom,row.top]);
    l=Math.max(l,c);
  }
  return {rgb:q.rgb,rects};
}

const cut=(rects,q)=>rects.flatMap(rect=>{
  const [l,r,b,t]=rect;
  const x=Math.max(l,q.l),z=Math.min(r,q.r),y=Math.max(b,q.b),h=Math.min(t,q.t);
  if(z<=x||h<=y)return [rect];
  return [[l,x,b,t],[z,r,b,t],[x,z,b,y],[x,z,h,t]].filter(([a,c,d,e])=>c-a>.02&&e-d>.02);
});

// Rectangles of one wall in its own metres: brick wherever the wall is
// solid, plaster between the windows of a row and in the course under
// the upper sills. `shift` is the start of this piece on the surveyed edge.
export function brickFields53(plan,shift,seg,bottom,top,bays){
  const l=Math.max(0,plan.from-shift),r=seg;
  if(r-l<.3)return {brick:[],plaster:[]};
  const holes=bays.map(q=>({l:q.l-.02,r:q.r+.02,b:q.b-.02,t:q.t+.02}));
  const piers=plan.piers.map(([a,c])=>({l:a-shift,r:c-shift,b:-9,t:99}));
  let brick=[[l,r,bottom,top]];
  for(const q of holes)brick=cut(brick,q);
  const rows=[];
  for(const q of bays){
    if(q.kind&&q.kind!=='window'||q.b<.5||q.r<l)continue;
    const row=rows.find(s=>Math.abs(s.b-q.b)<.3&&Math.abs(s.t-q.t)<.3);
    if(row){row.b=Math.min(row.b,q.b);row.t=Math.max(row.t,q.t);}
    else rows.push({b:q.b,t:q.t});
  }
  let plaster=rows.filter(s=>s.t<top-.2).map(s=>[l,r,s.b,s.t]);
  if(plan.band[1]<top-.2)plaster.push([l,r,...plan.band]);
  for(const q of [...holes,...piers])plaster=cut(plaster,q);
  return {brick,plaster};
}

export function facadeBands53(builder,b,i,origin,t,n,seg,base,bottom,bays){
  const plan=bricks.get(own(b)+'_'+edge(b,i));
  if(!plan||!bays)return false;
  const shift=(origin[0]-plan.origin[0])*t[0]+(origin[1]-plan.origin[1])*t[1];
  const {brick,plaster}=brickFields53(plan,shift,seg,bottom,b.h,bays);
  const at=(u,y,d)=>[origin[0]+t[0]*u+n[0]*d,base+y,origin[1]+t[1]*u+n[2]*d];
  const face=(material,[l,r,s,e],d,rgb,w,h=w)=>builder.addQuad(material,at(l,s,d),at(r,s,d),at(r,e,d),at(l,e,d),
    [(l+shift)/w,s/h],[(r+shift)/w,s/h],[(r+shift)/w,e/h],[(l+shift)/w,e/h],n,rgb);
  for(const rect of brick)face('brick53',rect,.012,plan.rgb,2,1.2);
  for(const rect of plaster)face('plasterClean',rect,.022,plan.field,4.2);
  return true;
}

// Neutral maps, tinted per wall through vertex colours.
export function facadeMaterials53(THREE,anisotropy){
  const canvas=(w,h,draw)=>{
    const cv=document.createElement('canvas');
    cv.width=w;cv.height=h;
    draw(cv.getContext('2d'));
    const map=new THREE.CanvasTexture(cv);
    map.wrapS=map.wrapT=THREE.RepeatWrapping;
    map.colorSpace=THREE.SRGBColorSpace;
    map.anisotropy=anisotropy;
    return map;
  };
  // Profiled sheet, one rib every 26 cm of the 4.2 m repeat.
  const sheet=canvas(512,8,ctx=>{
    for(let x=0;x<512;x+=32){
      const rib=ctx.createLinearGradient(x,0,x+32,0);
      for(const [a,c] of [[0,'#b9b9b9'],[.12,'#f4f4f4'],[.58,'#ececec'],[.72,'#c4c4c4'],[1,'#bdbdbd']])rib.addColorStop(a,c);
      ctx.fillStyle=rib;
      ctx.fillRect(x,0,32,8);
    }
  });
  // Stretcher bond, 25 × 7.5 cm with the joint: eight bricks by sixteen courses.
  const bond=canvas(512,256,ctx=>{
    ctx.fillStyle='#c9c2ba';
    ctx.fillRect(0,0,512,256);
    const shades=['#f2ece8','#e6dcd6','#f7f2ee','#dcd0c9','#ece4de'];
    for(let j=0;j<16;j++)for(let k=0;k<9;k++){
      ctx.fillStyle=shades[(k*7+j*3)%5];
      ctx.fillRect(k*64-(j%2)*32+2,j*16+2,60,13);
    }
  });
  return {
    sheet53:new THREE.MeshStandardMaterial({map:sheet,vertexColors:true,side:THREE.DoubleSide,roughness:.55,metalness:.25}),
    brick53:new THREE.MeshStandardMaterial({map:bond,vertexColors:true,side:THREE.DoubleSide,roughness:.9})
  };
}

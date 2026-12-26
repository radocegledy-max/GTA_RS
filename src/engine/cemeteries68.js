// v68: the four cemeteries (OSM landuse=cemetery) are no longer a plain lawn.
//
// The ground is the 2024 aerial photo itself (paths, grave fields and grass as photographed), so
// the lawn sheet is not drawn any more. On it stand the graves and the enclosure listed in
// src/data/cemeteries68.json, produced by scripts/nalezy68/cemeteries.py:
//   kind 0  a grave seen in the sharp aerial photo: place, direction, size and colour measured;
//   kind 1  a grave where this project has no sharp photo: the lidar shows low stonework there
//           and the grave stands on the grid of the nearest photographed field. The field is
//           real, the single graves are not.
// The form of a grave is one common type for all (a slab and, where the lidar shows height, an
// upright headstone of that height). Inscriptions, crosses, kerbs, lanterns and plants are not
// modelled, and nothing stands under tree crowns, where neither source sees the ground.
// Service roads, the funeral hall and the chapel were in the model before and are not touched.
import data from '../data/cemeteries68.json' with {type:'json'};

const K='plasterClean';
const rgb=h=>[parseInt(h.slice(0,2),16)/255,parseInt(h.slice(2,4),16)/255,parseInt(h.slice(4,6),16)/255];
const SLAB=.24,HEAD_T=.14;

export const cemetery68=pts=>{
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
  for(const [x,z] of pts){x0=Math.min(x0,x);z0=Math.min(z0,z);x1=Math.max(x1,x);z1=Math.max(z1,z);}
  return data.cemeteries.find(c=>Math.abs(c.bbox[0]-x0)<1&&Math.abs(c.bbox[1]-z0)<1&&Math.abs(c.bbox[2]-x1)<1&&Math.abs(c.bbox[3]-z1)<1);
};

// The boxes of one cemetery: [centre x, base y, centre z, half length, half width, height, cos, sin, colour, solid]
export function cemeteryBoxes68(c,ground){
  const out=[];
  for(const [x,z,deg,L,W,hs,end,col] of c.graves){
    const a=deg*Math.PI/180,ct=Math.cos(a),st=Math.sin(a),y=ground(x,z),k=rgb(col);
    out.push([x,y,z,L/2,W/2,SLAB,ct,st,k,false]);
    if(hs>0){
      const s=(end?1:-1)*(L/2-HEAD_T/2-.03);
      out.push([x+ct*s,y,z+st*s,HEAD_T/2,Math.min(.55,W*.42),hs,ct,st,k.map(v=>v*.86),true]);
    }
  }
  for(const [ax,az,bx,bz,h,type,col] of c.walls){
    if(type!=='wall')continue;                       // green lidar ridges are listed, not drawn
    const len=Math.hypot(bx-ax,bz-az),n=Math.max(1,Math.round(len/4)),ct=(bx-ax)/len,st=(bz-az)/len;
    const k=rgb(col),t=.16;
    for(let i=0;i<n;i++){
      const x=ax+(bx-ax)*(i+.5)/n,z=az+(bz-az)*(i+.5)/n;
      out.push([x,ground(x,z),z,len/n/2,t,h,ct,st,k,true]);
    }
  }
  return out;
}

// Called from the park loop of city.js. True when the park is one of the cemeteries: its lawn is then left out.
export function renderCemetery68(pk,pts,builder,dem,grid){
  if(pk.t!=='cemetery')return false;
  const c=cemetery68(pts);
  if(!c)return false;
  const quad=(a,b,c_,d,n,k)=>builder.addQuad(K,a,b,c_,d,[0,0],[1,0],[1,1],[0,1],n,k);
  for(const [x,y,z,hl,hw,h,ct,st,k,solid] of cemeteryBoxes68(c,(x,z)=>dem.heightAt(x,z))){
    const P=(u,v,top)=>[x+u*hl*ct-v*hw*st,y+(top?h:-.35),z+u*hl*st+v*hw*ct];
    quad(P(-1,-1,1),P(1,-1,1),P(1,1,1),P(-1,1,1),[0,1,0],k);
    const side=k.map(v=>v*.9);
    quad(P(-1,-1,0),P(1,-1,0),P(1,-1,1),P(-1,-1,1),[st,0,-ct],side);
    quad(P(1,1,0),P(-1,1,0),P(-1,1,1),P(1,1,1),[-st,0,ct],side);
    quad(P(1,-1,0),P(1,1,0),P(1,1,1),P(1,-1,1),[ct,0,st],side);
    quad(P(-1,1,0),P(-1,-1,0),P(-1,-1,1),P(-1,1,1),[-ct,0,-st],side);
    if(solid)grid?.addPolygon?.([[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[x+u*hl*ct-v*hw*st,z+u*hl*st+v*hw*ct]));
  }
  return true;
}

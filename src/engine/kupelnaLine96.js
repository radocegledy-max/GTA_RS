import {Vector3} from 'three';
import {rod} from './mastRod91.js';

// Kúpeľná 2, #2757_0. Seven suspended runs resolve in both scans.
// Heights use the same local datum as the adjacent roof. Pass 15 is
// 0.16 m above that pitch, pass 16 about a metre below. U and V are
// metres in plan along and across the north edge. V=mU+b, Y=aU²+cU+d.
// Only the span between supported endpoints is reconstructed.
const traces=[
  [.01807,-5.2284,.00441,-.04182,5.6277],
  [.00981,-5.4018,.00351,-.03274,6.8878],
  [.0165,-5.7715,.0048,-.0188,8.9982],
  [.0148,-5.5923,.0054,-.0171,8.7788],
  [.0139,-5.4417,.0044,-.0195,9.0461],
  [.0156,-4.9665,.0042,-.0199,9.0679],
  [.0161,-4.6645,.0049,-.0213,9.0064]
];
const dx=.88294759,dz=.46947156;
const originY=-4.04-.16;
export function kupelnaSpan96(i,u){
  const [m,b,a,c,d]=traces[i],v=m*u+b;
  return [157.92857+dx*u-dz*v,originY+(a*u+c)*u+d,454.97143+dz*u+dx*v];
}

const posts=[
  // U, foot x/z, top x/z and height. Place the corner foot at the
  // pavement side of the measured cluster to keep the carriageway clear.
  [-11.95,149.87,444.64,149.87,444.68,9.94],
  [10.94,169.76,455.20,169.99,455.58,9.42]
];
export function nearKupelnaPost96(x,z){
  return posts.some(([,a,c])=>Math.hypot(x-a,z-c)<1.2);
}
export function hasKupelnaLine96(b){
  return b.i===2757&&b.c==='house'&&b.p?.length===7&&b.p[0][0]===154.1&&b.p[0][1]===446.5&&
    b.p[6][0]===168.9&&b.p[6][1]===454.4;
}

export function addKupelnaLine96(builder,grid,dem){
  // The concrete pole tapers. Rod gauges, support arms and finishes
  // are estimated. Only the two feet receive a collision polygon.
  const key='anthraciteMetal',concrete=[.40,.38,.35],dark=[.055,.058,.06];
  const quad=(p,q,r,s,n,tint)=>builder.addQuad(key,p,q,r,s,[0,0],[1,0],[1,1],[0,1],n,tint,true);
  for(const [u,x,z,tx,tz,height] of posts){
    const base=dem.heightAt(x,z)-.1,top=originY+height;
    const ring=(x,y,z,r)=>Array.from({length:8},(_,j)=>[x+r*Math.cos(j*Math.PI/4),y,z+r*Math.sin(j*Math.PI/4)]);
    const foot=ring(x,base,z,.115),tip=ring(tx,top,tz,.085);
    for(let i=0;i<8;i++){
      const j=(i+1)%8,a=(i+.5)*Math.PI/4;
      quad(foot[i],foot[j],tip[j],tip[i],[Math.cos(a),0,Math.sin(a)],concrete);
      builder.addTri(key,tip[i],tip[j],[tx,top,tz],[0,0],[1,0],[.5,1],[0,1,0],concrete);
    }
    grid.addPolygon(foot.map(([a,,c])=>[a,c]));
    const beam=top-.49;
    const end=i=>new Vector3(...kupelnaSpan96(i,u));
    rod(builder,end(2).setY(beam),end(6).setY(beam),.075,dark);
    for(let i=0;i<traces.length;i++){
      const p=end(i),f=(p.y-base)/(top-base);
      const anchor=i<2?new Vector3(x+(tx-x)*f,p.y,z+(tz-z)*f):p.clone().setY(beam);
      if(anchor.distanceToSquared(p)>.001)rod(builder,anchor,p,.05,dark);
    }
  }
  for(let i=0;i<traces.length;i++){
    const r=i<2 ? .020 : .015;
    let last;
    for(let k=0;k<=16;k++){
      const u=posts[0][0]+k*(posts[1][0]-posts[0][0])/16;
      const [x,y,z]=kupelnaSpan96(i,u);
      const next=[[x-dz*r,y,z+dx*r],[x,y+r,z],[x+dz*r,y,z-dx*r],[x,y-r,z]];
      if(last)for(let j=0;j<4;j++){
        const a=(j+1)%4,v=j===0||j===3?1:-1;
        quad(last[j],next[j],next[a],last[a],[-.707*dz*v,j<2 ? .707 : -.707,.707*dx*v],dark);
      }
      last=next;
    }
  }
}

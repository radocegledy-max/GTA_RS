import {Color} from 'three';
import earcut from 'earcut';

// #6358. The south pair and the pale band over it are distinct on
// the second slope of the west gable. No subdivision is visible.
export function isPanes136(b){
  return b.i===6358&&b.west==='bu/B02BF492-D708-4DE0-8C3E-3412A911B2DA'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===17&&
    b.p[0][0]===-2200.81&&b.p[16][1]===-204.53;
}
const tx=Math.cos(.21),tz=Math.sin(.21);
const pos=(u,t)=>[-2216+(148+tx*u-tz*t)/12,-224+(124+tz*u+tx*t)/12];
export function preparePanes136(b){
  if(!isPanes136(b))return;
  b.rf.e=[[48,-15],[179.5,-15],[179.5,135.5],[136,135.5],[136,155],[96,155],
    [96,135.5],[48,135.5],[48,123],[-3,123],[-3,0],[48,0]].map(([u,t])=>pos(u,t)).reverse();
  b.orthoRoofRgb=[901,1987,2830];
}
export function panes136(b,builder,v,top,rise,key,rgb,slope){
  const y=top+.11,h=rise-.11;
  const point=(u,t,g=0)=>{
    const [x,z]=pos(u,t);
    return [x,y+g,z];
  };
  const paint=new Color(b.x).toArray();
  const wall=(p,q,r,n)=>builder.addTri('plasterClean',p,q,r,[0,0],[.5,0],[.25,.25],n,paint,true);
  const N=point(106.5,-15,h),S=point(106.5,135.5,h);
  const wing=54*h/58.5;
  const W=point(-3,60,wing),J=point(102,60,wing);
  for(const face of [[N,S,v[2],v[1]],[N,S,v[7],v[8],J,v[11],v[0]],
    [W,J,v[11],v[10]],[W,J,v[8],v[9]]]){
    slope(builder,key,face,rgb);
  }
  wall(v[0],v[1],N,[tz,0,-tx]);
  wall(v[7],v[2],S,[-tz,0,tx]);
  wall(v[9],v[10],W,[-tx,0,-tz]);
  slope(builder,'roofFlatWhite',[v[3],v[4],v[5],v[6]],[.44,.27,.19]);

  const outline=[...b.rf.e,...b.p];
  const caps=earcut(outline.flat(),[b.rf.e.length]);
  const at=i=>[outline[i][0],top,outline[i][1]];
  for(let i=0;i<caps.length;i+=3){
    const [a,c,d]=caps.slice(i,i+3);
    builder.addTri('roofSoffit',at(a),at(c),at(d),[0,0],[1,0],[0,1],[0,-1,0]);
  }
  const main=(s,t)=>h*(179.5-s)/73;
  const side=(s,t)=>wing*Math.min(t/60,(123-t)/63);
  function mark(l,r,t,u,face,col){
    const a=12*(face(l,t)-face(r,t))/(r-l),c=12*(face(l,t)-face(l,u))/(u-t);
    const n=[tx*a-tz*c,1,tz*a+tx*c].map(x=>x/Math.hypot(a,c,1));
    const field=(s,t)=>point(s,t,face(s,t)+.038);
    builder.addQuad('plasterClean',field(l,t),field(r,t),field(r,u),field(l,u),
      [0,0],[.10,0],[.10,.09],[0,.09],n,col,true);
  }
  const light=[.86,.94,.98],dark=[.054,.083,.125];
  mark(31,39,20,28.5,side,[.64,.77,.84]);
  mark(30,40,93,103,side,light);
  mark(44.5,74.5,67.5,71.5,side,light);
  mark(47,59,73,87.5,side,dark);
  mark(62,74,73,87.5,side,dark);
  mark(150,161,34,44,main,light);
  mark(118,124,35.5,40,main,[.66,.61,.58]);
  // The angular eastern strip is visible, but its height and
  // function cannot be deduced reliably from the vertical image.
  mark(113,176,64.5,71.4,main,[.24,.14,.12]);
}

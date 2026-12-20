import {Color} from 'three';
import earcut from 'earcut';

// P. J. Šafárika 4797/1. Independent northern cap and diagonal bands
// leading out of the main roof. Heights are not observed in the BU
// or orthophotos. Keep the existing cornice and maximum rise.
export function isFan143(b){
  return b.i===6068&&b.west==='bu/0658E2C8-E903-46AC-9E8A-4768EE42F7FF'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===19&&
    b.p[0][0]===-2246.96&&b.p[18][1]===-435;
}
const tx=Math.cos(.22),tz=Math.sin(.22);
const pos=(u,t)=>[-2262+(152+tx*u-tz*t)/12,-444+(154+tz*u+tx*t)/12];
export function prepareFan143(b){
  if(!isFan143(b))return;
  b.rf.e=[[0,0],[7,0],[7,-76],[148,-76],[148,-52],[97,-52],[97,0],
    [166,0],[166,89],[180,90],[189,106],[194,122],[195,148],[184,171],
    [151,171],[151,175],[19,175],[19,151],[10,151],[10,109],[0,109]]
    .map(([u,t])=>pos(u,t)).reverse();
  b.orthoRoofRgb=[910,1459,1740];
}
export function fan143(b,builder,v,top,rise,key,rgb,slope){
  const y=top+.11,h=rise-.11;
  const point=(u,t,g=0)=>{
    const [x,z]=pos(u,t);
    return [x,y+g,z];
  };
  const roof=face=>slope(builder,key,face,rgb);
  const a=53*h/65;
  const W=point(49,53,a),A=point(68,53,a),B=point(80,65,h),C=point(93,53,a),D=point(108,53,a);
  const E=point(80,105,h),S=point(80,114,.87*h);
  const F=point(149,109,h/50),K=point(160,109,a*6/58),O=point(157,134,.16*h);
  const R=point(24,105,.12*h),M=point(19,109),Q=point(55,131,.59*h),U=point(24,131,.5*h);
  const T=point(27,165,.13*h),V=point(133,165,.13*h),Y=point(78,146,.49*h);
  // North and west slopes and the two downward diagonal bands.
  roof([v[0],v[7],D,C,B,A,W]);
  roof([v[0],v[20],W]);
  roof([W,A,M,v[20]]);
  roof([v[7],v[8],K,D]);
  roof([C,D,K,F]);
  roof([E,B,A,M,R,Q]);
  roof([E,B,C,F]);
  roof([E,F,v[15]]);
  // West cross-ridge and southern recess.
  roof([U,Q,R,M,v[19]]);
  roof([v[19],v[18],U]);
  roof([U,Q,T,v[16],v[17],v[18]]);
  roof([T,Q,E,S]);
  roof([T,S,Y]);
  roof([V,S,Y]);
  roof([T,V,Y]);
  roof([S,E,v[15],V]);
  roof([v[15],v[16],T,V]);
  // Eaves follow the curved east projection. Only the horizontal
  // radial divisions, not the height of their join, are observed.
  roof([K,v[8],v[9]]);
  roof([F,v[14],v[15]]);
  const fan=[F,K,...v.slice(9,15)];
  for(const [j,p] of fan.entries())roof([p,fan[(j+1)%fan.length],O]);

  const N=point(49,-34,.55*h),L=point(7,-8),J=point(97,-8),P=point(97,-76);
  const H=point(49,-8,.55*h);
  roof([v[2],P,N]);
  roof([v[2],L,H,N]);
  roof([P,J,H,N]);
  roof([P,v[3],v[4],v[5]]);
  builder.addTri('plasterClean',L,H,J,[0,0],[.5,.3],[1,0],[-tz,0,tx],new Color(b.x).toArray(),true);
  slope(builder,'roofFlatWhite',[v[1],L,J,v[6]],[.17,.145,.12]);
  const outline=[...b.rf.e,...b.p];
  const caps=earcut(outline.flat(),[b.rf.e.length]);
  const at=i=>[outline[i][0],top,outline[i][1]];
  for(let i=0;i<caps.length;i+=3){
    const [a,c,d]=caps.slice(i,i+3);
    builder.addTri('roofSoffit',at(a),at(c),at(d),[0,0],[1,0],[0,1],[0,-1,0]);
  }
  function mark(l,r,t,u,face,col){
    const a=12*(face(l,t)-face(r,t))/(r-l),c=12*(face(l,t)-face(l,u))/(u-t);
    const n=[tx*a-tz*c,1,tz*a+tx*c].map(x=>x/Math.hypot(a,c,1));
    const field=(s,t)=>point(s,t,face(s,t)+.038);
    builder.addQuad('plasterClean',field(l,t),field(r,t),field(r,u),field(l,u),
      [0,0],[.10,0],[.10,.09],[0,.09],n,col,true);
  }
  const pale=[.68,.78,.82];
  const north=(_,t)=>t*h/65,west=u=>u*a/49,east=u=>(166-u)*a/58;
  const side=u=>h-(u-80)*(h-a)/13;
  mark(13,23,45,54,west,pale);
  mark(54,60,17,20,north,[.33,.42,.49]);
  mark(56,61,21,26,north,[.075,.102,.136]);
  mark(111,118,18,22,north,[.33,.42,.49]);
  mark(112,117,23,27,north,[.075,.102,.136]);
  mark(97,103,30,38,north,[.88,.9,.82]);
  mark(140,147,47,54,east,pale);
  mark(81,85,94,98,side,[.88,.9,.82]);
  mark(94,99,84,89,side,[.075,.08,.08]);
  mark(97,102,90,95,side,pale);
}

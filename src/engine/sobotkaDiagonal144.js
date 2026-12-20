import {Color} from 'three';
import earcut from 'earcut';

// M. R. Štefánika 5727/56. The visible roof is shorter than the
// north and south projections of BU 4369/3. Keep the survey and
// the collision silhouette intact. Only the principal pitched
// planes, not the height of the projections, follow the orthos.
export function isDiagonal144(b){
  return b.i===6169&&b.west==='bu/48088ACE-03F5-4FDD-9EBF-982F8E76DA5E'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===30&&
    b.p[0][0]===-2343.48&&b.p[29][1]===-556.3;
}
const tx=Math.cos(.261),tz=Math.sin(.261);
const pos=(u,t)=>[-2361+(169+tx*(u-4)-tz*(t+2))/12,-563+(135+tz*(u-4)+tx*(t+2))/12];
export function prepareDiagonal144(b){
  if(!isDiagonal144(b))return;
  b.rf.e=[[0,0],[0,-42],[30,-42],[30,-70],[113,-70],[113,-42],[160,-42],[160,0],
    [160,184],[135,184],[128,195],[107,195],[107,218],[99,224],[87,228],[76,229],
    [62,226],[52,220],[52,195],[30,195],[24,184],[0,184],[0,112],[0,78],[0,50],[0,24]]
    .map(([u,t])=>pos(u,t)).reverse();
  b.orthoRoofRgb=[713,1470,2000];
}
export function diagonal144(b,builder,v,top,rise,key,rgb,slope){
  const y=top+.11,h=rise-.11;
  const point=(u,t,f=0)=>{
    const [x,z]=pos(u,t);
    return [x,y+f*h,z];
  };
  const paint=new Color(b.x).toArray();
  const wall=(p,q,r,n)=>builder.addTri('plasterClean',p,q,r,[0,0],[.5,0],[.25,.25],n,paint,true);
  const roof=face=>slope(builder,key,face,rgb);
  const west=[-tx,0,-tz],east=[tx,0,tz],north=[tz,0,-tx];
  const N=point(81,74,1),O=point(81,93,1),S=point(87,116,.83);
  const W=point(64,78,.8),E=point(101,84,.8);
  const A=point(23,0),B=point(160,34),C=point(147,184),D=point(27,184);
  // Four diagonal strips. At the top the two halves meet on
  // N–O, before descending to the shorter ridge in the south.
  roof([v[0],W,N]);
  roof([v[7],B,E,N]);
  roof([C,v[8],O,S]);
  roof([v[21],D,S,O]);
  roof([W,N,O]);
  roof([E,N,O]);

  // Northern saddle, with its own projecting gable.
  const g=25/74,U=point(51,25,g),V=point(110,25,g),P=point(80.4,55,55/74);
  const L=point(51,0,g),R=point(110,0,g),H=point(80.4,0,55/74);
  const l=point(51,0),r=point(110,0);
  roof([v[0],A,P]);
  roof([v[0],P,N]);
  roof([A,l,U,P]);
  roof([P,V,r,v[7],N]);
  roof([H,P,U,L]);
  roof([H,P,V,R]);
  wall(l,L,U,west);
  wall(r,R,V,east);
  wall(l,r,R,north);
  wall(l,R,L,north);
  wall(L,R,H,north);

  const w=point(0,78,.8),e=point(160,84,.8);
  const I=point(31,50,.39),J=point(30,112,.375);
  const T=point(135,57,.8*25/59),F=point(130,118,.8*30/59);
  const a=point(160,57),b0=point(160,118);
  roof([v[0],v[24],I,W]);
  roof([w,W,I,v[24]]);
  roof([w,W,J,v[22]]);
  roof([v[22],J,W,O,v[21]]);
  roof([B,a,T,E]);
  roof([e,E,T,a]);
  roof([e,E,F,b0]);
  roof([b0,F,E,O,v[8]]);
  wall(v[22],v[24],w,west);
  wall(a,b0,e,east);
  const G=point(87,166,.37);
  roof([D,S,G]);
  roof([S,C,G]);
  roof([D,C,G]);

  // Flat coverage beyond the outer edge is not a measured roof.
  slope(builder,'roofFlatWhite',[v[0],v[1],v[6],v[7]],[.17,.145,.12]);
  slope(builder,'roofFlatWhite',v.slice(2,6),[.47,.4,.32]);
  slope(builder,'roofFlatWhite',v.slice(9,21),[.48,.41,.32]);

  const outline=[...b.rf.e,...b.p];
  const caps=earcut(outline.flat(),[b.rf.e.length]);
  const at=i=>[outline[i][0],top,outline[i][1]];
  for(let i=0;i<caps.length;i+=3){
    const [a,c,d]=caps.slice(i,i+3);
    builder.addTri('roofSoffit',at(a),at(c),at(d),[0,0],[1,0],[0,1],[0,-1,0]);
  }
  const gu=h*(.8*74-78)/(64*74-81*78),gt=h*(64-.8*81)/(64*74-81*78);
  const n=[-12*(tx*gu-tz*gt),1,-12*(tz*gu+tx*gt)].map(x=>x/Math.hypot(1,12*gu,12*gt));
  function mark(l,r,t,u,col){
    const field=(s,t)=>point(s,t,(gu*s+gt*t+.04)/h);
    builder.addQuad('plasterClean',field(l,t),field(r,t),field(r,u),field(l,u),
      [0,0],[.15,0],[.15,.09],[0,.09],n,col,true);
  }
  mark(62,67,63,69,[.73,.79,.78]);
  mark(57,61,60,64,[.055,.046,.039]);
}

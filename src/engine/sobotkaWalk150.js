import {Color} from 'three';
import earcut from 'earcut';

// M. R. Štefánika 4540/17, C 4384/2. Keep the four vertices
// describing the uncovered southern path in the official BU polygon.
// Remove them from the solid walls and collision only.
const ref='bu/31900E44-9B3F-44F8-A6BB-2BD8ACDEC162';
const source=p=>p?.length===25&&p[0][0]===-2300.79&&p[24][1]===-323.03&&
  p[8][0]===-2299.06&&p[11][0]===-2297.8;
export function walkPlan150(plan){
  if(plan.i!==6141||plan.ref!==ref||plan.c!=='house'||!source(plan.p))return plan;
  const p=plan.p.slice(),f=plan.f.slice();
  p.splice(8,4);
  f.splice(8,4);
  return {...plan,p,f,buFootprint:plan.p};
}
export function isWalk150(b){
  return b.i===6141&&b.west===ref&&b.c==='house'&&b.rf?.m==='hip'&&
    source(b.buFootprint)&&b.p.length===21&&b.p[7][0]===-2300.87;
}
const tx=Math.cos(.211),tz=Math.sin(.211);
const pos=(u,t)=>[-2313+(136+tx*u-tz*t)/12,-334+(117+tz*u+tx*t)/12];
export function prepareWalk150(b,dem){
  if(!isWalk150(b))return;
  b.rf.e=[[-7,1],[53,1],[53,-6],[110,-6],[110,5],[160,5],[160,24],[219,24],
    [219,114],[160,114],[160,133],[111,133],[111,162],[40,162],[40,133],[-7,133]]
    .map(([u,t])=>pos(u,t)).reverse();
  b.orthoRoofRgb=[2156,2326,1861];
  // Estimate the door only where the uncovered path reaches the wall.
  if(!b.sobotkaAccess&&!b.homeDoors){
    b.houseEntry=[7];
    b.homeDoors={7:[Math.hypot(...b.p[7].map((x,i)=>x-b.buFootprint[8][i]))+.66]};
  }
  if(!dem)return;
  const at=([x,z])=>[x,dem.heightAt(x,z)+.141,z];
  const [a,c,d,e]=b.buFootprint.slice(8,12);
  b.walk150=[a,c,d,e].map(at);
}
export function walk150(b,builder,v,top,rise,key,rgb,slope){
  const y=top+.11,h=rise-.11;
  const point=(u,t,f=0)=>{
    const [x,z]=pos(u,t);
    return [x,y+f*h,z];
  };
  if(b.walk150){
    const uv=([x,,z])=>[x/2.2,z/2.2];
    builder.addQuad('sidewalk',...b.walk150,...b.walk150.map(uv),[0,1,0]);
  }
  const paint=new Color(b.x).toArray();
  const wall=(p,q,r,n)=>builder.addTri('plasterClean',p,q,r,[0,0],[.5,0],[.25,.25],n,paint,true);
  const roof=face=>slope(builder,key,face,rgb);
  const W=point(29,59,1),E=point(139,59,1);
  const U=point(-7,26,25/58),V=point(-7,94,39/74),X=point(-7,26),Y=point(-7,94);
  const P=point(160,40,35/54),Q=point(160,86,47/74);
  const K=point(160,24,19/54),L=point(160,114,19/74);
  const A=point(53,18,17/58),B=point(110,18,13/54);
  const D=point(84,43,38/54),T=point(84,-6,38/54);
  roof([v[0],v[1],A,D,B,v[4],v[5],K,P,E,W,U]);
  roof([A,v[1],v[2],T,D]);
  roof([B,v[4],v[3],T,D]);
  wall(v[2],v[3],T,[tz,0,-tx]);
  roof([U,V,W]);
  for(const a of [[v[0],X,U],[U,X,Y],[U,Y,V],[Y,v[15],V]])wall(...a,[-tx,0,-tz]);
  roof([P,E,Q]);
  const R=point(160,66,.49),Z=point(200,66,.49);
  roof([v[6],v[7],Z,R]);
  roof([v[7],v[8],Z]);
  roof([v[8],v[9],R,Z]);
  for(const a of [[v[6],K,P],[v[6],P,R],[R,P,Q],[R,Q,v[9]],[Q,L,v[9]],[v[5],K,v[6]],[v[9],L,v[10]]]){
    wall(...a,[tx,0,tz]);
  }
  const S=point(85,82,51/74),H=point(85,131,51/74),C=point(52,115,18/74),F=point(111,113,20/74);
  roof([W,E,Q,F,S,C,v[14],v[15],V]);
  roof([Q,L,F]);
  roof([L,v[10],v[11],F]);
  roof([C,S,H]);
  roof([C,H,v[13],v[14]]);
  roof([S,F,H]);
  roof([F,H,v[12],v[11]]);
  roof([v[12],v[13],H]);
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
    const field=(s,t)=>point(s,t,(face(s,t)+.038)/h);
    builder.addQuad('plasterClean',field(l,t),field(r,t),field(r,u),field(l,u),
      [0,0],[.10,0],[.10,.09],[0,.09],n,col,true);
  }
  const north=(u,t)=>h*(t-1)/58,south=(u,t)=>h*(133-t)/74;
  const east=(u,t)=>h*(t-5)/54;
  mark(26,35,17,29,north,[.31,.45,.57]);
  mark(113,121,20,25,east,[.185,.25,.27]);
  mark(129,135,17,23,east,[.185,.25,.27]);
  mark(28,36,99,105,south,[.63,.69,.65]);
  mark(127,138,101,114,south,[.89,.94,.96]);
  mark(61,67,86,92,south,[.68,.74,.72]);
}

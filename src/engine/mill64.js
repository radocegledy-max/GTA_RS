import {Color} from 'three';
import earcut from 'earcut';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Mlynská 1029/2. Individual run 16 resolves the light plaster and
// window returns on three sides. Run 15 is about 1.2 m higher at
// the pavement. The ridge, porch and openings are in the run 16 datum.
const outline=[[109.1,370.9],[120.4,377.5],[125.9,368],[121.3,365.3],
  [122.3,363.6],[119.9,362.2],[119,363.9],[114.6,361.3]];
export const mill64Plan=b=>b.i===2799&&b.c==='commercial'&&!b.square&&!b.zbgis&&!b.ho?.length&&
  !b.airborneRoof&&!b.west&&b.p?.length===outline.length&&outline.every(([x,z],i)=>
    Math.hypot(x-b.p[i][0],z-b.p[i][1])<.001)&&[1,2,7].every(i=>!(b.f?.[i]&1));
const rgb=v=>new Color('#'+v).toArray();
const pale=rgb('ede9e1'),dark=rgb('494950'),baseTint=rgb('969597'),wood=rgb('722d24');
const W=13.08,D=11.02,U=6.4,main=13.89,west=9.16,east=8.83;
const sides={
  1:{
    top:[[0,east],[.88,east],[5.25,12.25],[9.83,east],[D,east]],span:D,
    lower:[[1,2.1,1.04,2.17,2],[2.65,3.72,1.04,2.17,2],
      [1,2.1,3.51,5.52,2],[2.65,3.72,3.51,5.52,2],
      [1,2.1,6.52,7.36],[2.65,3.72,6.52,7.36],
      [6.57,8.7,1.78,3.92,2,3.3],[6.57,8.7,5.14,7.44,2,6.88]],
    upper:[[4.85,6.03,8.94,10.34,2]],corners:[.56,10.48],
  },
  2:{
    top:[[0,east],[W-U,main],[W,west]],span:W,
    lower:[[1.99,3.48,1.78,3.93,2,3.38],[1.99,3.48,5.12,7.45,2,6.86],
      [5.74,7.79,1.09,4.14,2,3.54,true],[5.70,7.81,5.13,7.45,2,6.85],
      [10.14,11.39,1.04,2.33,2],[10.14,11.39,3.34,5.38,2,4.9],[10.14,11.29,6.73,7.47,2]],
    upper:[[4.27,5.53,8.17,10.35,2,8.8],[6.14,7.38,8.17,10.35,2,8.8],
      [8.02,9.23,8.17,10.35,2,8.8],[6.34,7.18,11.24,12.12,2]],corners:[.65,12.75],
  },
  7:{
    top:[[0,west],[D-9.23,west],[D-3.8,13.15],[D,10.35]],span:D,
    lower:[[1.55,2.84,1.04,2.34,2],[1.57,2.84,4.15,5.39,2],[1.71,2.73,6.73,7.47,2],
      [4.1,5.48,1.71,3.88,2,3.3],[4.1,5.48,5.14,7.45,2,6.91],
      ...[7.06,8.11,9.14,10.17].map(l=>[l,l+.83,5.29,6.25])],
    upper:[[5.19,6.37,8.91,10.34,2],...[7.11,8.10,9.13,10.14].map(l=>[l,l+.73,8.73,9.73])],
    corners:[.53],
  }
};
const front=(b,i,builder,base)=>localFacade47(i===2?{p:[b.p[2],b.p[7]]}:b,i===2?0:i,builder,base);

// The attic contour follows the roof valleys. Cut real openings before
// adding the backs and reveals. Use triangles so exporters get the same mesh.
function upper(f,s,holes){
  const poly=[[0,8.02],[f.L,8.02],...s.top.map(([u,h])=>[u*f.L/s.span,h]).reverse()];
  const offsets=[];
  for(const {l,r,b,t} of holes){
    offsets.push(poly.length);
    poly.push([l,b],[l,t],[r,t],[r,b]);
  }
  const ix=earcut(poly.flat(),offsets,2);
  for(let k=0;k<ix.length;k+=3){
    const verts=ix.slice(k,k+3).map(i=>poly[i]);
    f.builder.addTri('plasterClean',...verts.map(([u,h])=>f.p(u,h,0)),
      ...verts.map(([u,h])=>[u/4.2,h/4.2]),f.n,pale);
  }
}
// The round attic light and the two small oval vents are distinct
// from the rectangular sash windows on either side of the cornice.
function oval(f,{l,r,b,t}){
  const u=(l+r)/2,h=(b+t)/2,w=(r-l)/2,d=(t-b)/2;
  for(let j=0;j<24;j++){
    const ray=(k,scale,depth)=>{
      const a=k*Math.PI/12,x=Math.cos(a),y=Math.sin(a);
      const m=scale??1/Math.max(Math.abs(x),Math.abs(y));
      return f.p(u+w*m*x,h+d*m*y,depth);
    };
    for(const [inner,outer,depth,tint] of [[.98,null,0,pale],[.81,.98,.004,dark]]){
      f.builder.addQuad('plasterClean',ray(j,inner,depth),ray(j+1,inner,depth),
        ray(j+1,outer,depth),ray(j,outer,depth),[0,0],[1,0],[1,1],[0,1],f.n,tint);
    }
  }
}

export function mill64Face(b,i,builder,base,recess){
  const s=sides[i];
  if(!s)return false;
  const f=front(b,i,builder,base);
  const bay=([l,r,b,t,n=1,rail,entry])=>({l,r,b,t,n,rail,entry});
  const lower=s.lower.map(bay),high=s.upper.map(bay);
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,8.02,lower,pale);
  upper(f,s,high);
  for(const q of [...lower,...high]){
    recess(f,q,dark,false,q.entry?-.55:-.19);
    if((i===2 && q.b===11.24)||q.b===6.73)oval(f,q);
  }
  f.box(0,f.L,-2,1.01,-.015,.026,baseTint);
  f.box(0,f.L,7.68,8.03,-.01,.07,dark);
  for(const u of s.corners)f.box(u-.32,u+.32,1,8.65,-.01,.068,dark);
  if(i===2){
    stairs(f);
    for(const u of [5.37,8.1])f.box(u-.16,u+.16,.93,4.46,0,.39,dark);
    f.box(5.08,8.35,4.42,4.82,0,.48,dark);
    f.box(5.42,8,4.82,5.03,0,.35,wood);
  }
  return true;
}

// XGRIDS 1778490671.346041 and 1778490665.849461, SRF1 15/16.
// Elevations are relative to the run 16 datum. The outer strip of
// paving at 0.19 bridges the small difference to the game terrain.
const stone=rgb('ada4a0'),edge=rgb('827a7a'),cloth=rgb('b09983');
const poles=[[3.55,2.95],[10.17,2.79]];
function stairs(f){
  const left=5.96,right=7.56;
  for(const [l,r] of [[5.33,left],[right,8.10]]){
    f.box(l,r,-.62,.965,.015,1.94,edge);
    f.box(l-.014,r+.014,.965,1.01,.026,1.955,stone);
  }
  for(let j=0;j<=5;j++){
    const y=.99-.16*j,a=j*.328,v=a+.328;
    f.box(left,right,-.62,y-.025,a,v,edge);
    f.box(left,right,y-.025,y,a,v+.014,stone);
  }
}

// Narrow pleated profiles are closed parasols, not full-width awnings.
// Their axes and heights are measured. Folds and foliage approximate
// the outer profile visible in the two scans.
function profile(f,u,v,rings,col,fold=0){
  const n=16,angle=i=>i*Math.PI*2/n;
  const point=([y,r],i)=>{
    const a=angle(i),radius=r*(i%2?1-fold:1);
    return f.p(u+radius*Math.cos(a),y,v+radius*Math.sin(a));
  };
  for(let k=1;k<rings.length;k++)for(let i=0;i<n;i++){
    const lo=rings[k-1],hi=rings[k],a=angle(i+.5),du=Math.cos(a),dv=Math.sin(a);
    const tilt=(lo[1]-hi[1])/(hi[0]-lo[0]),s=1/Math.hypot(1,tilt);
    const normal=[(du*f.a-dv*f.c)*s,tilt*s,(du*f.c+dv*f.a)*s];
    const shade=col.map(x=>x*(1-(i%2)*fold*1.6));
    f.builder.addQuad('plasterClean',point(lo,i),point(lo,i+1),point(hi,i+1),point(hi,i),
      [0,0],[.17,0],[.17,.54],[0,.54],normal,shade,true);
  }
}
function terrace(f,grid){
  for(const [x,z] of poles){
    f.box(x-.047,x+.047,-.64,3.98,z-.047,z+.047,dark);
    profile(f,x,z,[[1.21,.06],[1.68,.22],[2.65,.32],[3.29,.29],[3.73,.19],[3.95,.072]],cloth,.18);
    profile(f,x,z,[[3.91,.083],[4.01,.025]],dark);
    grid?.addPolygon?.([f.at(x-.09,z-.09),f.at(x-.09,z+.09),f.at(x+.09,z+.09),f.at(x+.09,z-.09)]);
  }
  for(const [x,z] of [[5.68,.83],[7.83,.77]]){
    profile(f,x,z,[[1.005,.20],[1.43,.30],[1.48,.32],[1.52,.32],[1.54,.21]],rgb('9b4931'));
    profile(f,x,z,[[1.48,.19],[1.82,.38],[2.20,.32],[2.66,.25],[2.95,.13],[3.04,.02]],rgb('324223'),.21);
  }
}

export function renderMill64(b,builder,wall,grid){
  if(!mill64Plan(b)||b.reviewedEave!==east||b.surveyRidge!==main)return false;
  const base=b.yg+.14+b.h-east,model=b.h===east?b:{...b,h:east};
  for(const i of [1,2,7])wall(model,i,builder,base);
  terrace(front(model,2,builder,base),grid);
  // A bilinear frame follows the four actual surveyed corners rather
  // than replacing the slightly skewed footprint with a rectangle.
  const [a,b1,c,,,,,d]=b.p;
  const point=([x,z,y])=>{
    const u=x/W,v=z/D;
    const at=i=>(1-v)*(a[i]*(1-u)+b1[i]*u)+v*(d[i]*(1-u)+c[i]*u);
    return [at(0),base+y,at(1)];
  };
  const emit=(key,poly,normal,colour,uv)=>{
    const coords=poly.map(uv),ix=earcut(coords.flat(),[],2);
    for(let i=0;i<ix.length;i+=3){
      const ids=ix.slice(i,i+3);
      builder.addTri(key,...ids.map(j=>point(poly[j])),...ids.map(j=>coords[j]),normal,colour,true);
    }
  };
  const roof=(...poly)=>emit('roofTerra',poly,[0,1,0],undefined,([u,v])=>[u/3.6,v/3.6]);
  const A=[0,0,10.35],B=[0,3.8,13.15],C=[0,9.23,west],D1=[0,D,west];
  const E=[U,D,main],F=[W,D,east],G=[W,9.83,east],H=[W,5.25,12.25],I=[W,.88,east];
  const J=[W,0,east],K=[U,0,main];
  const L=[U*(10.35-west)/(main-west),0,10.35],M=[U*(13.15-west)/(main-west),3.8,13.15];
  const N=[W-(W-U)*(12.25-east)/(main-east),5.25,12.25];
  roof(A,B,M,L);roof(B,C,M);roof(L,M,C,D1,E,K);
  roof(K,E,F,G,N,I,J);roof(G,H,N);roof(H,I,N);
  const rear=front(b,0,builder,base);
  emit('plasterClean',[[0,0,-3],[W,0,-3],J,K,L,A],rear.n,pale,([u,,h])=>[u/4.2,h/4.2]);
  // One pale rectangular chimney stands above the valley intersection.
  rear.box(5.61,7.34,12.82,14.61,-4.58,-3.84,baseTint);
  rear.box(5.54,7.4,14.61,14.75,-4.64,-3.78,dark);
  return true;
}

import earcut from 'earcut';

// #6070. The roof extends past the BU bevel in the southwest.
// The north edge has two separate overhangs. The south surface
// with nine contrasting strips occupies a full-width recess.
export function isRails131(b){
  return b.i===6070&&b.west==='bu/085B28F6-3B1B-42DF-A049-2C551FE8FD93'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===9&&
    b.p[0][0]===-2268.73&&b.p[8][1]===-188.72;
}
const tx=Math.cos(.205),tz=Math.sin(.205);
const pos=(u,t)=>[-2276+(104+tx*u-tz*t)/12,-199+(114+tz*u+tx*t)/12];
export function prepareRails131(b){
  if(!isRails131(b))return;
  b.rf.e=[[1.5,0],[49,0],[49,-25],[119,-25],[119,0],[136,0],[136,-25],[258,-25],
    [258,139],[196,139],[196,188],[116,188],[1.5,188]].map(([u,t])=>pos(u,t)).reverse();
  b.orthoRoofRgb=[1899,1646,1371];
}
export function rails131(b,builder,v,top,rise,key,rgb,slope){
  const y=top+.11,h=rise-.11;
  const point=(u,t,g)=>{
    const [x,z]=pos(u,t);
    return [x,y+g,z];
  };
  const A=point(67,70,h),B=point(184,70,h);
  const K=point(56,139-69*54.5/65.5,h*54.5/65.5),L=point(56,131.5,h*54.5/65.5);
  const T=point(116,139,0);
  const N=point(84,10,h*32/70),R=point(84,32,h*32/70);
  const P=point(196,33,h*62/74),Q=point(196,70*62/74,h*62/74);
  for(const face of [[0,1,R,4,5,Q,B,A],[1,2,N,R],[2,3,N],[3,4,R,N],
    [5,6,P,Q],[6,7,P],[7,8,B,Q,P],[8,9,T,K,A,B],[T,11,L,K],[11,12,L],[12,0,A,K,L]]){
    slope(builder,key,face.map(k=>typeof k==='number'?v[k]:k),rgb);
  }
  slope(builder,'roofFlatWhite',[v[9],v[10],v[11],T],[.27,.36,.43]);
  // New overhangs. Fill only the part outside the original walls.
  const outline=[...b.rf.e,...b.p];
  const triangles=earcut(outline.flat(),[b.rf.e.length]);
  const at=i=>[outline[i][0],top,outline[i][1]];
  for(let i=0;i<triangles.length;i+=3){
    const [a,c,d]=triangles.slice(i,i+3);
    builder.addTri('roofSoffit',at(a),at(c),at(d),[0,0],[1,0],[0,1],[0,-1,0]);
  }
  for(const [mid,w] of [[118,.95],[130.7,1.3],[137.8,.85],[143.4,1.25],[148.5,.85],
    [156,1.35],[168,1.6],[181.7,1.5],[193.8,1.8]]){
    const at=(s,t)=>point(s,t,.043);
    builder.addQuad('plasterClean',at(mid-w,139.5),at(mid+w,139.5),at(mid+w,185.6),at(mid-w,185.6),
      [0,0],[.03,0],[.03,.39],[0,.39],[0,1,0],[.75,.85,.88],true);
  }
  // These patches are small and have shadows. Their function
  // and height above the roof cannot be inferred reliably.
  for(const [l,r,t,u] of [[109,116,39,47],[91.5,98.5,101,110],[167,176,93,98.4]]){
    const g=t<70?-h*12/70:h*12/69;
    const normal=[-tz*g,1,tx*g].map(x=>x/Math.hypot(g,1));
    const at=(s,t)=>point(s,t,(t<70?t*h/70:(139-t)*h/69)+.042);
    builder.addQuad('plasterClean',at(l,t),at(r,t),at(r,u),at(l,u),
      [0,0],[.09,0],[.09,.075],[0,.075],normal,[.047,.062,.071],true);
  }
}

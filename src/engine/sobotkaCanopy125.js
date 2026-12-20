import earcut from 'earcut';

// #6349. The cadastral outline misses the covered part of the south
// recess. Use the HRES edge of the roof only, leaving walls and their
// collisions where surveyed. The SE step is uncertain: the visible
// edge near u=310 would cut into the BU wall at u=322.7.
export function isCanopy125(b){
  return b.i===6349&&b.west==='bu/AD78A08A-6081-4084-AA0A-38CB57CC7354'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===10&&
    b.p[0][0]===-2540.68&&b.p[5][1]===-484.27;
}
// NW corner of GKÚ/NLC tile (-2558,-511), 36 m at 12 pixels per metre.
const tx=Math.cos(-.065),tz=Math.sin(-.065);
const pos=(u,v)=>[-2558+(49+tx*u-tz*v)/12,-511+(166+tz*u+tx*v)/12];
export function prepareCanopy125(b){
  if(!isCanopy125(b))return;
  b.rf.e=[[152,-57],[242,-57],[242,0],[347,0],[347,148],[326,148],
    [326,189],[152,189],[152,148],[0,148],[0,0],[152,0]].map(([u,v])=>pos(u,v)).reverse();
  b.orthoRoofRgb=[5249,5736,4485];
}

export function canopy125(b,builder,v,top,rise,key,rgb,slope){
  const y=top+.11,h=rise-.11;
  const point=(u,t,g)=>{
    const [x,z]=pos(u,t);
    return [x,y+g,z];
  };
  const A=point(75,68,h),B=point(235,68,h),C=point(277,68,h);
  const N=point(197,-16,40*h/68),T=point(197,40,40*h/68);
  const S=point(231,105,h);
  for(const face of [[0,1,N],[1,2,T,N],[2,3,C,B,A,10,11,T],[3,4,C],
    [4,5,B,C],[5,6,S,B],[6,7,S],[7,8,B,S],[8,9,A,B],[9,10,A],[11,0,N,T]]){
    slope(builder,key,face.map(k=>typeof k==='number'?v[k]:k),rgb);
  }
  // The eave now has twelve corners above ten wall corners. Close
  // the exposed underside as a ring, including the whole south recess.
  const q=[...b.rf.e,...b.p];
  const triangles=earcut(q.flat(),[b.rf.e.length]);
  const at=i=>[q[i][0],top,q[i][1]];
  for(let i=0;i<triangles.length;i+=3){
    const [a,c,d]=triangles.slice(i,i+3);
    builder.addTri('roofSoffit',at(a),at(c),at(d),[0,0],[1,0],[0,1],[0,-1,0]);
  }
  const g=12*h/80,n=[-tz*g,1,tx*g].map(x=>x/Math.hypot(1,g));
  const field=(u,t)=>point(u,t,h*(148-t)/80+.045);
  builder.addQuad('plasterClean',field(140.5,81),field(152.5,81),field(152.5,105),field(140.5,105),
    [0,0],[.10,0],[.10,.20],[0,.20],n,[.071,.106,.166],true);
}

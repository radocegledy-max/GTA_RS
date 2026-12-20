import {Vector3} from 'three';
import {rod} from './mastRod91.js';

// Okružná 98. SRF1 distinguishes two bands crossing over the crest.
// Each band is rendered as one cable. The scanner cannot resolve
// strand counts or fittings. Omit lower drops with uncertain ends.
// U runs between the posts. V is across the road in metres.
// [slope, intercept of V, quadratic coefficients of the world height].
const lines=[
  [-.00171,-.8391,.000833,.10367,9.9684],
  [-.00224,-.0426,.000986,.10195,9.9541]
];
const posts=[[-17.40,-.50,8.52],[16.33,-.46,12.04]];
const point=(u,v,y)=>[-1076.5261-.30494286*u-.95237065*v,y,924.94305+.95237065*u-.30494286*v];

export function okruznaSpan126(i,t){
  const [m,b,a,c,h]=lines[i],u=posts[0][0]+(posts[1][0]-posts[0][0])*t;
  return point(u,m*u+b,(a*u+c)*u+h);
}
export function hasOkruznaLine126(b){
  return b.i===1694&&b.c==='house'&&b.h===3.15&&b.p?.length===4&&
    b.p[0][0]===-1074.9&&b.p[0][1]===922.7&&b.p[3][0]===-1076.6&&b.p[3][1]===928;
}
export function nearOkruznaPost126(x,z){
  return posts.some(([u,v])=>{
    const [a,,c]=point(u,v,0);
    return Math.hypot(x-a,z-c)<1.5;
  });
}
export function addOkruznaLine126(builder,grid,dem){
  const metal=[.108,.109,.113];
  for(const [j,[u,v,top]] of posts.entries()){
    const [x,,z]=point(u,v,0),base=dem.heightAt(x,z)-.13;
    const ring=(y,r)=>Array.from({length:8},(_,k)=>[x+r*Math.cos(k*Math.PI/4),y,z+r*Math.sin(k*Math.PI/4)]);
    const foot=ring(base,.134),tip=ring(top,.101);
    grid.addPolygon(foot.map(([a,,c])=>[a,c]));
    for(let i=0;i<8;i++){
      const n=(i+1)%8,a=(i+.5)*Math.PI/4;
      builder.addQuad('streetPole',foot[i],foot[n],tip[n],tip[i],
        [0,0],[1,0],[1,1],[0,1],[Math.cos(a),0,Math.sin(a)]);
      builder.addTri('streetPole',tip[n],tip[i],[x,top,z],[0,0],[1,0],[.5,1],[0,1,0]);
    }
    const ends=lines.map((_,i)=>new Vector3(...okruznaSpan126(i,j)));
    const anchors=ends.map(p=>p.clone().setY(top-.31));
    rod(builder,...anchors,.075,metal);
    for(const [i,p] of ends.entries())rod(builder,anchors[i],p,.055,metal);
  }
  for(const i of [0,1]){
    let a=new Vector3(...okruznaSpan126(i,0));
    for(let j=1;j<=24;j++){
      const b=new Vector3(...okruznaSpan126(i,j/24));
      rod(builder,a,b,.023,metal);
      a=b;
    }
  }
}

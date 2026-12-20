import {localFacade47} from './retail47.js';

// Dobšinského 1095. Local axes follow edge 3 and its inward normal.
// In t_-4_7 the main corners end at 26.2–26.4 m. Above the deck the
// wall folds back at both ends and four intervening terraces. The two
// long coping lines end together at 29.88 m. A partial duplicate above
// 30 m repeats the north corner at a different registration.
const outline=[
  [.36,.34],[15.53,.34],[15.53,2.38],[18.57,2.38],[18.57,.34],
  [22.73,.34],[22.73,2.40],[25.77,2.40],[25.77,.34],[29.92,.34],
  [29.92,4.14],[32.01,4.14],[32.01,.34],[37.25,.34],[37.25,8.18],
  [33.51,8.18],[33.51,12.02],[13.49,12.02],[13.49,9.38],[11.89,9.38],
  [11.89,12.02],[3.12,12.02],[3.12,5.43],[.36,5.43]
];
// Aperture limits along U and height above the main roof. Restrict
// glazing to localized recesses. Sparse horizontal lines alone are
// inconclusive on the other fields, especially behind the setbacks.
const glass={
  0:[[12.54,13.34,.53,2.37]],
  4:[[19.64,20.56,.53,2.37]],
  16:[[27.30,29.34,.53,2.42],[23.10,25.20,.53,2.35],[19.65,21.79,.53,2.42],[15.95,17.92,1.10,2.42]],
  20:[[5.24,7.35,.53,2.42]]
};
const chalk=[.795,.794,.769],up=[0,1,0],down=[0,-1,0];

export function renderDob126(b,builder,base){
  if(b.i!==2377||b.p.length!==5)return;
  const [x,z]=b.p[3],[ex,ez]=b.p[4],L=Math.hypot(ex-x,ez-z);
  if(Math.abs(L-37.6)>.25)return;
  const tx=(ex-x)/L,tz=(ez-z)/L,H=3.95;
  const at=(u,v)=>[x+tx*u+tz*v,z+tz*u-tx*v];
  const shell={p:outline.map(([u,v])=>at(u,v))};
  for(const [i,[start]] of outline.entries()){
    const f=localFacade47(shell,i,builder,base);
    let cursor=0;
    for(const [a,c,y,t] of glass[i]??[]){
      const l=i<16?a-start:start-c,r=i<16?c-start:start-a;
      f.face(cursor,l,0,H,0,chalk);
      f.face(l,r,0,y,0,chalk);
      f.face(l,r,t,H,0,chalk);
      f.side(l,y,t,-.16,0,1,chalk);
      f.side(r,y,t,-.16,0,-1,chalk);
      f.slab(l,r,y,-.16,0,up,chalk);
      f.slab(l,r,t,-.16,0,down,chalk);
      f.face(l,r,y,t,-.16,undefined,'winGlassModern');
      cursor=r;
    }
    f.face(cursor,f.L,0,H,0,chalk);
  }
  // Each U section has a single continuous roof span. Splitting at
  // every crease keeps the open terraces clear of the upper roof.
  const cuts=[...new Set(outline.map(([u])=>u))].sort((a,b)=>a-b);
  for(let i=1;i<cuts.length;i++){
    const a=cuts[i-1],c=cuts[i],u=(a+c)/2;
    const [v,w]=outline.filter(([x],j)=>(x<u)!==(outline[(j+1)%outline.length][0]<u))
      .map(([,v])=>v).sort((a,b)=>a-b);
    const point=(u,v)=>{const [X,Z]=at(u,v);return [X,base+H,Z];};
    builder.addQuad('roofFlatWhite',point(a,v),point(c,v),point(c,w),point(a,w),
      [a/4,v/4],[c/4,v/4],[c/4,w/4],[a/4,w/4],up);
  }
}

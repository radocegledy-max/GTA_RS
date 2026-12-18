import {roofBox} from './rimava.js';

// Hlavné námestie 4497/16A, short bevel. The light masonry, dark right
// downpipe and timber panel follow photograph 2020_0. Pass 43 resolves
// the step levels and both reveals. The pipe section is approximate.
export function squarePortal80(b,builder,base,dem,grid){
  const [x,z]=b.p[0],[a,c]=b.p[1],L=Math.hypot(a-x,c-z);
  if(b.i!==2020||Math.abs(L-2.433)>.01)return;
  const dx=(a-x)/L,dz=(c-z)/L,frame={x,z,dx,dz};
  const at=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v];
  const landing=(dem?dem.surfaceAt(...at(1.24,0))-base:.058)+.48;
  const stone=[.258,.249,.239], marble=[.691,.674,.672],wood=[.163,.041,.025];
  const box=(l,r,s,t,d,f,tint,key='plasterClean')=>
    roofBox(builder,frame,(l+r)/2,(d+f)/2,base+s,base+t,r-l,f-d,key,tint);
  const lo=.285,hi=2.19,scale=b.h/8.78;
  box(lo,hi,-.37,landing-.32,.336,.652,stone);
  box(lo,hi,-.39,landing-.16,.045,.346,stone);
  box(lo,hi,-.41,landing,-.346,.058,stone);
  grid?.addPolygon?.([at(lo,0),at(hi,0),at(hi,.652),at(lo,.652)]);
  box(.54,1.94,landing,landing+.785,-.279,-.245,wood);
  box(.54,1.94,2.50*scale,2.78*scale,-.314,-.246,wood);
  for(const u of [.894,1.586])box(u-.025,u+.025,landing+.75,2.56*scale,-.35,-.264,wood);
  for(const u of [.485,1.995])box(u-.055,u+.055,landing,2.825*scale,-.008,.065,marble);
  for(const u of [.721,1.699])box(u-.045,u+.045,5.46*scale,6.886*scale,-.007,.065,marble);
  box(.062,2.193,5.145*scale,5.243*scale,-.011,.092,marble);
  box(.073,2.177,7.83*scale,7.96*scale,-.012,.11,marble);
  box(2.225,2.328,.094,8.19*scale,-.019,.098,[.145,.073,.06],'anthraciteMetal');
}

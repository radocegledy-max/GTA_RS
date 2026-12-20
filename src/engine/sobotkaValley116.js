// #6306, GKÚ/NLC Ortofoto_hres. The long ridge continues south past
// the junction and has a clipped end at each eave. One uninterrupted
// dark rectangle sits below the short ridge. Neither internal divisions
// nor mounting heights can be resolved.
export function isValley116(b) {
  return b.i===6306&&b.west==='bu/90D26ABB-488A-4A9B-B7DD-34968E35C8E2'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.rf.e?.length===6&&b.rf.e[0][0]===-2304.786&&
    b.p[0][0]===-2304.55&&b.p[0][1]===-371.74;
}

export function valley116(builder,v,key,rgb,slope) {
  const [x,y,z]=v[2],dx=v[1][0]-x,dz=v[1][2]-z,span=Math.hypot(dx,dz);
  const tx=dx/span,tz=dz/span,h=v[9][1]-y;
  // Local HRES coordinates at 12 px/m. Keep the BU cornice and the
  // current estimate of the peak. Split the exact eave edges at the hips.
  const point=(s,t,dy)=>[x+(tx*(s+28.9)-tz*(t-140.5))/12,y+dy,z+(tz*(s+28.9)+tx*(t-140.5))/12];
  const cut=(i,j,f)=>v[i].map((r,k)=>r+f*(v[j][k]-r));
  const nw=cut(5,0,.276),ne=cut(5,0,.636),sw=cut(2,1,.193),se=cut(2,1,.394);
  const a=point(50,19,h),b=point(50,81,h),c=point(50,117,h),d=point(-13,81,h);
  for(const face of [[v[0],v[1],se,c,b,a,ne],[ne,nw,a],[v[5],v[4],b,a,nw],
    [v[4],v[3],d,b],[v[3],v[2],d],[v[2],sw,b,d],[sw,se,c],[c,b,sw]])
    slope(builder,key,face,rgb);
  const grad=h*12/59.5;
  const panel=(s,t)=>point(s,t,grad*(140.5-t)/12+.045);
  builder.addQuad('plasterClean',panel(-12.4,89.5),panel(22.7,89.5),panel(22.7,109.2),panel(-12.4,109.2),
    [0,0],[.22,0],[.22,.13],[0,.13],[-tz*grad,1,tx*grad].map(q=>q/Math.hypot(1,grad)),[.165,.178,.204],true);
}

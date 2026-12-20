// Sobôtka #6226. The Ortofoto_hres image shows a continuous south
// slope across the stepped grid of fourteen bright-edged fields.
// The previous skeleton passed a hip through the middle of that grid.
export function isSouth114(b) {
  return b.i===6226&&b.west==='bu/65D656D3-EEB8-4B88-91C7-9AD3EBBA5398'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.rf.e?.length===16&&b.rf.e[0][0]===-2362.433&&
    b.p[0][0]===-2362.05&&b.p[0][1]===-449.57;
}

export function south114(builder,v,faces,key,rgb,slope) {
  const [x,y,z]=v[9],dx=v[8][0]-x,dz=v[8][2]-z;
  const tx=dx/Math.hypot(dx,dz),tz=dz/Math.hypot(dx,dz);
  const grad=(v[29][1]-y)/((v[29][0]-x)*tz-(v[29][2]-z)*tx);
  // Local pixels, eastward from the west end of the south eave.
  const point=(s,t,h=0)=>[x+(tx*s-tz*t)/12,y-grad*t/12+h,z+(tz*s+tx*t)/12];
  const a=point(76,-87),b=point(108.5,-87);
  for(const face of [...faces.slice(0,5),[5,6,29],[6,7,b,a,29],[7,8,b],
    [8,9,26,27,28,29,a,b],[9,10,26],[10,11,16,17,26],...faces.slice(11)]){
    slope(builder,key,face.map(t=>typeof t==='number'?v[t]:t),rgb);
  }
  const normal=[-tz*grad,1,tx*grad].map(q=>q/Math.hypot(1,grad));
  const rect=(l,t,w,h,offset,col)=>{
    builder.addQuad('plasterClean',point(l,t,offset),point(l+w,t,offset),
      point(l+w,t+h,offset),point(l,t+h,offset),
      [0,0],[.16,0],[.16,.19],[0,.19],normal,col,true);
  };
  for(let row=0;row<4;row++)for(let j=0;j<(row<2?3:4);j++){
    const l=66.8+j*12.85,t=-77.5+row*12.8;
    rect(l,t,12.77,12.72,.04,[.71,.78,.81]);
    rect(l+1.6,t+1.6,9.57,9.52,.06,[.105,.157,.18]);
  }
  // Two rectangular areas west of the bank. Their function and the
  // height of any frames are not distinguishable at this resolution.
  rect(29.1,-78,9,17.8,.048,[.20,.31,.36]);
  rect(48.9,-78,10.6,17.5,.048,[.87,.91,.94]);
}

// Súpisné číslo 4597, building 3666. Coordinates along roof edge 1
// measured from the minima of the rotated cadastral polygon. A gable
// faces the yard, opposite the single hip over the two recessed bays.
// Run 46 measures 0.305 and 0.312 m/m on the two long pitches. Two
// other runs independently see 0.306 and 0.307 m/m on the west slope.
// SRF1 and the GKÚ/NLC orthophoto show a roof larger than the walls.
const u=5.74,v=5.72,top=7.17,span=6.74,front=-.60,back=11.80;
const pitch=.31,eave=5.02,drop=span*pitch,rim=top-drop,hip=drop/(v-front);
export const roof4597=[4,1,eave,'roofSlate','e2dedd',[[
  [pitch,0,top-eave-u*pitch],[-pitch,0,top-eave+u*pitch],
  [0,hip,rim-eave-front*hip]
]]];

export function draw4597(builder,b,yTop,key,color){
  const {x,z,tx,tz,outer}=b.publicRoof52;
  const u0=Math.min(...outer.map(p=>p[0])),v0=Math.max(...outer.map(p=>p[1]));
  const point=(U,V,h)=>[x+tx*(U+u0)+tz*(v0-V),yTop+h-eave,z+tz*(U+u0)-tx*(v0-V)];
  const low=u-span,high=u+span;
  const p=[point(low,front,rim),point(low,back,rim),point(u,back,top),
    point(high,back,rim),point(high,front,rim),point(u,v,top)];
  // The return of the folded sheet is estimated at 14 cm. Keep the
  // underside separate so that the overhang is closed from street level.
  const underside=p.map(([x,y,z])=>[x,y-.14,z]);
  const uv=([x,,z])=>[(x-p[0][0])/3.2,(z-p[0][2])/3.2];
  for(const [a,c,d] of [[0,1,2],[0,2,5],[2,3,4],[2,4,5],[0,5,4]]){
    const map=[uv(p[a]),uv(p[c]),uv(p[d])];
    builder.addTri(key,p[a],p[c],p[d],...map,[0,1,0],color,true);
    builder.addTri('trimWhite',underside[a],underside[c],underside[d],...map,
      [0,-1,0],[.67,.67,.67],true);
  }
  for(let i=0;i<5;i++){
    const j=(i+1)%5;
    const dx=p[j][0]-p[i][0],dz=p[j][2]-p[i][2],len=Math.hypot(dx,dz);
    builder.addQuad('plasterClean',underside[i],underside[j],p[j],p[i],
      [0,0],[len/4,0],[len/4,.04],[0,.04],[-dz/len,0,dx/len],[.18,.21,.23]);
  }
}

// #6154. The light/shade edges meet on an east-west line, broken by
// three successive hips to the south. The BU outline already picks up
// their stepped eaves. Keep the existing small north-east roof.
export function isSteps122(b){
  return b.i===6154&&b.west==='bu/3CE7DC3A-AD58-491B-BD74-F175FC74317F'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.rf.e?.length===15&&b.p.length===15&&
    b.p[0][0]===-2590.26&&b.p[14][1]===-375.32;
}
export function steps122(builder,v,faces,key,rgb,slope){
  const [x,y,z]=v[10],dx=v[9][0]-x,dz=v[9][2]-z;
  const span=Math.hypot(dx,dz),tx=dx/span,tz=dz/span;
  const depth=([s,,t])=>(s-x)*tz-(t-z)*tx;
  const extent=depth(v[12]);
  // Local aerial coordinates. Register the north ridge to the full
  // span and the south field to its own shortened eave.
  const at=(s,t,g)=>{
    const u=s*span/165,d=(223-t)*extent/223;
    return [x+tx*u+tz*d,y+g,z+tz*u-tx*d];
  };
  const h=v[27][1]-y,l=v[25][1]-y;
  const A=at(85,77,h),B=at(119,77,h),C=at(136,77,h);
  const F=at(117,107,h),G=at(105,130,l),H=at(105,156,l);
  const sw=at(36,223,0),nw=at(36,223*(1-depth(v[11])/extent),0);
  slope(builder,'roofFlatWhite',[v[10],v[11],nw,sw],[1.120,1.130,1.187]);
  for(const face of [...faces.slice(0,4),[4,5,C,16],[5,6,B,C],[6,7,G,F,B],
    [7,8,G],[8,9,H,G],[9,sw,H],[sw,nw,G,H],[nw,11,A,B,F,G],[11,12,A],
    [12,13,15,16,C,B,A],...faces.slice(13)]){
    slope(builder,key,face.map(k=>typeof k==='number'?v[k]:k),rgb);
  }
  // One uninterrupted field. The small variations inside it do not
  // establish a count of individual modules or their function.
  const grade=l/depth(H);
  const normal=[-tz*grade,1,tx*grade].map(t=>t/Math.hypot(1,grade));
  const point=(s,t,r)=>at(s,t,grade*(223-t)*extent/223+r);
  builder.addQuad('plasterClean',point(87.8,182.3,.045),point(114.9,182.3,.045),
    point(114.9,205.6,.045),point(86.4,205.6,.045),
    [0,0],[.22,0],[.22,.19],[0,.19],normal,[.37,.42,.49],true);
}

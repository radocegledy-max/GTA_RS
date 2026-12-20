import earcut from 'earcut';

// #6250. The west hip remains continuous above the small BU recess.
// Both aerials show a dark bank where a generated ridge used to be.
// Keep the east return and the BU wall ring independent of the eaves.
export function isPorch117(b){
  return b.i===6250&&b.west==='bu/74B90D99-7DD4-4350-9A93-30645078BC19'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===10&&b.p[0][0]===-2199.71&&
    b.p[9][1]===-478.13&&b.p[5][0]===-2183.04;
}
export function preparePorch117(b){
  if(!isPorch117(b))return;
  const [a]=b.p,[d,e]=b.p[4],[f,g]=b.p[5];
  const line=([x,z])=>(x-d)*(g-e)-(z-e)*(f-d);
  const fraction=line(a)/(line(a)-line(b.p[9]));
  const tip=a.map((t,k)=>t+(b.p[9][k]-t)*fraction);
  b.rf.e=[tip,...b.p.slice(5)];
  b.orthoRoofRgb=[1080,2341,2999];
}

export function porch117(b,builder,v,key,rgb,slope){
  // The shortened eave ring shifts ridge indices by four.
  for(const face of [[0,1,12,13],[1,2,9,12],[2,3,8,9],[3,4,8],
    [4,5,13,12,9,8],[5,0,13]])slope(builder,key,face.map(t=>v[t]),rgb);
  const [x,y,z]=v[0],outline=[...b.p.slice(0,5),b.rf.e[0]];
  const under=outline.map(([a,c])=>[a,y,c]);
  const triangles=earcut(outline.flat());
  for(let i=0;i<triangles.length;i+=3){
    const [a,c,d]=triangles.slice(i,i+3);
    builder.addTri('roofSoffit',under[a],under[c],under[d],[0,0],[1,0],[0,1],[0,-1,0]);
  }
  // HRES 12 px/m. Register to the west end of the central ridge.
  const [a,h,c]=v[13],dx=v[5][0]-x,dz=v[5][2]-z;
  const tx=dz/Math.hypot(dx,dz),tz=-dx/Math.hypot(dx,dz);
  const gradient=(h-y)/((a-x)*tx+(c-z)*tz);
  const normal=[-tx*gradient,1,-tz*gradient].map(r=>r/Math.hypot(1,gradient));
  const point=(s,t)=>[a+(tx*s-tz*t)/12,h+s*gradient/12+.045,c+(tz*s+tx*t)/12];
  for(const [l,r] of [[-24.2,.7],[2.5,27.8]]){
    builder.addQuad('plasterClean',point(-60.5,l),point(-41.1,l),point(-41.1,r),point(-60.5,r),
      [0,0],[.16,0],[.16,.22],[0,.22],normal,[.091,.139,.209],true);
  }
}

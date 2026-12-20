import {Color} from 'three';

// #6223. Two changes across the roof at u≈98 are visible in HRES:
// the west run ends and a second hip starts. Keep both hips on the
// existing BU roof outline and retain the original estimated peak.
export function isHips128(b){
  return b.i===6223&&b.west==='bu/64804967-42F8-4495-A61E-9ECED06BC376'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===12&&b.rf.e?.length===12&&
    b.p[0][0]===-2264.25&&b.rf.e[11][1]===-356.8;
}
export function hips128(b,builder,v,top,rise,key,rgb,slope){
  const [x,y,z]=v[10],dx=v[11][0]-x,dz=v[11][2]-z;
  const length=Math.hypot(dx,dz),tx=dx/length,tz=dz/length;
  const along=([a,,c])=>(a-x)*tx+(c-z)*tz;
  const depth=([a,,c])=>(c-z)*tx-(a-x)*tz;
  const width=along(v[3])/263,size=depth(v[9])/117;
  const pos=(u,t,g)=>[x+tx*u*width-tz*t*size,y+g,z+tz*u*width+tx*t*size];
  const edge=(a,c)=>{
    const f=(98.3*width-along(v[a]))/(along(v[c])-along(v[a]));
    return v[a].map((p,i)=>p+f*(v[c][i]-p));
  };
  const n=edge(10,11),s=edge(9,8);
  const h=top+rise-y;
  const U=pos(55.8,57,h),V=pos(98.3,57,h);
  const west=[1.228,2.598,3.374];
  slope(builder,key,[v[9],v[10],U],west);
  slope(builder,key,[v[10],n,V,U],west);
  slope(builder,key,[s,v[9],U,V],west);
  builder.addTri('plasterClean',n,s,V,[0,0],[.8,0],[.4,.4],[tx,0,tz],new Color(b.x).toArray(),true);

  const A=pos(150.7,56,h),B=pos(203.5,56,h);
  const L=pos(168.2,16.7,h*34/56),R=pos(168.2,34,h*34/56);
  const P=pos(168.6,70.4,h*46.6/61),Q=pos(168.6,95.3,h*46.6/61);
  for(const face of [[n,11,R,2,3,B,A],[n,A,s],[0,1,L],[1,2,R,L],
    [11,0,L,R],[3,4,B],[4,5,P,8,s,A,B],[5,6,Q,P],[6,7,Q],[7,8,P,Q]]){
    slope(builder,key,face.map(k=>typeof k==='number'?v[k]:k),rgb);
  }

  // Distinct dark surfaces under a common upper edge.
  const g=h/(60*size);
  const normal=[-tz*g,1,tx*g].map(x=>x/Math.hypot(g,1));
  for(const [a,c] of [[56.6,74.9],[78.4,96.9]]){
    const at=(u,t)=>pos(u,t,h*(117-t)/60+.045);
    builder.addQuad('plasterClean',at(a,73.2),at(c,73.2),at(c,94.8),at(a,94.8),
      [0,0],[.14,0],[.14,.19],[0,.19],normal,[.096,.116,.153],true);
  }
}

import {Color} from 'three';

// #6426. One continuous western plane. The bright triplet is on
// the south hip, not across the extra ridges of the BU skeleton.
export function isFields126(b){
  return b.i===6426&&b.west==='bu/DE5EC2B1-0BF0-419F-A404-4419FDAEC4E5'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===10&&b.rf.e?.length===10&&
    b.p[0][0]===-2425.72&&b.rf.e[9][1]===-465.565;
}
export function fields126(b,builder,v,top,rise,key,rgb,slope){
  const [x,y,z]=v[0],dx=v[1][0]-x,dz=v[1][2]-z;
  const length=Math.hypot(dx,dz),tx=dx/length,tz=dz/length;
  const along=([s,,t])=>(s-x)*tx+(t-z)*tz;
  const depth=([s,,t])=>(t-z)*tx-(s-x)*tz;
  const width=length/143,size=depth(v[6])/192,h=top+rise-y;
  const point=(s,t,g)=>[x+tx*width*s-tz*size*t,y+g,z+tz*width*s+tx*size*t];
  const shift=(q,g)=>[q[0],y+g,q[2]];
  const start=along(v[7]);
  const grade=h/(75*width-start);
  const west=u=>grade*(width*u-start);
  const level=west(0),upper=h-level;
  const N=point(75,68,h),S=point(75,112,h);
  const lift=level+upper*28/68;
  const A=point(115,98,lift);
  const F=shift(v[3].map((p,i)=>(p+v[4][i])/2),lift);
  const w=-start/(along(v[6])-start);
  const J=shift(v[7].map((p,i)=>p+w*(v[6][i]-p)),level);
  const e=v.slice(0,10).map((q,i)=>i===7||i===8?q:shift(q,level));
  for(const face of [[0,1,N],[1,2,A,5,6,S,N],[2,3,F,A],[4,5,A,F],
    [6,J,S],[7,8,9,0,N,S,J]]){
    slope(builder,key,face.map(k=>typeof k==='number'?e[k]:k),rgb);
  }
  // Estimate the varying eave heights from the plane extending
  // over the west wing. Keep the original overall height.
  const paint=new Color(b.x).toArray();
  const wall=(p,q,r,n)=>builder.addTri('plasterClean',p,q,r,
    [0,0],[.5,0],[.25,.25],n,paint,true);
  wall(e[3],e[4],F,[tx,0,tz]);
  const chain=[...e.slice(0,7),J,...e.slice(7)];
  for(const [j,p] of chain.entries()){
    const q=chain[(j+1)%chain.length];
    const len=Math.hypot(q[0]-p[0],q[2]-p[2]);
    const n=[(q[2]-p[2])/len,0,(p[0]-q[0])/len];
    if(p[1]>y)wall(p,shift(p,0),q,n);
    if(q[1]>y)wall(shift(p,0),shift(q,0),q,n);
  }
  const field=(l,r,t,u,face,offset,col)=>{
    const north=face==='N',side=face==='W',g=north?-upper/(68*size):upper/(80*size);
    const dir=side?[-tx*grade,1,-tz*grade]:[-tz*g,1,tx*g];
    const normal=dir.map(a=>a/Math.hypot(...dir));
    const at=(s,t)=>point(s,t,(side?west(s):level+upper*(north?t/68:(192-t)/80))+offset);
    builder.addQuad('plasterClean',at(l,t),at(r,t),at(r,u),at(l,u),
      [0,0],[.2,0],[.2,.2],[0,.2],normal,col,true);
  };
  field(52,92,149.5,175.7,'S',.038,[.19,.175,.176]);
  for(const l of [54,67,80])field(l,l+11,152.6,175,'S',.058,[.53,.61,.65]);
  const light=[.83,.94,.99];
  field(63,72,29,39,'N',.042,light);
  for(const t of [62,118])field(32,43,t,t+8.8,'W',.042,light);
  field(16,26,102.3,112,'W',.042,light);
  field(14,25,115,121,'W',.042,[.74,.81,.81]);
}

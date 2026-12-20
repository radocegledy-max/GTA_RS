import {Color} from 'three';

// #6245. The full ridge runs across the rectangular body, without
// a turn or valley at either of the two short projections.
export function isSlate132(b){
  return b.i===6245&&b.west==='bu/71525E21-8B86-4A58-8B4C-530C3064125D'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===12&&b.rf.e?.length===12&&
    b.p[0][0]===-2321.32&&b.rf.e[11][1]===-433.653;
}
export function slate132(b,builder,v,top,rise,key,rgb,slope){
  const y=v[10][1],h=top+rise-y;
  const mix=(p,q,t)=>p.map((x,j)=>x+(q[j]-x)*t);
  const height=t=>h*Math.min(t/94,(160-t)/66);
  const point=(s,t,g=0)=>{
    const a=mix(v[10],v[3],s/128),c=mix(v[9],v[8],s/128);
    const [x,,z]=mix(a,c,t/160);
    return [x,y+height(t)+g,z];
  };
  // Split the east verge at both joins with the low cover, including
  // the millimetric offsets of the survey vertices from a straight line.
  const length=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
  const station=p=>160*length(p,v[3])/length(v[8],v[3]);
  const raise=(p,t)=>[p[0],y+height(t),p[2]];
  const W=point(0,94),l=station(v[4]),r=station(v[7]);
  const L=raise(v[4],l),R=raise(v[7],r),E=raise(mix(v[4],v[7],(94-l)/(r-l)),94);
  slope(builder,key,[W,E,L,v[3],v[2],v[11],v[10]],rgb);
  slope(builder,key,[E,W,v[9],v[8],R],rgb);
  // Only the limits of the two lower covers are resolved reliably.
  slope(builder,'roofFlatWhite',[v[0],v[1],v[2],v[11]],[.17,.23,.27]);
  slope(builder,'roofFlatWhite',[v[4],v[5],v[6],v[7]],[.75,.79,.78]);
  const paint=new Color(b.x).toArray();
  const wall=(p,q,peak)=>{
    const east=p!==v[9],a=east?v[3]:v[9],b=east?v[8]:v[10];
    const dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz);
    const uv=t=>[length(t,a)/5,(t[1]-y)/5];
    builder.addTri('plasterClean',p,q,peak,uv(p),uv(q),uv(peak),
      [dz/len,0,-dx/len],paint,true);
  };
  wall(v[9],v[10],W);
  wall(v[3],v[4],L);
  wall(v[4],v[7],E);
  wall(v[4],E,L);
  wall(v[7],R,E);
  wall(v[7],v[8],R);
  const field=(l,r,t,u,offset,col)=>{
    const a=point(l,t,offset),c=point(r,t,offset),d=point(r,u,offset),e=point(l,u,offset);
    const dx=c[0]-a[0],dz=c[2]-a[2],length=Math.hypot(dx,dz);
    const g=(a[1]-e[1])*length/(dx*(e[2]-a[2])-dz*(e[0]-a[0]));
    const normal=[-dz*g/length,1,dx*g/length].map(k=>k/Math.hypot(1,g));
    builder.addQuad('plasterClean',a,c,d,e,[0,0],[.1,0],[.1,.12],[0,.12],normal,col,true);
  };
  for(const s of [32,96]){
    field(s-4.4,s+4.4,47.5,52.4,.036,[.84,.93,.97]);
    field(s-4.9,s+6,135,150.5,.034,[.36,.51,.61]);
    field(s-2,s+3.4,137.4,142.8,.054,[.059,.11,.14]);
  }
  field(55,72,38.5,46,.043,[.72,.72,.64]);
  field(103,120,14,32,.041,[.027,.049,.062]);
  field(100,126,9.3,12.2,.04,[.32,.42,.45]);
}

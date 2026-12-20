import {Color} from 'three';
import earcut from 'earcut';

// #6241. The HRES tile shows the transverse ridge from the west end
// to the hip at u≈188 and a separate south dormer flanked by two
// pairs of dark fields. Retain the BU walls and overall roof height.
export function isDormer129(b){
  return b.i===6241&&b.west==='bu/6DED1743-44C4-4EBE-A7AA-263A704EB34C'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===12&&b.rf.e?.length===12&&
    b.p[0][0]===-2287.01&&b.rf.e[11][1]===-422.718;
}
export function dormer129(b,builder,v,top,rise,key,rgb,slope){
  const [x,y,z]=v[3],dx=v[4][0]-x,dz=v[4][2]-z;
  const length=Math.hypot(dx,dz),tx=dx/length,tz=dz/length;
  const along=([a,,c])=>(a-x)*tx+(c-z)*tz;
  const depth=([a,,c])=>(c-z)*tx-(a-x)*tz;
  const start=along(v[1]),width=(length-start)/238,size=depth(v[10])/175,h=top+rise-y;
  const U=q=>(along(q)-start)/width,V=q=>depth(q)/size-26;
  const at=(s,t,g)=>{
    const u=start+s*width,d=(26+t)*size;
    return [x+tx*u-tz*d,y+g,z+tz*u+tx*d];
  };
  const n=t=>h*(26+t)/94,m=t=>h*(149-t)/81;
  const north=(s,t)=>at(s,t,n(t)),south=(s,t)=>at(s,t,m(t));
  const move=(q,g)=>[q[0],y+g,q[2]];
  const cut=(a,b,f,t)=>{
    const k=(t-f(a))/(f(b)-f(a));
    return a.map((p,j)=>p+k*(b[j]-p));
  };
  const W=move(cut(v[0],v[1],V,68),h),E=north(188,68);
  const e=v.slice(0,12).map((q,i)=>{
    if(i===1||i===2)return move(q,n(V(q)));
    if(i===0||i>=8)return move(q,Math.max(0,m(V(q))));
    return q;
  });
  const paint=new Color(b.x).toArray();
  const wall=(p,q,r,n)=>builder.addTri('plasterClean',p,q,r,[0,0],[.5,0],[.25,.25],n,paint,true);
  // North returns and west dormer. Each joint is on the adjacent
  // slope. The rise at the front of each return is an estimate.
  const a=move(cut(v[1],v[2],U,7),n(4.7)),c=move(cut(v[1],v[2],U,37),n(5.1));
  const d=north(22,42),f=move(cut(v[1],v[2],U,22),n(42));
  const S=north(94,59),G=at(94,-26,n(59));
  const A=north(136,-26),B=north(153,-26);
  const L=north(136,20),R=north(153,20);
  const C=north(180,45),J=at(180,18,n(45)),H=at(206,24,n(24)),D=north(206,50);
  for(const face of [[E,W,e[1],a,d,c,e[2],S,L,R,C,D],
    [d,f,a],[d,f,c],[G,S,e[2],e[3]],[G,S,L,A],[A,B,R,L],
    [B,e[4],J],[C,J,B,R],[e[4],e[5],D,H,J],[J,H,C],[C,H,D],
    [e[6],e[7],e[8],E,D,e[5]]]){
    slope(builder,key,face,rgb);
  }
  wall(a,c,f,[tz,0,-tx]);
  wall(e[3],A,G,[tz,0,-tx]);

  // Cut the south dormer out of its parent slope before triangulation.
  const l=south(73,137),r=south(171,137);
  const tail=south(122,85),front=at(122,137,m(85));
  const points=[W,E,e[8],e[9],e[10],e[11],e[0],l,r,tail];
  const triangles=earcut(points.flatMap(([x,,z])=>[x,z]),[7]);
  const uv=p=>[along(p)/3.2,Math.hypot(depth(p)-94*size,p[1]-y-h)/3.2];
  for(let i=0;i<triangles.length;i+=3){
    const [a,c,d]=triangles.slice(i,i+3).map(k=>points[k]);
    builder.addTri(key,a,c,d,uv(a),uv(c),uv(d),[0,1,0],rgb,true);
  }
  slope(builder,key,[tail,front,l],rgb);
  slope(builder,key,[tail,front,r],rgb);
  wall(l,r,front,[-tz,0,tx]);
  const chain=[e[7],e[8],e[9],e[10],e[11],e[0],W,e[1],a,c,e[2],e[3]];
  for(let j=1;j<chain.length;j++){
    const p=chain[j-1],q=chain[j];
    const len=Math.hypot(q[0]-p[0],q[2]-p[2]);
    const n=[(q[2]-p[2])/len,0,(p[0]-q[0])/len];
    if(p[1]>y+.000001)wall(p,move(p,0),q,n);
    if(q[1]>y+.000001)wall(move(p,0),move(q,0),q,n);
  }
  const field=(l,r,t,u,offset,col)=>{
    const g=t<68?-h/(94*size):h/(81*size);
    const normal=[-tz*g,1,tx*g].map(x=>x/Math.hypot(g,1));
    const atField=(s,t)=>at(s,t,(t<68?n(t):m(t))+offset);
    builder.addQuad('plasterClean',atField(l,t),atField(r,t),atField(r,u),atField(l,u),
      [0,0],[.2,0],[.2,.2],[0,.2],normal,col,true);
  };
  const light=[.75,.87,.94],dark=[.038,.077,.124];
  field(139.7,151.6,-19.7,18.9,.038,[.57,.72,.82]);
  field(62.1,100.8,74.9,78.8,.038,light);
  field(65.6,79.7,79,95.7,.038,dark);
  field(83.2,100.7,79,95.7,.038,dark);
  field(145.5,184.1,76.1,80.2,.038,light);
  field(149.2,163.6,80.6,97.8,.038,dark);
  field(168.6,183.3,80.6,97.8,.038,dark);
  field(175.8,186,111,126,.038,[.41,.56,.64]);
}

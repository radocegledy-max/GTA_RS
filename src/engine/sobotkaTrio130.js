import {Color} from 'three';
import earcut from 'earcut';

// #6233. A long ridge and three short gables face south. The
// flanking pair starts closer to the crest than the central one.
export function isTrio130(b){
  return b.i===6233&&b.west==='bu/69CDD8CB-947D-4D4A-9228-AF29D86FB348'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===10&&b.rf.e?.length===10&&
    b.p[0][0]===-2350.37&&b.rf.e[9][1]===-586.381;
}
export function trio130(b,builder,v,top,rise,key,rgb,slope){
  const [x,y,z]=v[1],dx=v[2][0]-x,dz=v[2][2]-z;
  const length=Math.hypot(dx,dz),tx=dx/length,tz=dz/length;
  const along=([a,,c])=>(a-x)*tx+(c-z)*tz;
  const depth=([a,,c])=>(c-z)*tx-(a-x)*tz;
  const width=along(v[4])/163,size=depth(v[0])/187,h=top+rise-y;
  const U=q=>along(q)/width,V=q=>depth(q)/size-33;
  const pos=(u,t,g)=>[x+tx*u*width-tz*(t+33)*size,y+g,z+tz*u*width+tx*(t+33)*size];
  const north=t=>h*(t+33)/100.5,south=t=>.55+(h-.55)*(154-t)/86.5;
  const at=(s,t)=>pos(s,t,south(t));
  const move=(q,g)=>[q[0],y+g,q[2]];
  const cut=(a,b,f,t)=>{
    const k=(t-f(a))/(f(b)-f(a));
    return a.map((p,j)=>p+k*(b[j]-p));
  };
  const border=(a,c,t)=>move(cut(a,c,V,t),t<67.5?north(t):south(t));
  const A=at(21.3,67.5),B=at(135.2,67.5);
  const W=border(v[1],v[0],42),X=border(v[1],v[0],94);
  const D=border(v[4],v[5],42),E=border(v[4],v[5],94);
  const e=v.slice(0,10).map((q,i)=>{
    if(i===3||i===4)return move(q,north(V(q)));
    if(i===0||i===5||i===9)return move(q,south(V(q)));
    return q;
  });
  const paint=new Color(b.x).toArray();
  const wall=(p,q,r,n)=>builder.addTri('plasterClean',p,q,r,[0,0],[.5,0],[.25,.25],n,paint,true);
  slope(builder,key,[B,A,W,e[1],e[2],e[3],e[4],D],rgb);
  slope(builder,key,[W,X,A],rgb);
  slope(builder,key,[D,E,B],rgb);

  // The radial southeast cover is clipped to the BU contour.
  // Its height and short joins below the larger roof are estimates.
  const H=at(157,145),K=at(157,154);
  const edge=cut(v[7],v[8],U,157);
  const fan=[v[5],cut(v[5],v[6],U,179),v[6],cut(v[6],v[7],V,131),
    v[7],edge,K];
  slope(builder,key,[edge,v[8],e[9],K],rgb);
  for(let i=1;i<fan.length;i++)slope(builder,key,[fan[i-1],fan[i],H],rgb);
  wall(e[5],v[5],H,[tx,0,tz]);
  const chain=[e[8],e[9],e[0],X,W,e[1],e[2],e[3],e[4],D,E,e[5]];
  for(let i=1;i<chain.length;i++){
    const p=chain[i-1],q=chain[i];
    const len=Math.hypot(q[0]-p[0],q[2]-p[2]);
    const n=[(q[2]-p[2])/len,0,(p[0]-q[0])/len];
    if(p[1]>y+.000001)wall(p,move(p,0),q,n);
    if(q[1]>y+.000001)wall(move(p,0),move(q,0),q,n);
  }

  const points=[A,B,E,e[5],H,K,e[9],e[0],X],holes=[];
  function dormer(l,u,r,t,d){
    const p=at(l,d),q=at(r,d),tail=at(u,t),front=pos(u,d,south(t));
    holes.push(points.length);
    points.push(p,q,tail);
    slope(builder,key,[tail,front,p],rgb);
    slope(builder,key,[tail,front,q],rgb);
    wall(p,q,front,[-tz,0,tx]);
  }
  dormer(8,29.4,49,77.4,138);
  dormer(53,71,89,101.5,152.6);
  dormer(93,115.5,128,78,138.6);
  const triangles=earcut(points.flatMap(([x,,z])=>[x,z]),holes);
  const uv=p=>[along(p)/3.2,Math.hypot(depth(p)-100.5*size,p[1]-y-h)/3.2];
  for(let i=0;i<triangles.length;i+=3){
    const [a,c,d]=triangles.slice(i,i+3).map(k=>points[k]);
    builder.addTri(key,a,c,d,uv(a),uv(c),uv(d),[0,1,0],rgb,true);
  }
  const field=(l,r,t,u,col)=>{
    const g=t<67.5?-h/(100.5*size):(h-.55)/(86.5*size);
    const normal=[-tz*g,1,tx*g].map(x=>x/Math.hypot(g,1));
    const corner=(s,v)=>pos(s,v,(v<67.5?north(v):south(v))+.042);
    builder.addQuad('plasterClean',corner(l,t),corner(r,t),corner(r,u),corner(l,u),
      [0,0],[.14,0],[.14,.2],[0,.2],normal,col,true);
  };
  const light=[.80,.93,.97];
  field(32,40.5,13,24,light);
  field(75.4,84.1,12.4,22.7,light);
  field(68.9,82,85.5,98,light);
  field(129,155.1,125.3,130.9,light);
  field(129.5,153.8,131.4,149,[.045,.065,.093]);
}

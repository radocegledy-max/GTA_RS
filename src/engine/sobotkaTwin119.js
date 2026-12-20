import earcut from 'earcut';
import {Color} from 'three';

// #6249. GKÚ/NLC HRES shows one long transverse ridge, a dormer
// and two flanking fields on the north. The south pair fits within
// the shared lower slope, clear of the hip and the projecting wing.
export function isTwin119(b){
  return b.i===6249&&b.west==='bu/736A06AF-223E-4668-B6E1-D613D351CD65'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.rf.e?.length===16&&b.rf.e[0][0]===-2448.377&&
    b.p[0][0]===-2448.02&&b.p[15][1]===-310.75;
}

export function twin119(b,builder,v,top,rise,key,rgb,slope){
  const [x,y,z]=v[15],dx=v[8][0]-x,dz=v[8][2]-z;
  const tx=dx/Math.hypot(dx,dz),tz=dz/Math.hypot(dx,dz),h=top+rise-y;
  const point=(s,t,g)=>[x+(tx*s-tz*t)/12,y+g,z+(tz*s+tx*t)/12];
  const depth=([s,,t])=>12*((t-z)*tx-(s-x)*tz);
  const W=point(22,56,h),E=point(117,56,h);
  const L=point(43,56,h),R=point(99,56,h),C=point(80.5,56,h);
  const grade=h/(depth(v[14])-56);
  const south=t=>h-(t-56)*grade;
  const K=point(80.5,76,south(76)),G=point(80.5,129,south(76));
  const front=(s,t)=>point(s,t,h*(t+22.9)/78.9);
  // End the two short north returns below the ridge. Extending
  // them all the way up would produce near-vertical slivers.
  const H=front(76,-10),P=front(42,-6),Q=front(95.9,-6);
  for(const face of [[15,0,L,W],[0,1,P],[0,P,L],[2,3,H],[3,4,H],[4,5,H],[6,7,Q],[Q,7,R],
    [7,8,E,R],[8,9,E],[9,10,K,C,R,E],[10,11,G,K],[11,12,G],[12,13,K,G],
    [13,14,W,L,C,K],[14,15,W]]){
    slope(builder,key,face.map(k=>typeof k==='number'?v[k]:k),rgb);
  }

  // Cut the dormer out of the parent plane. The front height and
  // pitch follow the roof estimate. Its glazing is unresolved.
  const p=front(56.5,3),q=front(95.9,3),back=front(78.5,22);
  const peak=point(78.5,3,back[1]-y);
  const pts=[v[1],v[2],H,v[5],v[6],Q,R,C,L,P,p,q,back];
  const indices=earcut(pts.flatMap(([x,,z])=>[x,z]),[10]);
  const uv=([s,g,t])=>[((s-x)*tx+(t-z)*tz)/3.2,Math.hypot((t-z)*tx-(s-x)*tz+22.9/12,g-y)/3.2];
  for(let i=0;i<indices.length;i+=3){
    const [a,c,d]=indices.slice(i,i+3).map(k=>pts[k]);
    builder.addTri(key,a,c,d,uv(a),uv(c),uv(d),[0,1,0],rgb,true);
  }
  slope(builder,key,[p,peak,back],rgb);
  slope(builder,key,[peak,q,back],rgb);
  builder.addTri('plasterClean',p,q,peak,[0,0],[.5,0],[.25,.25],[tz,0,-tx],new Color(b.x).toArray(),true);

  const rect=(l,r,t,d,north,offset,col)=>{
    const g=north?-h/56:grade;
    const normal=[-tz*g*12,1,tx*g*12].map(a=>a/Math.hypot(1,g*12));
    const at=(s,t)=>point(s,t,(north?h*t/56:south(t))+offset);
    builder.addQuad('plasterClean',at(l,t),at(r,t),at(r,d),at(l,d),
      [0,0],[.20,0],[.20,.12],[0,.12],normal,col,true);
  };
  rect(15.35,38.2,91.7,117,false,.035,[.82,.87,.94]);
  for(const d of [93.6,105.6])rect(16.6,36.8,d,d+9.5,false,.055,[.245,.385,.658]);
  for(const [l,r,t] of [[28.7,34.8,7.8],[126.1,132.7,6.65]]){
    rect(l,r,t,t+9.65,true,.035,[.43,.5,.57]);
    rect(l+.42,r-.42,t+1.88,t+7.86,true,.055,[.088,.153,.197]);
  }
}

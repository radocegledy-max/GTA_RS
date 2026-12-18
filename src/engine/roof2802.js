// The ell on 2802 has two intersecting ridges, a shallow PV roof and
// a single-storey service range. SRF1 pass 16 has the local paving at
// -0.2..+0.3. Pass 15 is ~1.15 m higher, pass 24 ~5.5 m higher.
// Fit the rear break from pass 24 against the fascia in 16. HRES
// supplies the outlines of the arrays, not artwork for the surfaces.
// The dark junction at the low wing and exact racking are estimates.
export const low2802=3.36, eave2802=10.26, peak2802=13.38;
export function roof2802(b,builder,base,key,rgb){
  const pt=(i,h)=>[b.p[i][0],base+h,b.p[i][1]];
  const cut=(a,c,q,h)=>[a[0]+(c[0]-a[0])*q,base+h,a[2]+(c[2]-a[2])*q];
  const up=[0,1,0],uv=([x,,z])=>[x/3.2,z/3.2];
  function roof(mat,...p){
    for(let i=2;i<p.length;i++){
      const a=p[0],c=p[i-1],d=p[i];
      builder.addTri(mat,a,c,d,uv(a),uv(c),uv(d),up,mat===key?rgb:undefined,true);
    }
  }
  // Ring direction inherited from the source. Stop the outer wall at
  // its own eave, then close just the gap between each pair of slopes.
  function wall(a,c,h=eave2802){
    const y=base+h,A=[a[0],y,a[2]],C=[c[0],y,c[2]];
    const dx=c[0]-a[0],dz=c[2]-a[2],len=Math.hypot(dx,dz),n=[dz/len,0,-dx/len];
    const v=p=>[p===a||p===A?0:len/4,(p[1]-y)/4];
    const tri=(p,q,r)=>builder.addTri('plasterClean',p,q,r,v(p),v(q),v(r),n,[.79,.775,.749]);
    if(c[1]>y+.001)tri(A,C,c);
    if(a[1]>y+.001)tri(A,c,a);
  }
  // Roof at edge 9. The crest is 16.52 m from the left corner.
  const A=pt(9,10.76),B=pt(10,10.46),F=cut(A,B,16.52/22.525,13.3);
  const D=cut(A,B,10.94/22.525,11.94),E=pt(8,10.76),J=pt(7,11.94);
  const K=cut(D,J,.554,11.94);
  const P=pt(0,eave2802),Q=pt(12,10.46),S=pt(11,10.46);
  const U=cut(P,K,.614,eave2802),V=cut(P,K,.81,13.3);
  const R=cut(Q,P,.51,peak2802),T=cut(F,V,.575,13.3);
  // Long tiled slopes and the two returns into the smaller gable.
  roof(key,Q,S,T,R);
  roof(key,R,T,U,P);
  roof(key,S,B,F,T);
  roof(key,T,V,U);
  roof(key,D,K,V,T,F);
  wall(P,R);wall(R,Q);wall(Q,S);wall(S,B);wall(B,F);
  wall(F,D);wall(D,A);wall(A,E);wall(E,J);
  // Shallow slope on the other side of the PV array.
  roof('roofFlatWhite',A,E,J,D);
  for(const [a,c] of [[J,K],[K,V],[V,U],[U,P]])wall(a,c,low2802);
  // Main roof is separated from the low wing by a tall vertical return.
  const low=i=>pt(i,low2802);
  const k=cut(K,K,0,low2802),p=low(0),j=low(7);
  roof('roofBitumen',low(2),low(3),low(4),low(5),low(6));
  roof('roofBitumen',low(2),low(6),j,k);
  roof('roofBitumen',low(2),k,p,low(1));
  // Four pairs of columns span the full width of the long plane.
  // Leave the service slot between the bottom rows and keep the
  // smaller field on the steeper face, with its one short column.
  function field(a,c,d,cols,rows,enabled){
    const point=(u,v)=>{
      const p=a.map((x,j)=>x+(c[j]-x)*u+(d[j]-x)*v);
      p[1]+=.092;
      return p;
    };
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      if(!enabled(i,j))continue;
      const l=.054+i*.111,r=l+.103;
      const v=.063+j*.049,t=v+.043;
      const s=cols===5?.079+i*.181:l,e=cols===5?s+.168:r;
      const z=cols===5?.097+j*.078:v,w=cols===5?z+.069:t;
      // Use non-emissive faces. The apartment glass shader would
      // switch these cells on after sunset.
      const sheet=(inset,shade)=>{
        const lift=(u,v)=>{
          const p=point(u,v);p[1]+=inset*4;return p;
        };
        builder.addQuad('plasterClean',lift(s+inset,z+inset),lift(e-inset,z+inset),
          lift(e-inset,w-inset),lift(s+inset,w-inset),
          [0,0],[1,0],[1,1],[0,1],up,shade,true);
      };
      sheet(0,[.61,.64,.68]);
      sheet(.003,[.045,.084,.109]);
    }
  }
  field(D,A,J,8,19,(i,j)=>j<14||(j>14&&(i<4||i>5)));
  field(F,D,V,5,10,(i,j)=>i<4||j>=2);
  return true;
}

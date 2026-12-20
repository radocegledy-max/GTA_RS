// Sobôtka #6187. Keep the existing west return and small projections.
// The two short banks in the east are continuous in GKÚ/NLC HRES,
// while the footprint skeleton would divide both across an extra hip.
export function isTerrace113(b) {
  return b.i===6187&&b.west==='bu/52AB2BFA-0AE7-42FA-A939-E2AFFA616A6E'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.p.length===19&&b.p[0][0]===-2277.31&&
    b.p[18][1]===-484.59;
}

export function terrace113(builder,v,faces,top,rise,key,rgb,slope) {
  const [x,,z]=v[0],dx=v[1][0]-x,dz=v[1][2]-z;
  const tx=dx/Math.hypot(dx,dz),tz=dz/Math.hypot(dx,dz);
  const local=(u,d,y)=>[x+(u*tx-d*tz)/12,y,z+(u*tz+d*tx)/12];
  const corner=local(151.21835,97.35253,top);
  const ridge=local(102.58056,48.27575,v[31][1]);
  // The straight seam ends at the original east ridge and eave.
  // Leave the short strip outside that eave at the deck level.
  for(const face of [[0,1,29,31,ridge,35,34],...faces.slice(1,6),
    [6,7,corner,ridge,31],[7,8,9,corner],[9,10,25,26,27,35,ridge,corner],...faces.slice(10)]){
    slope(builder,key,face.map(k=>typeof k==='number'?v[k]:k),rgb);
  }

  // Register each field with the actual eave direction. The middle
  // bank faces east, perpendicular to the two neighbouring groups.
  function bank(edge,u,d,w,h,n){
    const [x0,,z0]=v[edge],[x1,,z1]=v[edge+1];
    const len=Math.hypot(x1-x0,z1-z0),a=(z0-z1)/len,c=(x1-x0)/len;
    const gradient=rise/6.2956;
    const normal=[-a*gradient,1,-c*gradient].map(q=>q/Math.hypot(1,gradient));
    const point=(s,t,y)=>{
      const p=local(s*.955,t*(edge===6 ? .911 : .925),top+y);
      p[1]+=gradient*((p[0]-x0)*a+(p[2]-z0)*c);
      return p;
    };
    for(let i=0;i<n;i++){
      for(const [g,y,col] of [[.06,.04,[.28,.34,.36]],[.64,.06,[.028,.046,.078]]]){
        const l=u+w*i+g,r=u+w*(i+1)-g,b=d+g,f=d+h-g;
        builder.addQuad('plasterClean',point(l,b,y),point(r,b,y),point(r,f,y),point(l,f,y),
          [0,0],[.15,0],[.15,.2],[0,.2],normal,col,true);
      }
    }
  }
  bank(14,48.5,115.5,12.12,19,4);
  bank(14,38.5,138,12.15,20,4);
  bank(9,131,102,10,25,2);
  bank(6,140.2,64.5,12.35,19.5,3);
  bank(6,166.5,87.6,12.2,19,3);
}

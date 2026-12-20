// The two faded concrete courts at Dr. Clementisa. The small southern
// one has a rounded perimeter on the same slab joints in both GKÚ/NLC
// orthomosaic cycles. There is no mobile scan inside this school yard.
const up=[0,1,0];
const concrete=[.355,.371,.36],joint=[.177,.179,.172];
const wall=[.747,.742,.675],cap=[.074,.063,.052];

export function clementisaCourt126(builder,dem,grid){
  // Builder drapes these panels on the actual terrain triangles.
  function frame(x,z,degrees){
    const c=Math.cos(degrees*Math.PI/180),s=Math.sin(degrees*Math.PI/180);
    return (u,v,h)=>{
      const X=x+c*u-s*v,Z=z+s*u+c*v;
      return [X,dem.heightAt(X,Z)+h,Z];
    };
  }
  const p=frame(-1550.55,-78.16,43.668);
  function quad(a,b,c,d,normal,color){
    const uv=q=>[q[0]/3,(q[2]+q[1])/3];
    builder.addQuad('plasterClean',a,b,c,d,uv(a),uv(b),uv(c),uv(d),normal,color);
  }
  // Draw seams as actual bands between panels. No coplanar overlays.
  function intervals(lo,hi,lines,width){
    const out=[];
    for(const mid of lines){
      const half=mid===39.34?.23:width*.5;
      out.push([lo,mid-half,false],[mid-half,mid+half,true]);
      lo=mid+half;
    }
    out.push([lo,hi,false]);
    return out;
  }
  function slab(a,b,c,d,xs,zs,w){
    const strips=intervals(c,d,zs,w);
    for(const [u,v,cut] of intervals(a,b,xs,w))for(const [r,t,breakLine] of strips){
      quad(p(u,r,.051),p(v,r,.051),p(v,t,.051),p(u,t,.051),up,cut||breakLine?joint:concrete);
    }
    function edge(u,v,r,t){
      const A=p(u,v,.051),B=p(r,t,.051),len=Math.hypot(u-r,v-t);
      quad(A,B,p(r,t,-.03),p(u,v,-.03),[(B[2]-A[2])/len,0,(A[0]-B[0])/len],concrete);
    }
    edge(a,c,b,c);edge(b,c,b,d);edge(b,d,a,d);edge(a,d,a,c);
  }
  slab(-20.12,19.65,-10.61,10.37,
    [-16.76,-13.12,-9.54,-5.90,-2.24,1.40,5.34,8.94,12.56,16.36],[-2.03,2.95],.068);
  slab(6.18,30.18,34.03,49.12,[12.16,15.68,19.28,22.76,26.36],[39.34,44.54],.128);

  // The axes and radius follow the narrow dark edge of the boards.
  // Height, thickness, top trim and a pedestrian opening at the
  // low-contrast break on the path side are estimates.
  const at=frame(-1566.129,-35.742,42.218);
  const a=11.54,b=7.18,r=6.10,gap=.83;
  const nodes=[[-gap,b,0,1]];
  for(let i=0;i<4;i++){
    const u=(i<2?-1:1)*(a-r),v=(i===0||i===3?1:-1)*(b-r);
    for(let k=0;k<=9;k++){
      const angle=(1+i+k/9)*Math.PI/2,c=Math.cos(angle),s=Math.sin(angle);
      nodes.push([u+r*c,v+r*s,c,s]);
    }
  }
  nodes.push([gap,b,0,1]);
  // Use one narrow solid per panel so the interior and gate remain
  // accessible. The curve uses common endpoints for adjacent panels.
  function point([u,v,du,dv],dir,h){
    return at(u+.075*dir*du,v+.075*dir*dv,h);
  }
  for(let i=1;i<nodes.length;i++){
    const l=nodes[i-1],t=nodes[i];
    const A=point(l,1,1.02),B=point(t,1,1.02);
    const C=point(t,-1,1.02),D=point(l,-1,1.02);
    const length=Math.hypot(B[0]-A[0],B[2]-A[2]);
    for(const sign of [-1,1]){
      const normal=[sign*(B[2]-A[2])/length,0,sign*(A[0]-B[0])/length];
      for(const [lo,hi,tint] of [[.026,.965,wall],[.965,1.02,cap]]){
        quad(point(l,sign,lo),point(t,sign,lo),point(t,sign,hi),point(l,sign,hi),normal,tint);
      }
    }
    quad(A,B,C,D,up,cap);
    if(i===1||i===nodes.length-1){
      const s=i===1?-1:1,n=i===1?l:t;
      quad(point(n,1,.026),point(n,-1,.026),point(n,-1,1.02),point(n,1,1.02),
        [s*(B[0]-A[0])/length,0,s*(B[2]-A[2])/length],cap);
    }
    grid?.addPolygon([A,B,C,D].map(([x,,z])=>[x,z]));
  }
}

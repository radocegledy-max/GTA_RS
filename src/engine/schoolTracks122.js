// The two paved children's traffic courses on P. Dobšinského. Derived
// metric alignment only, from GKÚ Bratislava / NLC Ortofotomozaika SR.
// White lines are local to the courts, never routing or driving lanes.
const pad=[.495,.507,.505];
const paint=[.97,.965,.91];
const up=[0,1,0];
const halfPi=Math.PI/2;

// The courtyards fall 0.35–0.60 m along their lengths. Subdivide both
// the slab and the paint so that the paint remains above the slab.
export function schoolSurface(builder,dem,x,z,degrees,u0,u1,v0,v1,tint=pad,zones=[]){
  const a=degrees*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  function point(u,v,h){
    const X=x+c*u-s*v,Z=z+s*u+c*v;
    return [X,dem.heightAt(X,Z)+h,Z];
  }
  function patch(u,w,v,t,color){
    const n=Math.ceil((w-u)/1.8),m=Math.ceil((t-v)/1.8);
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const l=u+(w-u)*i/n,r=u+(w-u)*(i+1)/n;
      const b=v+(t-v)*j/m,d=v+(t-v)*(j+1)/m;
      builder.addQuad('plasterClean',point(l,b,.051),point(r,b,.051),point(r,d,.051),point(l,d,.051),
        [l/3,b/3],[r/3,b/3],[r/3,d/3],[l/3,d/3],up,color);
    }
  }
  function edge(u,v,w,t,nx,nz){
    const length=Math.hypot(w-u,t-v),n=Math.ceil(length/1.8);
    const normal=[nx*c-nz*s,0,nx*s+nz*c];
    for(let i=0;i<n;i++){
      const l=u+(w-u)*i/n,r=u+(w-u)*(i+1)/n;
      const b=v+(t-v)*i/n,d=v+(t-v)*(i+1)/n;
      builder.addQuad('plasterClean',point(l,b,-.035),point(r,d,-.035),point(r,d,.051),point(l,b,.051),
        [0,0],[.5,0],[.5,.04],[0,.04],normal,tint);
    }
  }
  // Split nested inset colours into disjoint regions. A second
  // coplanar surface at the same height would flicker at road level.
  let L=u0,R=u1,B=v0,T=v1,base=tint;
  for(const [w,d,color] of zones){
    patch(L,-w,B,T,base);
    patch(w,R,B,T,base);
    patch(-w,w,B,-d,base);
    patch(-w,w,d,T,base);
    L=-w;R=w;B=-d;T=d;base=color;
  }
  patch(L,R,B,T,base);
  edge(u0,v0,u1,v0,0,-1);
  edge(u0,v1,u1,v1,0,1);
  edge(u0,v0,u0,v1,-1,0);
  edge(u1,v0,u1,v1,1,0);

  const mark=(u,v)=>point(u,v,.069);
  function line(u,v,w,t,width=.15,ink=paint){
    const len=Math.hypot(w-u,t-v),n=Math.ceil(len/1.4);
    const du=(t-v)*width/(2*len),dv=(u-w)*width/(2*len);
    for(let i=0;i<n;i++){
      const l=u+(w-u)*i/n,r=u+(w-u)*(i+1)/n;
      const b=v+(t-v)*i/n,d=v+(t-v)*(i+1)/n;
      builder.addQuad('plasterClean',mark(l-du,b-dv),mark(r-du,d-dv),mark(r+du,d+dv),mark(l+du,b+dv),
        [0,0],[len/n,0],[len/n,width],[0,width],up,ink);
    }
  }
  function arc(u,v,r,start){
    for(let i=0;i<8;i++){
      const a=halfPi*(start+i/8),b=halfPi*(start+(i+1)/8);
      line(u+r*Math.cos(a),v+r*Math.sin(a),u+r*Math.cos(b),v+r*Math.sin(b),.15);
    }
  }
  return {line,arc,point};
}

function west(builder,dem){
  // Origin at the southwest corner of the school end wall 1280_6.
  // The return along the shaded pavilion and the edges beneath the
  // broad crown are inferred continuations of the visible markings.
  const {line,arc}=schoolSurface(builder,dem,-807.3,341.5,33.6,4.63,23.79,.23,22.72);
  line(6.23,.67,22.38,.67);
  arc(22.38,1.71,1.04,3);
  line(23.42,1.71,23.42,19.82);
  arc(21.42,19.82,2,0);
  line(21.42,21.82,7.19,21.82);
  arc(7.19,19.82,2,1);
  line(5.19,19.82,5.19,1.71);
  arc(6.23,1.71,1.04,2);
  for(const [v0,v1] of [[1.72,11.15],[13.74,20.06]]){
    line(7.75,v0,20.89,v0);
    line(20.89,v0,20.89,v1);
    line(20.89,v1,7.75,v1);
    line(7.75,v1,7.75,v0);
  }
  for(const u of [21.42,22.10,22.86])line(u,3.32,u,4.88,.47);
}

function east(builder,dem){
  // 4923/38A. The painted street exits west. Its bypass and the
  // two sets of narrow stripes are separate from the dashed axes.
  const {line,arc}=schoolSurface(builder,dem,-317.5,676.8,.9,-7.55,20.35,-2.86,10.48);
  line(-7.3,.51,-5.9,.51);
  line(-7.3,1.75,-5.9,1.75);
  line(-5.9,.51,-5.9,-.75);
  arc(-4.67,-.75,1.23,2);
  line(-4.67,-1.98,18.55,-1.98);
  arc(18.55,-.75,1.23,3);
  line(19.78,-.75,19.78,8.2);
  arc(18.55,8.2,1.23,0);
  line(18.55,9.43,-4.67,9.43);
  arc(-4.67,8.2,1.23,1);
  line(-5.9,8.2,-5.9,1.75);
  line(-3.85,.56,-3.85,7.34);
  arc(-3.35,.56,.50,2);
  line(-3.35,.06,-2.51,.06);
  arc(-2.51,.56,.50,3);
  line(-2.01,.56,-2.01,7.34);
  line(-3.85,7.34,-2.01,7.34);
  for(const [v0,v1] of [[.06,2.56],[4.83,7.34]]){
    line(.12,v0,17.89,v0);
    line(.12,v1,17.89,v1);
    for(const u of [.12,7.17,8.87,17.89])line(u,v0,u,v1);
  }
  for(let i=0;i<7;i++)for(const v of [2.74,7.55])
    line(7.22,v+i*.30,8.82,v+i*.30,.16);
  // Missing stretches beneath the foliage follow the exposed cadence.
  for(let i=0;i<10;i++)line(-2.88+2.14*i,-.98,-1.92+2.14*i,-.98,.12);
  for(const v of [3.7,8.36])for(const u of [1.50,3.64,5.78,9.50,11.64,13.78,15.92])
    line(u,v,u+.96,v,.12);
  for(const u of [-.92,18.84])for(const v of [.52,2.66,4.80,6.94])
    line(u,v,u,v+.96,.12);
  line(-4.92,-.13,-4.23,-.81,.12);
  line(-5.8,2.11,-4.96,1.78,.12);
  line(-5.8,3.09,-4.96,2.76,.12);
}

export function addSchoolTracks122(builder,dem,grid,models){
  if(models?.some(b=>b.i===3082))east(builder,dem);
  if(!models?.some(b=>b.i===1286))return [];
  west(builder,dem);
  // This canopy predates the new road paint in all three aerial
  // cycles. Its centre and spread are estimates. Passes 8 and 48
  // see the top near 15.0 m above the school datum.
  const x=-802.82,z=351.56;
  grid.addCircle(x,z,.44);
  return [[x,z,14.95,1.11]];
}

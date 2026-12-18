import {roofBox} from './rimava.js';

// Jánošíkova 1, entrance-facing strip of route 43. The plane of the
// street wall is +.25 m from the BU line. Model the offsets relative
// to this wall, including the first glass plane 1.04 m behind it.
// The deeper vestibule was not reconstructed. Only the colours of
// the canopy panels, not the lettering, can be read from this section.
const cream=[.731,.543,.351], grey=[.523,.543,.575], light=[.709,.728,.735];
const stone=[.34,.31,.29], shadow=[.07,.062,.060], glass=[.149,.201,.266];
const yellow=[.981,.698,.039], dark=[.115,.103,.096];
const metal='anthraciteMetal';

export function postEntrance77(b,builder,base,grid){
  const [x,z]=b.p[1],[a,c]=b.p[2], L=Math.hypot(a-x,c-z);
  if(b.i!==2198||Math.abs(L-30.49)>.02||b.h<8.9)return false;
  const dx=(a-x)/L,dz=(c-z)/L,frame={x,z,dx,dz};
  const point=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v];
  function block(l,r,back,out,lo,hi,tint,key='plasterClean'){
    roofBox(builder,frame,(l+r)/2,(back+out)/2,base+lo,base+hi,r-l,out-back,key,tint);
  }
  function obstacle(l,r,back,out){
    grid?.addPolygon?.([point(l,back),point(r,back),point(r,out),point(l,out)]);
  }

  const left=6.38,right=11.78;
  block(0,left,-1.11,0,-2.61,3.71,grey);
  block(right,L,-1.11,0,-2.61,2.77,cream);
  block(right,12.28,-1.11,0,2.77,3.71,cream);
  block(30.06,L,-1.11,0,2.77,3.71,cream);
  block(0,L,-1.11,.065,3.71,4.81*b.h/10.5,grey);
  block(0,left,-.02,.024,-.1,.36,stone);
  block(right,L,-.02,.024,-.1,.36,stone);
  const bay=(30.06-12.28)/12;
  for(let i=0;i<12;i++){
    const u=12.28+bay*i;
    block(u,u+bay,-.42,-.266,2.77,3.71,glass,'sashPane');
    block(u,u+.064,-.288,-.029,2.77,3.71,dark,metal);
  }
  block(30.01,30.09,-.288,-.029,2.77,3.71,dark,metal);
  block(12.25,30.08,-.29,.032,2.758,2.822,dark,metal);
  block(12.25,30.08,-.29,.032,3.63,3.712,dark,metal);

  // The head and reveals continue through to the recessed door frames.
  block(left,right,-1.115,0,2.81,3.71,cream);
  block(left,right,-1.15,-1.062,-.4,2.825,shadow);
  const jambs=[6.38,6.99,7.88,8.78,9.37,10.26,11.16,11.78];
  for(let i=1;i<jambs.length;i++){
    const l=jambs[i-1],r=jambs[i];
    block(l,r,-1.07,-1.04,.283,2.78,glass,'sashPane');
    if(i===2||i===3||i===5||i===6){
      const u=i%3===2?r-.112:l+.112;
      block(u-.022,u+.022,-1.05,-.923,1.21,1.57,dark,metal);
    }
  }
  for(const u of jambs)block(u-.042,u+.042,-1.06,-.98,.275,2.81,light);
  for(const y of [.29,2.39,2.735])block(left,right,-1.07,-.97,y,y+.073,light);
  // Three measured changes of level, including the landing. The two
  // posts and the whole stair are solid obstacles for the car.
  block(left,right,-1.1,1.644,-.54,.29,stone);
  block(left,right,1.64,1.916,-.53,.18,stone);
  block(left,right,1.91,2.182,-.52,.07,stone);
  obstacle(left,right,0,2.182);
  // The posts are warm grey in the registered colour scan. Use a
  // tintable opaque surface. The shared anthracite material ignores
  // per-object colour. Coordinates and collision outlines are unchanged.
  for(const [u,tint] of [[6.04,[.279,.205,.162]],[12.23,[.342,.231,.165]]]){
    block(u-.105,u+.105,1.755,2.025,-.46,7,tint);
    obstacle(u-.105,u+.105,1.755,2.025);
  }
  // 108 returns resolve two crossed lines. The two end heights and
  // common setback are measured. Diameter and separation are estimates.
  function tie(start,end,depth){
    const slope=(end-start)/6.19,norm=Math.hypot(1,slope);
    const at=(u,v,h)=>{
      const [x,z]=point(u,v);
      return [x,base+start+slope*(u-6.04)+h,z];
    };
    const f=depth+.012,r=depth-.012;
    const ring=[[f,-.012],[f,.012],[r,.012],[r,-.012]];
    const up=[-dx*slope/norm,1/norm,-dz*slope/norm];
    const normals=[[-dz,0,dx],up,[dz,0,-dx],up.map(c=>-c)];
    for(let i=0;i<4;i++){
      const a=ring[i],c=ring[(i+1)%4];
      builder.addQuad('pavilionRoof',at(6.04,...a),at(12.23,...a),at(12.23,...c),at(6.04,...c),
        [0,0],[1,0],[1,1],[0,1],normals[i]);
    }
  }
  tie(4.341,4.582,1.899);
  tie(4.694,4.268,1.927);
  block(6.37,11.77,-1.11,2.286,2.804,2.94,light);
  block(6.37,11.77,2.192,2.328,2.89,3.47,grey);
  block(9.43,10.92,2.32,2.345,2.90,3.468,yellow);
  return true;
}

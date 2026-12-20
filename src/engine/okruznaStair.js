import {roofBox} from './rimava.js';

// Okružná, wall 5_1. In t_-10_13 the red sides of the two landings
// run out from U=12.4 to U=13.7. The fixed axis at (15.08,1.20)
// is surrounded by two turns. In each, the returns swing out to
// V=2.1, then back to the wall. Interpolate the hidden back of each
// flight. The tread count, supports and handrail are estimates.
export function okruznaStair(builder,base,dem,collision,frame){
  const {x,z,dx,dz}=frame,post=15.08,depth=1.20,radius=1.05;
  const xy=([u,d])=>[x+dx*u-dz*d,z+dz*u+dx*d];
  const polar=(a,r)=>[post+r*Math.cos(a),depth+r*Math.sin(a)];
  const point=([X,Z],h)=>[X,base+h,Z];
  const red=[.38,.026,.025],steel='anthraciteMetal';
  const face=(material,p,q,r,s,n,tint)=>builder.addQuad(material,p,q,r,s,
    [0,0],[1,0],[1,1],[0,1],n,tint);
  // Convex four-sided steel plate. Outline is counterclockwise in U,D.
  function plate(shape,lo,hi){
    const ring=shape.map(xy),bot=ring.map(p=>point(p,lo)),top=ring.map(p=>point(p,hi));
    face(steel,...bot,[0,-1,0]);
    face(steel,...top,[0,1,0]);
    for(let i=0;i<4;i++){
      const j=(i+1)%4,[X,Z]=ring[i],[A,C]=ring[j],L=Math.hypot(X-A,Z-C);
      face(steel,bot[i],bot[j],top[j],top[i],[(C-Z)/L,0,(X-A)/L]);
    }
  }
  function guard(a,b,lo,hi){
    const [X,Z]=xy(a),[A,C]=xy(b),length=Math.hypot(A-X,C-Z);
    roofBox(builder,{x:X,z:Z,dx:(A-X)/length,dz:(C-Z)/length},
      length/2,0,base+lo,base+hi,length,.065,'plasterClean',red);
  }
  const center=xy([post,depth]),floor=dem.surfaceAt(...center)-base;
  roofBox(builder,frame,post,depth,base+floor-.38,base+7.98,.16,.16,steel);
  const levels=[floor,3.24,6.83],start=1.45*Math.PI;
  for(let i=1;i<levels.length;i++){
    const lo=levels[i-1],hi=levels[i],n=Math.max(2,Math.round((hi-lo)/.18));
    const a=[12.19,-.02],b=[14.89,-.02],c=[post,depth],d=[13.79,depth];
    plate([a,b,c,d],hi-.16,hi);
    guard(a,d,hi-.11,hi+1.12);
    if(i===2)guard(b,c,hi-.11,hi+1.12);
    for(let j=0;j<n;j++){
      const angle=k=>start+(3*Math.PI-start)*k/n;
      const s=angle(j),t=angle(j+1),y=lo+(hi-lo)*(j+1)/n;
      plate([polar(s,.06),polar(s,radius),polar(t,radius),polar(t,.06)],y-.065,y);
      const [u,v]=polar(t,radius-.026);
      roofBox(builder,frame,u,v,base+y-.02,base+y+1.04,.031,.031,steel);
      // One sloping rail segment per step. Offset from the post axis.
      const rail=(a,h,r)=>point(xy(polar(a,r)),h);
      const m=(s+t)/2,N=[dx*Math.cos(m)-dz*Math.sin(m),0,dz*Math.cos(m)+dx*Math.sin(m)];
      const h=y+1.04,g=h-(hi-lo)/n,r1=radius-.045,r2=radius-.007;
      face(steel,rail(s,g+.05,r1),rail(t,h+.05,r1),rail(t,h+.05,r2),rail(s,g+.05,r2),[0,1,0]);
      for(const sign of [-1,1]){
        const r=sign>0?r2:r1;
        face(steel,rail(s,g,r),rail(t,h,r),rail(t,h+.05,r),rail(s,g+.05,r),N.map(x=>x*sign));
      }
    }
  }
  collision?.addPolygon(Array.from({length:16},(_,i)=>xy(polar(-i*Math.PI/8,radius))));
}

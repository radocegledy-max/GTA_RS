import {Color} from 'three';

// #6102. The rounded north-west corner has a separate pale covering
// in both GKÚ/NLC aerials. The BU ring does not distinguish its use.
// Keep its height at the eave and preserve the original collision ring.
export function isCorner120(b){
  return b.i===6102&&b.west==='bu/178CF183-EEE0-4A45-A533-986204587294'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.rf.e?.length===19&&b.p.length===19&&
    b.p[0][0]===-2471.21&&b.p[14][1]===-326.51&&b.p[18][0]===-2466.38;
}

export function corner120(b,builder,v,h,key,rgb,slope){
  const [x,y,z]=v[18],dx=v[0][0]-x,dz=v[0][2]-z;
  const tx=dx/Math.hypot(dx,dz),tz=dz/Math.hypot(dx,dz);
  const point=(s,t,g)=>[x+((s-37)*tx-t*tz)/12,y+g,z+((s-37)*tz+t*tx)/12];
  const depth=([s,,t])=>12*((t-z)*tx-(s-x)*tz);
  const width=([s,,t])=>37+12*((s-x)*tx+(t-z)*tz);
  const cut=(i,j,fn,u)=>{
    const f=(u-fn(v[i]))/(fn(v[j])-fn(v[i]));
    return v[i].map((p,k)=>p+f*(v[j][k]-p));
  };
  const above=(p,r)=>[p[0],y+r,p[2]],base=p=>above(p,0);
  const front=cut(16,17,width,0),left=cut(12,13,depth,82),corner=point(0,82,0);
  slope(builder,'roofFlatWhite',[front,corner,left,...v.slice(13,17)],[1.120,1.130,1.187]);
  // Heights of the crests and of the three projecting gables are
  // estimates. The transverse break is visible at t=137 in HRES.
  const A=point(66,0,h),B=point(66,137,h),D=point(26,137,h);
  const paint=new Color(b.x).toArray();
  const close=(p,q)=>{
    const len=Math.hypot(p[0]-q[0],p[2]-q[2]);
    const n=[(q[2]-p[2])/len,0,(p[0]-q[0])/len];
    const tri=(a,c,d)=>builder.addTri('plasterClean',a,c,d,[0,0],[.5,0],[.3,.3],n,paint,true);
    if(q[1]>y)tri(base(p),base(q),q);
    if(p[1]>y)tri(base(p),q,p);
  };
  for(const i of [17,18])v[i]=above(v[i],h*width(v[i])/66);
  for(const i of [0,1])v[i]=above(v[i],h*(width(v[2])-width(v[i]))/(width(v[2])-66));
  const edge=[front,v[17],v[18],A,v[0],v[1],v[2]];
  edge.slice(1).forEach((q,i)=>close(edge[i],q));
  slope(builder,key,[front,v[17],v[18],A,B,corner],rgb);
  slope(builder,key,[left,corner,B,D],rgb);

  const gable=(i,j,start,centre,end,tip)=>{
    const l=cut(i,j,depth,start),r=cut(i,j,depth,end);
    const peak=above(cut(i,j,depth,centre),tip[1]-y);
    slope(builder,key,[l,peak,tip],rgb);
    slope(builder,key,[peak,r,tip],rgb);
    close(l,peak);
    close(peak,r);
    return [l,tip,r];
  };
  const wing1=gable(2,3,31,61,89,point(76,61,.78*h));
  const wing2=gable(2,3,109,137,166,point(77,137,.76*h));
  const wing3=gable(12,13,169,137,106,point(-10,137,.58*h));
  slope(builder,key,[v[2],...wing1,...wing2,v[3],B,A,v[0],v[1]],rgb);
  slope(builder,key,[v[12],...wing3,left,D],rgb);

  // The curved south bay projects beyond the main eave.
  const peak=point(36,155,.67*h);
  const end=above(cut(7,8,width,36),peak[1]-y);
  const bay=[v[4],...v.slice(5,8),end,...v.slice(8,12)];
  for(const p of bay)if(p!==end)p[1]=y+.67*h*Math.max(0,1-Math.abs(width(p)-36)/25.1);
  bay.slice(1).forEach((q,i)=>close(bay[i],q));
  slope(builder,key,[...bay.slice(0,5),peak],rgb);
  slope(builder,key,[...bay.slice(4),peak],rgb);
  slope(builder,key,[v[3],v[4],peak,v[11],v[12],D,B],rgb);

  // Direct projection of the two dark areas. Keep the narrow, low
  // contrast joint. The aerial does not distinguish their function.
  const g=h*12/66,n=[-tx*g,1,-tz*g].map(w=>w/Math.hypot(1,g));
  const at=(s,t,r)=>point(s,t,h*s/66+r);
  for(const [a,d,r,col] of [[28,63.4,.035,[.074,.12,.17]],[28.4,41.6,.055,[.041,.080,.125]],
    [42.9,63,.055,[.041,.080,.125]]]){
    builder.addQuad('plasterClean',at(39.6,a,r),at(61.5,a,r),at(61.5,d,r),at(39.6,d,r),
      [0,0],[.19,0],[.19,.22],[0,.22],n,col,true);
  }
}

import {Color} from 'three';

// Sobôtka #6293. The light/shade boundary crosses the entire west
// wing. Both roof banks extend beyond the generated hip breaks.
// The north and south tips and the small east returns are estimates.
export function isWings112(b) {
  return b.i===6293&&b.c==='house'&&b.west==='bu/8BC4AA66-F624-42CA-ABD6-8788725800F1'&&
    b.p.length===14&&b.p[0][0]===-2241.84&&b.p[11][0]===-2233.24&&
    b.rf?.m==='hip'&&b.rf.e?.length===14;
}

export function wings112(b,builder,top,rise,key,rgb,slope) {
  const ring=b.rf.e.slice().reverse(),[x,z]=ring[0];
  const dx=ring[1][0]-x,dz=ring[1][1]-z;
  const tx=dx/Math.hypot(dx,dz),tz=dz/Math.hypot(dx,dz);
  const u=([a,c])=>12*((a-x)*tx+(c-z)*tz);
  const v=([a,c])=>12*((c-z)*tx-(a-x)*tz);
  const xy=(s,t)=>[x+(s*tx-t*tz)/12,z+(s*tz+t*tx)/12];
  const cut=(a,b,f,l)=>a.map((k,j)=>k+(b[j]-k)*(l-f(a))/(f(b)-f(a)));
  const at=([a,c],g,h=0)=>[a,top+.11+(rise-.11)*g+h,c];
  const e=ring.map(p=>at(p,0));
  const mid=138,end=u(ring[6]),cross=43;
  const east=s=>(end-s)/(end-mid);
  const west=cut(ring[0],ring[13],v,cross),gable=at(west,.84);
  const tilt=(v(ring[12])-v(ring[13]))/(u(ring[12])-u(ring[13]));
  const frame=p=>v(p)-tilt*(u(p)-u(west));
  const run=v(ring[13])-tilt*(u(ring[13])-u(west))-cross;
  const wing=p=>.84*Math.min(v(p)/(cross+tilt*(u(p)-u(west))),1-(frame(p)-cross)/run);
  const junction=at(xy(129.4,cross+tilt*(129.4-u(west))),.84);
  const north=at(xy(mid,0),1),south=at(xy(mid,101),1),centre=at(xy(mid,cross),1);
  const tip=at(cut(ring[8],ring[9],u,end),0);
  const k=at(xy(158,cross),east(158)),l=at(xy(183,cross),east(183));
  for(const face of [[0,1,junction,gable],[12,13,gable,junction],
    [1,2,north,centre,south,11,12,junction],[2,3,north],
    [north,3,4,k,centre],[4,5,k],[5,l,k],[5,6,l],
    [centre,k,l,6,tip,south],[6,7,8,tip],[south,tip,9,10,11]]){
    slope(builder,key,face.map(q=>typeof q==='number'?e[q]:q),rgb);
  }

  const paint=new Color(b.x).toArray();
  const close=(p,q)=>{
    const len=Math.hypot(q[0]-p[0],q[1]-p[1]);
    builder.addQuad('plasterClean',[p[0],top,p[1]],[q[0],top,q[1]],at(q,wing(q)),at(p,wing(p)),
      [0,0],[len/6,0],[len/6,(at(q,wing(q))[1]-top)/6],[0,(at(p,wing(p))[1]-top)/6],
      [(p[1]-q[1])/len,0,(q[0]-p[0])/len],paint,true);
  };
  const crest=cut(b.p[0],b.p[13],frame,cross);
  close(b.p[0],crest);
  close(crest,b.p[13]);
  for(const p of [e[0],e[13]]){
    builder.addQuad('anthraciteMetal',p,gable,[gable[0],gable[1]-.11,gable[2]],
      [p[0],p[1]-.11,p[2]],[0,0],[.5,0],[.5,.04],[0,.04],[-tx,0,-tz],[.8,.8,.8],true);
  }

  // Local HRES positions along the two measured banks. The centre
  // block in the west has three horizontal fields, a gap and a fourth.
  function bank(right,a,c,w,d,nx,ny){
    const s=right?(rise-.11)*12/(end-mid):.84*(rise-.11)*12/run;
    const n=right?[tx*s,1,tz*s]:[-(tz+tilt*tx)*s,1,(tx-tilt*tz)*s];
    const normal=n.map(k=>k/Math.hypot(...n));
    const point=(r,t,h)=>{
      const x=right?mid+(r-144)*.83:r*.961;
      const p=xy(x,cross+(t-51.5)*(right?.925:.823));
      return at(p,right?east(x):wing(p),h);
    };
    for(let i=0;i<nx;i++)for(let j=0;j<ny;j++){
      for(const [g,h,col] of [[.06,.04,[.34,.40,.45]],[.68,.06,[.025,.046,.080]]]){
        const left=a+i*w+g,r=a+(i+1)*w-g,t=c+j*d+g,b=c+(j+1)*d-g;
        builder.addQuad('plasterClean',point(left,t,h),point(r,t,h),point(r,b,h),point(left,b,h),
          [0,0],[.16,0],[.16,.22],[0,.22],normal,col,true);
      }
    }
  }
  bank(false,16,68.2,12.1,19.5,2,2);
  bank(false,40.5,58.4,24,10.3,1,3);
  bank(false,40.5,99.2,24,8.5,1,1);
  bank(false,70,58.5,12,19.5,3,1);
  bank(true,153.6,61,10.5,22.7,1,2);
  bank(true,164.1,70,10.5,22.5,1,2);
  bank(true,174.6,78.5,10.5,22.8,1,2);
  bank(true,185.1,101.3,10.5,22.8,2,1);
}

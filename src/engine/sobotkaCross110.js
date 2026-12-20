import {Color} from 'three';

// Sobôtka #6290. Two intersecting gables. Register the observed GKÚ/NLC
// ridge lines with the ZBGIS walls. The narrow strip outside the northwest
// wall has no matching building contour. Do not extend the collision there.
export function isCross110(b){
  return b.i===6290&&b.west==='bu/890E7E6A-BA3D-4184-8BE4-A32368308A03'&&
    b.c==='house'&&b.rf?.m==='hip'&&b.rf.e?.length===14&&b.p.length===14&&
    b.p[0][0]===-2336.98&&b.p[4][1]===-248.91&&b.rf.e[0][0]===-2337.231;
}

export function cross110(b,builder,top,rise,key,rgb,slope){
  const e=b.rf.e.slice().reverse(),[x,z]=e[13];
  const length=Math.hypot(e[0][0]-x,e[0][1]-z);
  const tx=(e[0][0]-x)/length,tz=(e[0][1]-z)/length;
  const u=([a,c])=>(a-x)*tx+(c-z)*tz;
  const v=([a,c])=>(c-z)*tx-(a-x)*tz;
  const xy=(s,t)=>[x+tx*s-tz*t,z+tz*s+tx*t];
  const cut=(a,b,t)=>a.map((k,j)=>k+(b[j]-k)*t);
  const at=([a,c],y)=>[a,y,c];
  const highU=length*.5,highV=v(e[1])+.45*(v(e[7])-v(e[1]));
  const north=p=>(v(p)-v(e[1]))/(highV-v(e[1]));
  const south=p=>(v(e[7])-v(p))/(v(e[7])-highV);
  const rightN=p=>(length-u(p))/(length-highU);
  const rightS=p=>1-(1-south(e[9]))*(u(p)-highU)/(u(e[9])-highU);
  const fraction=p=>{
    if(u(p)<highU)return Math.max(0,u(p)/highU);
    if(v(p)<highV)return Math.max(north(p),rightN(p));
    // The main roof ends at the re-entrant south corner. Beyond this
    // corner only the lower edge of the east roof continues.
    if(v(p)>=v(e[9]))return south(p);
    return Math.max(south(p),rightS(p));
  };
  const level=p=>top+.11+(rise-.11)*fraction(p);
  const raised=p=>at(p,level(p));
  const between=(i,j,fn,k)=>cut(e[i],e[j],(k-fn(e[i]))/(fn(e[j])-fn(e[i])));
  const a=between(13,0,u,highU),b0=between(10,9,u,highU);
  const c=between(4,5,v,highV),d=between(10,9,u,0);
  const centre=xy(highU,highV),w=between(11,12,u,0);
  // Share valleys and all three ridge endpoints across adjacent planes.
  for(const face of [[e[10],e[11],w,d],[e[13],a,centre,b0,d,w,e[12]],
    [a,e[0],e[1],centre],[e[1],e[2],e[3],e[4],c,centre],
    [c,e[5],e[6],e[7],e[8],e[9],centre],[e[9],b0,centre]]){
    slope(builder,key,face.map(raised),rgb);
  }

  // Close the original walls at the local slope, including returns along
  // both ridges. Split each edge wherever a ridge or valley crosses it.
  const breaks=[u,p=>u(p)-highU,p=>v(p)-highV,p=>north(p)-rightN(p),p=>south(p)-rightS(p)];
  const plaster=new Color(b.x).toArray();
  for(const [ring,trim] of [[b.p,false],[b.rf.e,true]]){
    for(const [j,l] of ring.entries()){
      const r=ring[(j+1)%ring.length],ts=[0,1];
      for(const f of breaks){
        const s=f(l),t=f(r);
        if(s*t<0)ts.push(s/(s-t));
      }
      ts.sort((s,t)=>s-t);
      for(let k=1;k<ts.length;k++){
        if(ts[k]-ts[k-1]<1e-5)continue;
        const p=cut(l,r,ts[k-1]),q=cut(l,r,ts[k]);
        const len=Math.hypot(q[0]-p[0],q[1]-p[1]);
        const yp=trim?level(p)-.10:top,yq=trim?level(q)-.10:top;
        builder.addQuad(trim?'anthraciteMetal':'plasterClean',at(p,yp),at(q,yq),raised(q),raised(p),
          [0,0],[len/6,0],[len/6,(level(q)-yq)/6],[0,(level(p)-yp)/6],
          [(p[1]-q[1])/len,0,(q[0]-p[0])/len],trim?[.85,.85,.85]:plaster,true);
      }
    }
  }

  // HRES pixels in the frame of the NW corner. Two separate lower
  // groups leave an opening around the measured bright central field.
  const pos=(s,t)=>xy(s<89?highU*(s-29)/60:highU+(s-89)*(u(e[7])-highU)/133,
    t<74?highV*t/74:highV+(t-74)*(v(e[7])-highV)/65);
  const dark=[.026,.055,.098],light=[.56,.75,.80];
  function field(l,t,w,h,colour){
    const p=pos(l+w*.5,t+h*.5);
    const dx=(level([p[0]+.01,p[1]])-level(p))*100;
    const dz=(level([p[0],p[1]+.01])-level(p))*100;
    const n=[-dx,1,-dz].map(x=>x/Math.hypot(dx,1,dz));
    const point=(s,t,h)=>{const a=pos(s,t);return at(a,level(a)+h);};
    for(const [g,y,col] of [[.06,.04,[.42,.51,.55]],[.84,.06,colour]]){
      const a=l+g,b=l+w-g,c=t+g,d=t+h-g;
      builder.addQuad('plasterClean',point(a,c,y),point(b,c,y),point(b,d,y),point(a,d,y),
        [0,0],[.12,0],[.12,.2],[0,.2],n,col,true);
    }
  }
  for(const [s,t,w,h,count] of [[114.8,78.5,13.35,21.5,8],[133,100,12.65,19.5,2],
    [133,119.5,12.65,19,2],[178.4,100,12.5,19.5,3],[178.4,119.5,12.5,19,3]]){
    for(let i=0;i<count;i++)field(s+i*w,t,w,h,dark);
  }
  for(const rect of [[49,42,12,9],[49,78,12,9],[165,33,8,7],[164,112,10,13]])field(...rect,light);
}

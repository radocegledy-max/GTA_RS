// Sídlisko Rimava 1065 only. Roof plan from the GKÚ/NLC 2024 orthomosaic.
// SRF1 measures the eave at city Y 23.70–23.76 and the leading edges of
// the housings around 25 m. Interpolate the unseen centre ridge between
// them. Keep the existing measured top and local editor height offsets.
const up=[0,1,0];
const flip=n=>n.map(x=>-x);
const dark='anthraciteMetal';

export function renderRimavaRoof2350(b,builder,base){
  if(b.i!==2350||b.rimavaFlights?.length!==24||b.series?.rooms?.length!==12)return false;
  const rooms=b.series.rooms;
  const {dx,dz}=rooms[0];
  const a=Math.min(...b.p.map(([x,z])=>x*dx+z*dz));
  const c=Math.min(...b.p.map(([x,z])=>z*dx-x*dz));
  const point=([u,v,y])=>[(a+u)*dx-(c+v)*dz,y,(a+u)*dz+(c+v)*dx];
  const face=(...p)=>{
    const uv=p.map(([u,v])=>[u/4,v/4]);
    if(p.length===3)builder.addTri(dark,...p.map(point),...uv,up,null,true);
    else builder.addQuad(dark,...p.map(point),...uv,up,null,true);
  };
  const skirt=(p,q,n)=>{
    const floor=base+b.h-.015;
    const w=Math.hypot(q[0]-p[0],q[1]-p[1])/4;
    builder.addQuad(dark,point([p[0],p[1],floor]),point([q[0],q[1],floor]),
      point(q),point(p),[0,0],[w,0],[w,(q[2]-floor)/4],[0,(p[2]-floor)/4],n,null,true);
  };
  const front=[dz,0,-dx],right=[dx,0,dz];
  const rim=base+b.h+.42,eave=rim+.04,ridge=rim+.72;
  const left=-.19,end=203.92,north=1.36,south=15.81,mid=(north+south)/2;
  const A=[left,north,eave],B=[end,north,eave],C=[end,south,eave],D=[left,south,eave];
  const M=[left+mid-north,mid,ridge],N=[end-mid+north,mid,ridge];
  face(A,B,N,M);face(D,M,N,C);face(A,M,D);face(B,C,N);
  skirt(A,B,front);skirt(B,C,right);skirt(C,D,flip(front));skirt(D,A,flip(right));

  const soffit=[A,B,C,D].map(([u,v])=>point([u,v,base+b.h-.015]));
  builder.addQuad(dark,...soffit,[0,0],[1,0],[1,1],[0,1],flip(up));

  // The main ridge meets a diagonal fold at each housing. Both resulting
  // roof planes use the same material as the long slope, unlike the white
  // flat caps across the street at 1062.
  for(const room of rooms){
    const u=room.x*dx+room.z*dz-a;
    const tip=rim+room.rise;
    const P=[u-2.19,4.62,tip-.12],Q=[u+2.19,4.62,tip];
    const R=[u+2.19,mid,ridge+.025],S=[u-2.19,mid,tip-.08];
    face(P,Q,S);face(S,Q,R);
    skirt(P,Q,front);skirt(Q,R,right);skirt(R,S,flip(front));skirt(S,P,flip(right));
  }
  return true;
}

// The flat canopy over each short approach extends to ≈2.3 m. On the
// opposite side an inclined cover continues the standard landing canopy.
// A least-squares fit to the 12 SRF1 runs gives slopes -0.58…-0.65 and
// Y=2.74 m over the foot. The slim frames and infill finish are estimates.
export function renderRimavaCovers(b,builder,stairs,x,z,tx,tz,courtyard){
  if(b.i!==2350&&b.i!==2310&&b.i!==2309&&b.i!==933)return;
  const {ground,half,lip,foot}=stairs;
  const first=lip+.03,last=courtyard?foot+.05:2.31;
  const near=b.i===933?stairs.base+2.55:ground+(courtyard?4.4:3.43);
  const far=ground+(courtyard?2.74:3.43);
  const front=[-tz,0,tx],right=[tx,0,tz];
  const pos=(u,d,y)=>[x+tx*u-tz*d,y,z+tz*u+tx*d];
  const face=(key,q,n)=>builder.addQuad(key,...q,[0,0],[1,0],[1,1],[0,1],n,null,true);
  function sheet(key,l,r,top,depth){
    const ring=h=>[pos(l,first,near+h),pos(r,first,near+h),pos(r,last,far+h),pos(l,last,far+h)];
    const p=ring(top),q=ring(top-depth);
    face(key,p,up);face(key,q,flip(up));
    for(const [j,n] of [flip(front),right,front,flip(right)].entries()){
      const k=(j+1)%4;face(key,[p[j],p[k],q[k],q[j]],n);
    }
  }
  const w=half+.028;
  sheet(b.i===933?'burgundyRoof':courtyard?'glassCurtain':'pavilionRoof',-w,w,0,courtyard?.044:.084);
  const rails=courtyard?[-w,-w/3,w/3,w]:[-w,w];
  for(const u of rails)sheet(dark,u-.025,u+.025,.018,.105);

  // An outer lintel and two uprights attach to the same step envelope
  // used by the vehicle collision grid. No posts outside the railings.
  function box(l,r,low,high,d,e){
    const ring=y=>[pos(l,d,y),pos(r,d,y),pos(r,e,y),pos(l,e,y)];
    const lo=ring(low),hi=ring(high);
    face(dark,hi,up);face(dark,lo,flip(up));
    for(const [j,n] of [flip(front),right,front,flip(right)].entries()){
      const k=(j+1)%4;face(dark,[lo[j],lo[k],hi[k],hi[j]],n);
    }
  }
  box(-w-.025,w+.025,far-.115,far+.016,last-.065,last+.015);
  if(courtyard){
    for(const s of [-1,1]){
      const u=s*(half-.085);
      box(u-.036,u+.036,ground+.10,far-.015,foot-.12,foot-.045);
    }
  }
}

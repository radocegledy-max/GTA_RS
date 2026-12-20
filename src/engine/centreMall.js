// #2132. Along p[2]→p[3] in metres, depth positive towards the trees.
// centre.bin.gz covers the first 22 m (18,288 roof samples inside a 0.5 m
// inset). Roof levels 8.8–9.1, 12.8–13.4 and 16.1 m above yg+.14. The
// mirrored wing and two raised skylights are visible in GKÚ/NLC 2024.
// Registered SRF1 fixes both outer decks, columns and front glazing.
// Side cladding, hidden supports and individual mullions are approximations.
const plaster=[.77,.76,.72], fascia=[.51,.54,.58], steel=[.14,.16,.18],
  felt=[.24,.32,.30], frame=[.33,.36,.38], dark=[.065,.077,.095],
  blue=[.093,.16,.225], glass=[.132,.207,.216], brick=[.33,.132,.087];

export function renderCentreMall(b,builder,dem,colliderGrid){
  if(b.i!==2132 || b.p.length!==4 || b.ho?.length || b.rf?.m!=='flat')return false;
  const [A,B,C,D]=b.p;
  const len=([x,z],[a,c])=>Math.hypot(a-x,c-z);
  const L=len(C,D), W=36.59;
  if(Math.abs(L-53.58)>.18||Math.abs(len(C,B)-W)>.18||Math.abs(len(A,D)-W)>.18)return false;
  const base=b.yg+.14, scale=(b.h+.42)/16.13;
  // Bilinear mapping preserves all four original corners.
  const at=(u,v)=>C.map((n,j)=>{
    const x=n+(D[j]-n)*u/L;
    return x+(B[j]+(A[j]-B[j])*u/L-x)*v/W;
  });
  const point=([u,v,h])=>{
    const [x,z]=at(u,v);
    return [x,base+scale*h,z];
  };
  const top=(l,r,f,k,h,color,down=false,key='plasterClean')=>{
    const pts=[[l,f,h],[r,f,h],[r,k,h],[l,k,h]];
    builder.addQuad(key,...pts.map(point),...pts.map(([u,v])=>[u/4,v/4]),[0,down?-1:1,0],color);
  };
  const panel=(l,f,r,k,lo,hi,color,key='plasterClean')=>{
    const [x,z]=at(l,f),[a,c]=at(r,k),w=Math.hypot(a-x,c-z);
    const pts=[[l,f,lo],[r,k,lo],[r,k,hi],[l,f,hi]];
    builder.addQuad(key,...pts.map(point),[0,0],[w/3,0],[w/3,(hi-lo)/3],[0,(hi-lo)/3],
      [(z-c)/w,0,(a-x)/w],color);
  };
  function box(l,r,f,k,lo,hi,color,bottom=false){
    panel(l,f,r,f,lo,hi,color);
    panel(r,f,r,k,lo,hi,color);
    panel(r,k,l,k,lo,hi,color);
    panel(l,k,l,f,lo,hi,color);
    top(l,r,f,k,hi,color);
    if(bottom)top(l,r,f,k,lo,frame,true);
  }
  function curtain(l,r,f,lo,hi,n,color){
    const step=(r-l)/n;
    for(let i=0;i<n;i++){
      const x=l+i*step;
      panel(x,f,x+step,f,lo,hi,color,'sashPane');
      box(x-.028,x+.028,f-.067,f+.012,lo,hi,steel);
    }
    box(r-.028,r+.028,f-.067,f+.012,lo,hi,steel);
    for(const y of [lo,hi-.07])box(l,r,f-.052,f+.018,y,y+.07,steel);
  }
  const corner=13.3, shop=-2.51, over=-3.84;
  const projection=[[corner,0],[corner,shop],[L,shop],[L,0]].map(([u,v])=>at(u,v));
  colliderGrid?.addPolygon(projection);
  colliderGrid?.addCeiling?.([[corner,shop],[corner,over],[L,over],[L,shop]].map(([u,v])=>at(u,v)),base+4.49*scale);

  // The short ends have separate glazed returns. In pass 43 the posts
  // repeat at 1.22–1.25 m through three levels, except for the opaque
  // cladding around the right upper corner. Stop at the last clear post.
  function endWall(left,level,start,lo,hi){
    const u=left?0:L;
    function strip(a,b,y,t,col,key){
      if(left)panel(u,b,u,a,y,t,col,key);
      else panel(u,a,u,b,y,t,col,key);
    }
    const floor=[.91,4.76,9.21][level],head=[4.31,8.48,12.41][level];
    const spans=left?[[.94,7.04],[13.7,19.85]]:level===0?[[0,6.04],[13.7,19.85]]:[[13.7,19.85]];
    const a=left?u-.065:u-.015,b=left?u+.015:u+.065;
    let last=start;
    for(const [v,w] of spans){
      strip(last,v,lo,hi,plaster);
      strip(v,w,lo,floor,fascia);
      strip(v,w,head,hi,fascia);
      const pitch=(w-v)/5;
      for(let j=0;j<=5;j++){
        const x=v+j*pitch;
        if(j<5)strip(x,x+pitch,floor,head,level===0?glass:blue,'sashPane');
        box(a,b,x-.041,x+.041,floor,head,steel);
      }
      for(const y of [floor,head-.09])box(a,b,v,w,y,y+.09,frame);
      last=w;
    }
    strip(last,W,lo,hi,plaster);
    if(!left && level>0)box(u+.008,u+.088,start+.06,7.64,floor,head,level===1?frame:steel);
  }

  // The left pier stays flush. The store projects 2.5 m towards the
  // pavement and the first-floor fascia cantilevers a further 1.33 m.
  panel(0,0,corner,0,-1.7,9.1,fascia);
  panel(corner,0,corner,shop,-1.7,4.49,plaster);
  panel(corner,0,corner,over,4.49,9.1,plaster);
  endWall(true,0,0,-1.7,4.49);
  endWall(true,1,0,4.49,9.1);
  panel(L,W,0,W,-1.7,9.1,fascia);
  endWall(false,0,shop,-1.7,4.49);
  endWall(false,1,over,4.49,9.1);
  top(corner,L,over,shop,4.49,frame,true);
  panel(corner,shop,L,shop,-1.7,.91,brick);
  curtain(corner,L,shop,.91,4.49,27,glass);
  box(corner,L,shop-.08,shop+.03,3.31,3.39,steel);
  box(corner,L,over-.07,shop+.03,4.49,4.76,frame);
  curtain(corner,21.8,over,4.76,8.48,9,blue);
  // Long opaque printed strip in the scan. Use neutral cladding here,
  // since individual campaigns cannot be identified reliably.
  panel(21.8,over,L,over,4.76,8.48,fascia);
  for(let i=0;i<=8;i++){
    const u=21.8+i*(L-21.8)/8;
    box(u-.044,u+.044,over-.052,over+.06,4.76,8.48,frame);
  }
  panel(corner,over,L,over,8.48,9.1,plaster);
  box(corner,L,over-.14,over+.045,8.91,9.17,frame);
  // Glazed opening in the end pier, with its threshold on the street.
  const ground=dem.surfaceAt(...at(10.49,0));
  const sill=Math.max(-.85,(ground-base-.025)/scale);
  curtain(8.76,12.25,-.052,sill,3.31,3,glass);
  box(8.65,12.38,-.6,.01,3.32,3.51,fascia,true);
  box(0,corner,-.39,.02,8.91,9.17,plaster,true);
  top(0,corner,0,W,9.1,plaster);
  top(corner,16.95,over,W,9.1,plaster);
  top(36.53,L,over,W,9.1,plaster);

  // The roof between the wings drains towards the rear. The laser
  // strip crosses the first 4.5 m of this span, so the fall across the
  // far side and the underside of the skylights are interpolations.
  const breaks=[[over,9.1],[0,9.04],[21,8.805],[W,8.755]];
  for(let i=1;i<breaks.length;i++){
    const [f,h]=breaks[i-1],[k,t]=breaks[i];
    const a=point([16.95,f,h]),b=point([16.95,k,t]),d=Math.hypot(a[0]-b[0],a[2]-b[2]);
    const dy=b[1]-a[1],norm=Math.hypot(d,dy);
    builder.addQuad('plasterClean',a,point([36.53,f,h]),point([36.53,k,t]),b,
      [0,f/4],[4.895,f/4],[4.895,k/4],[0,k/4],
      [(a[0]-b[0])*dy/d/norm,d/norm,(a[2]-b[2])*dy/d/norm],plaster);
  }
  panel(16.95,over,16.95,W,8.74,9.1,plaster);
  panel(36.53,W,36.53,over,8.74,9.1,plaster);
  panel(16.95,W-.06,36.53,W-.06,8.74,9.1,fascia);
  top(16.95,36.53,W-.06,W,9.1,fascia);
  // Rear housing: left portion measured at 11.76 m. The outer end at
  // u=25.2 and the back edge follow the outline in GKÚ/NLC imagery.
  box(16.951,25.2,33.36,W-.03,8.74,11.67,fascia);
  box(16.951,25.26,33.31,W+.02,11.67,11.76,frame);

  // Measured front edges of the two separate concrete canopies, from
  // the underside returns in pass 43. Shorter bands near the curved
  // inside corners preserve the different bows on the left and right.
  function canopy(l,r){
    const left=l===0;
    const edge=left?[[0,1],[4,1],[5,.49],[6,.17],[7,.02],[8,-.08],[9,-.11],[10,-.1],[11,-.03],
      [12,.13],[13,.38],[14,.72],[14.5,.92],[15,1.19],[15.5,1.78],[16,2.52],[16.4,3.34],
      [16.68,4.12],[16.86,4.88],[r,5.3]]:
      [[0,1],[4.3,1],[5,.67],[6,.23],[7,-.09],[8,-.37],[9,-.48],[10,-.56],[11,-.55],
       [12,-.38],[13,-.09],[14,.38],[14.5,.65],[15,.95],[15.5,1.36],[16,2.1],
       [16.4,2.98],[16.68,3.65],[16.87,4.44],[r-l,5.06]].map(([x,y])=>[r-x,y]).reverse();
    const back=13.63;
    for(let i=1;i<edge.length;i++){
      const [x,y]=edge[i-1],[u,v]=edge[i];
      panel(x,y,u,v,15.87,16.13,plaster);
      for(const [height,dir] of [[15.87,-1],[16.13,1]]){
        const pts=[[x,y,height],[u,v,height],[u,back,height],[x,back,height]];
        builder.addQuad('plasterClean',...pts.map(point),...pts.map(([a,c])=>[a/4,c/4]),
          [0,dir,0],dir<0?frame:plaster);
      }
    }
    panel(l,back,l,edge[0][1],15.87,16.13,plaster);
    panel(r,edge.at(-1)[1],r,back,15.87,16.13,plaster);
    panel(r,back,l,back,15.87,16.13,plaster);
    // The corner housings rise slightly toward the rear. Airborne
    // returns resolve the left slope, pass 43 and the ortho show the
    // matching exterior on the right. Hidden return depths are estimates.
    const a=left?-.16:r-5.39,c=left?5.39:r+.16;
    const front=9.33,end=13.92;
    box(left?2.19:r-5.24,left?5.24:r-2.19,end-.02,15.07,12.89,15.18,frame);
    const shell=[[a,front,16.63],[c,front,16.63],[c,end,16.92],[a,end,16.92]];
    for(let i=0;i<4;i++){
      const A=shell[i],B=shell[(i+1)%4];
      const [x,,z]=point(A),[xx,,zz]=point(B),d=Math.hypot(xx-x,zz-z);
      const pts=[[A[0],A[1],12.89],[B[0],B[1],12.89],B,A];
      builder.addQuad('plasterClean',...pts.map(point),[0,0],[d/3,0],[d/3,1],[0,1],
        [(z-zz)/d,0,(xx-x)/d],fascia);
    }
    const [x,,z]=point(shell[0]),[xx,,zz]=point(shell[3]);
    const rise=(16.92-16.63)*scale,d=Math.hypot(xx-x,zz-z),norm=Math.hypot(d,rise);
    builder.addQuad('plasterClean',...shell.map(point),[0,0],[2,0],[2,2],[0,2],
      [(x-xx)*rise/d/norm,d/norm,(z-zz)*rise/d/norm],frame);
  }

  // Three horizontal stripes: glazed upper wall, open rail, then a
  // freestanding concrete sun roof. Do not extrude a solid fourth storey.
  const whiteDuct=[.82,.85,.85];
  function wing(l,r,f,columns){
    endWall(l===0,2,f,9.1,12.89);
    if(l===0)panel(r,f,r,W,9.1,12.89,plaster);
    else panel(l,W,l,f,9.1,12.89,plaster);
    panel(r,W,l,W,9.1,12.89,fascia);
    if(l===0){
      panel(l,f,r,f,9.1,12.89,plaster);
      for(const x of [3.1,7.77,12.81])curtain(x-.92,x+.92,f-.045,10.07,12.38,2,blue);
    }else{
      panel(l,f,r,f,9.1,9.77,fascia);
      curtain(l,r,f,9.77,12.89,14,blue);
    }
    top(l,r,f,13.63,12.89,fascia);
    top(l,r,13.63,W,12.89,felt);
    box(l,r,f-.39,f+.16,12.46,12.99,plaster,true);
    for(let i=0;i<=11;i++){
      const u=l+.11+(r-l-.22)*i/11;
      box(u-.034,u+.034,f-.21,f-.145,12.98,14.08,steel);
    }
    for(const h of [13.27,14.01])box(l,r,f-.24,f-.115,h,h+.081,frame);
    for(const u of columns)for(const v of [1.28,12.66])
      box(u-.19,u+.19,v-.21,v+.21,12.89,15.87,plaster);
    canopy(l,r);
    for(const u of [l,r-.19]) box(u,u+.19,13.63,W,12.89,13.43,fascia);
    box(l+.19,r-.19,W-.18,W,12.89,13.43,fascia);
    // Two distinct duct runs per wing. The return bend points left
    // on one and right on the other. The right outlet is farther from
    // the main line than the left one in the GKÚ/NLC orthophoto.
    // Elevations are measured on the west wing only. Support profiles
    // and the unobserved outboard contour are approximate.
    const left=l===0,x=left?12:41.88,y=left?9.12:46.34;
    for(const v of [27.9,31.8,35.6])box(x-.5,x+.5,v-.1,v+.1,12.89,13.073,steel);
    box(x-.86,x+.86,27.28,31.22,13.07,14.76,whiteDuct,true);
    box(x-.73,x+.73,31.22,33.78,13.07,14.88,whiteDuct,true);
    box(x-.61,x+.61,33.78,35.51,13.07,14.69,whiteDuct,true);
    box(x-.57,x+.57,35.51,37.28,13.5,14.41,whiteDuct,true);
    // Downturn against the outside of the parapet. The elbow height
    // is measured. The run below roof level is obscured from the air.
    for(const u of [x,y])box(u-.52,u+.52,36.61,37.25,12.83,13.5,frame,true);
    for(const v of [32.35,34.65])box(y-.46,y+.46,v-.11,v+.11,12.89,13.046,steel);
    box(y-.66,y+.66,31.59,35.55,13.04,14.07,whiteDuct,true);
    box(y-.59,y+.59,35.55,37.31,13.5,14.44,whiteDuct,true);
    const start=left?y+.66:x+.73,end=left?x-.73:y-.66;
    box(start,end,31.49,32.96,13.053,14.068,whiteDuct,true);
    for(const v of [28.13,29.24,30.35])box(x-.865,x+.865,v-.019,v+.019,14.746,14.785,frame);
    for(const v of [32.48,33.89,35.05])box(y-.666,y+.666,v-.019,v+.019,14.034,14.089,frame);
  }
  wing(0,16.95,.36,[.34,6.48,14.55]);
  wing(36.53,L,-2.53,[38.73,46.91,53.31]);

  // Eight thin supports stand above the decks. The rear tips are only
  // partly visible. Stop at the last return of each group. The sections
  // resolve no crosspieces, and the rod thickness is approximate.
  builder.antennaPass?.(true);
  for(const [x,v,lo,hi] of [[1.1,2.71,16.1,20.86],[14.65,3.17,16.1,20.97],
    [38.57,2.66,16.1,20.86],[52.24,3.53,16.1,20.86],[.71,12.67,16.74,20.3],
    [15.79,12.49,16.1,19.97],[37.75,12.27,16.1,18.33],[52.69,12.78,16.74,20.52]])
    box(x-.038,x+.038,v-.038,v+.038,lo,hi,steel);
  builder.antennaPass?.(false);

  // Two rectangular roof lights along the depth axis of the centre span.
  for(const [f,k] of [[7.31,16.13],[17.95,28.27]]){
    box(23.18,30.42,f,k,8.74,10.31,fascia);
    for(let j=0;j<2;j++){
      const u=23.18+j*3.62;
      top(u+.12,u+3.5,f+.14,k-.14,10.326,blue,false,'sashPane');
    }
    for(let j=0;j<=6;j++){
      const v=f+.13+(k-f-.26)*j/6;
      box(23.22,30.38,v-.054,v+.054,10.31,10.44,frame);
    }
    box(26.72,26.89,f,k,10.31,10.47,dark);
  }
  return true;
}

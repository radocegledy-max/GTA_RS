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

  // The left pier stays flush. The store projects 2.5 m towards the
  // pavement and the first-floor fascia cantilevers a further 1.33 m.
  panel(0,0,corner,0,-1.7,9.1,fascia);
  panel(corner,0,corner,shop,-1.7,4.49,plaster);
  panel(corner,0,corner,over,4.49,9.1,plaster);
  panel(0,W,0,0,-1.7,9.1,plaster);
  panel(L,W,0,W,-1.7,9.1,fascia);
  panel(L,shop,L,W,-1.7,4.49,plaster);
  panel(L,over,L,W,4.49,9.1,plaster);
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
  top(corner,L,over,W,9.1,plaster);

  // Three horizontal stripes: glazed upper wall, open rail, then a
  // freestanding concrete sun roof. Do not extrude a solid fourth storey.
  function wing(l,r,f,columns){
    panel(l,W,l,f,9.1,12.89,plaster);
    panel(r,f,r,W,9.1,12.89,plaster);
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
    box(l,r,.83,13.63,15.87,16.13,plaster,true);
    for(const u of [l,r-.19]) box(u,u+.19,13.63,W,12.89,13.43,fascia);
    box(l+.19,r-.19,W-.18,W,12.89,13.43,fascia);
    // Airborne returns over the rear wing match the pale service duct
    // and its bend on the orthophoto. They are below the main crest.
    const x=l===0?l+11.7:r-11.7;
    for(const v of [27.9,31.8,35.6])box(x-.5,x+.5,v-.1,v+.1,12.89,13.04,steel);
    box(x-.72,x+.72,27.56,36.03,13.04,14.31,plaster,true);
    box(x-3.32,x-.72,32.96,34.41,13.04,14.31,plaster,true);
  }
  wing(0,16.95,.36,[.34,6.48,14.55]);
  wing(36.53,L,-2.53,[38.73,46.91,53.31]);

  // Two rectangular roof lights along the depth axis of the centre span.
  for(const [f,k] of [[7.31,16.13],[17.95,28.27]]){
    box(23.18,30.42,f,k,9.1,10.31,fascia);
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

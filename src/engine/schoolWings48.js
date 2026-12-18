// P. Dobšinského 38A and Rožňavská 29. SRF1 heights from the continuous
// wall caps, checked against the bright and dark GKÚ HRES roof strips.
// Axes in the notes are the longest straight edge (U) and its left normal
// (V), translated so min(U)=min(V)=0. All edge numbers remain those of b.p.
const mix=([x,z],[a,c],t)=>[x+(a-x)*t,z+(c-z)*t];

export function schoolRing48(b){
  if(b.i!==2596)return b.p;
  const p=b.p;
  // Three cadastral extensions into the courtyard. The street cloud
  // contains paving at y≈0.3 inside each. The two actual window ribbons
  // continue behind them at V≈6.96 with the floor band at V≈6.84.
  return [...p.slice(0,9),mix(p[8],p[9],.878),
    mix(p[12],p[13],.36),p[13],p[14],mix(p[14],p[15],.622),
    mix(p[20],p[21],.517),p[21]];
}

export function schoolWings48(b,parts){
  const {face,solid,standard,deck,bays,regular,paint}=parts;
  const p=b.p,h=b.h;
  if(b.i===3082){
    // Median pavement +.79 m. West, link and both classrooms end at
    // raw y=5.43, 5.11 and 9.11. Ignore high foliage behind the school.
    const delta=h-7.9,west=4.22+delta,link=3.9+delta;
    const light=paint('e1d8cc'),warm=paint('d5b9ab');
    const wall=(i,top,cells=[],tint=light)=>face(p[i],p[(i+1)%p.length],top,cells,tint);
    wall(3,west);
    wall(4,west,bays([4.77,7.4,10.58],2.08,[[1.01,3.01]]));
    for(const i of [2,5,6,7,8,9])wall(i,west);
    for(const i of [0,13,18,19])wall(i,link,[],warm);

    // Repeated window piers on the long classroom faces. The hidden
    // sections behind the trees follow the measured visible cadence.
    const rows=[[1.16,3.17],[4.96,6.79]];
    wall(1,h,bays(regular(1.69,3.01,6),2.13,rows));
    wall(17,h,bays(regular(1.65,3.04,6),2.13,rows));
    wall(11,h,bays(regular(1.54,3.01,6),2.13,rows));
    wall(15,h,bays(regular(1.85,3.09,6),2.13,rows));
    for(const i of [10,12,14,16])wall(i,h);
    solid(p[2],p[10],west+.42,h,light);
    solid(p[13],p[1],link+.42,h,light);
    solid(p[18],p[14],link+.42,h,light);

    deck(p.slice(2,11),west+.42);
    deck([p[0],p[1],p[13],p[14],p[18],p[19]],link+.42);
    deck([p[1],p[2],p[10],p[11],p[12],p[13]],h+.42);
    deck(p.slice(14,19),h+.42);
    return;
  }

  // Rožňavská. The old 6.95 / 6.86 m estimates are supported by the
  // registered returns. Both wings continue down to the ground. The two
  // street entrances, posts and outer glazing are part of schoolFronts.
  const body=b.campus47.collision, [a,c,d,e]=[body[9],body[10],body[13],body[14]];
  const delta=h-3.38,mid=6.53+delta,east=6.44+delta,link=3.75+delta;
  const warm=paint('cbb7a4'),ivory=paint('dedbd1'),band=paint('d6a989');
  const stripes=(A,B,top,centres,width)=>{
    // The soffit line at y≈3.8 and the peach strip above the lower
    // openings are continuous. Hidden bays use the same pier spacing.
    const L=Math.hypot(B[0]-A[0],B[1]-A[1]);
    face(A,B,top,bays(centres,width,[[.85,2.54],[4.06,5.92]]),
      ivory,[{l:0,r:L,b:2.93,t:3.8,color:band}]);
  };

  standard(21);
  solid(p[0],p[1],-3,h,warm);
  face(p[1],p[2],h,bays([15.49,17.26,19.02],1.45,[[.91,2.58]]),warm);
  solid(p[2],p[3],-3,h,warm);
  solid(p[21],p[3],h+.42,mid,ivory);
  deck([p[0],p[1],p[2],p[3],p[21]],h+.42,true);

  // The return has one high opening rather than a stack of windows.
  face(e,p[21],mid,bays([1.54],1.45,[[4.01,5.18]]),ivory);
  stripes(d,e,mid,[3.57,9.33,15.14,21.04,27.15,33.48],5.16);
  face(p[3],p[4],mid,bays(regular(2.98,6.12,6),5.16,[[.85,2.54],[4.06,5.92]]),ivory);
  solid(p[4],p[14],link+.42,mid,ivory);
  solid(p[14],d,-3,mid,ivory);
  deck([p[21],p[3],p[4],p[14],d,e],mid+.42);

  for(const i of [4,5,6,13])solid(p[i],p[i+1],-3,link,warm);
  deck([p[14],p[4],p[5],p[6],p[7],p[13]],link+.42,true);

  solid(p[13],p[7],link+.42,east,ivory);
  face(p[7],p[8],east,bays(regular(3.43,6.1,3),5.16,[[.85,2.54],[4.06,5.92]]),ivory);
  solid(p[8],a,-3,east,ivory);
  stripes(a,c,east,[3.43,9.59,15.73],5.16);
  solid(c,p[13],-3,east,ivory);
  deck([p[13],p[7],p[8],a,c],east+.42,true);
}

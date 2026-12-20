// P. Dobšinského 38A and Rožňavská 29. SRF1 heights from the continuous
// wall caps, checked against the bright and dark GKÚ HRES roof strips.
// Axes in the notes are the longest straight edge (U) and its left normal
// (V), translated so min(U)=min(V)=0. All edge numbers remain those of b.p.
const mix=([x,z],[a,c],t)=>[x+(a-x)*t,z+(c-z)*t];

// The low western annex in runs 39/40 is at z=682.72..698.3.
// The rear corner of the far classroom is at x=-315.3, z=704.5,
// and the low entrance faces the street at z=679.3. Keep the
// survey frame for both covered walks and all original edge IDs.
// Carry the observed end offsets across the hidden rear jogs.
function outline3082(src){
  const p=src.slice();
  p[0]=[src[0][0],679.20];
  p[3]=[-363.50,682.72];
  p[4]=[-375.98,682.72];
  for(let i=6;i<=14;i++)p[i]=[src[i][0],src[i][1]-1.9];
  p[5]=[-376.13,698.30];
  p[15]=[-333.1,704.20];
  p[16]=[-315.30,704.56];
  p[17]=mix(src[17],src[18],1.45/Math.hypot(src[18][0]-src[17][0],src[18][1]-src[17][1]));
  p[19]=[-332.90,679.4];
  return p;
}

// Run 39 resolves two different wall planes on each classroom wing.
// Above raw Y=4.0, the parapets are at V=1.84 and 1.98. Below, the
// masonry returns to V=0 until U=12.16 on 1, after U=7.64 on 17.
// The short solid ends project on both storeys. Retain the original
// cadastral vertices and add only those ends to the collision outline.
function classroom3082(p,j){
  const [x,z]=p[j],[a,c]=p[j+1],len=Math.hypot(a-x,c-z);
  const dx=(a-x)/len,dz=(c-z)/len,west=j===1;
  const [lo,split,hi,depth]=west?[.20,12.16,18.23,1.84]:[1.48,7.64,18.30,1.98];
  const pt=(u,v=0)=>[x+dx*u-dz*v,z+dz*u+dx*v];
  const strip=(l,r)=>[pt(l),pt(l,depth),pt(r,depth),pt(r)];
  return {
    lo,split,hi,pt,west,
    roof:strip(lo,hi),
    lower:west?strip(split,hi):strip(lo,split),
    cover:west?strip(lo,split):strip(split,hi)
  };
}

export function schoolRing48(b){
  if(b.i===3082){
    const p=outline3082(b.p);
    return [...p.slice(0,2),...classroom3082(b.p,1).lower,
      ...p.slice(2,18),...classroom3082(b.p,17).lower,p[18],[-333.09,p[18][1]],p[19]];
  }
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
  const p=b.i===3082?outline3082(b.p):b.p,h=b.h;
  if(b.i===3082){
    // Median pavement +.79 m. West, link and both classrooms end at
    // raw y=5.43, 5.11 and 9.11. Ignore high foliage behind the school.
    const delta=h-7.9,west=4.22+delta,link=3.9+delta;
    const light=paint('e1d8cc'),warm=paint('d5b9ab');
    const wall=(i,top,cells=[],tint=light)=>face(p[i],p[(i+1)%p.length],top,cells,tint);
    // The four paired lights are on the short front, not the
    // uninterrupted west return. The small lower lights end at
    // raw y=2.55 on the front and both pairs on the east wall.
    const windows=(centres,w)=>bays(centres,w,[[1.10,3.16]]).map(q=>({
      ...q,mullions:[q.x],depth:.21,rail:.30
    }));
    wall(2,west,windows([3.84,7.48],2.28));
    wall(3,west,windows([1.62,4.78,7.79,10.88],2.20));
    for(const i of [4,5,6,7,8,9])wall(i,west);
    for(const i of [0,13])wall(i,link,[],warm);
    const corner=[-333.09,p[18][1]];
    solid(p[18],corner,-3,link,warm);
    solid(corner,p[19],-3,link,warm);

    // Low link, edge 19. Run 39 resolves two slender posts in
    // front of the door, an adjacent square reveal and the two
    // raised rails above the parapet. Rung spacing is inferred.
    wall(19,link,[
      {x:7.14,w:.93,b:0,t:2.16,type:'door',depth:.12,mullions:[]},
      {x:8.93,w:.98,b:1.28,t:2.33,depth:.29,mullions:[]}
    ],warm);
    const [x,z]=p[19],[a,c]=p[0],length=Math.hypot(a-x,c-z);
    const dx=(a-x)/length,dz=(c-z)/length,frame={x,z,dx,dz};
    const rect=(l,r,s,t)=>[[l,s],[l,t],[r,t],[r,s]].map(([u,v])=>[x+u*dx-v*dz,z+u*dz+v*dx]);
    const box=(u,v,b,t,w,d)=>parts.box(frame,u,v,b,t,w,d,'anthraciteMetal');
    // Kerb at raw y=5.59 above the link roof at 5.11.
    parts.box(frame,length/2,-.08,link+.41,link+.90,length,.19,'plasterClean',warm);
    box(6.81,.53,2.88,3.08,2.22,1.10);
    parts.ceiling(rect(5.70,7.92,0,1.08),2.88);
    for(const u of [5.96,7.72]){
      box(u,.89,-.30,2.88,.09,.09);
      parts.column(rect(u-.045,u+.045,.845,.935));
    }
    for(const u of [1.00,1.64]){
      box(u,.21,1.44,5.91,.042,.054);
      box(u,-.04,5.86,5.91,.042,.54);
      for(const level of [1.62,2.86,4.02])box(u,.095,level,level+.039,.045,.22);
    }
    for(let n=0;n<11;n++)box(1.32,.21,1.56+n*.29,1.595+n*.29,.63,.039);

    // Outer classrooms have a covered walk behind the piers. The
    // ground floor and the upper story use separate window axes. The
    // outer bays behind trees follow the visible paired upper lights.
    const bottom=3.19+delta,upper=[4.77,6.85],ground=[1.11,3.10];
    const lights=(xs,start,w,row)=>bays(xs.map(u=>u-start),w,[row]).map(q=>({...q,
      mullions:[q.x],rail:.31,depth:.17}));
    const classroom=j=>{
      const {lo,split,hi,pt,west,roof,cover,lower}=classroom3082(b.p,j);
      const [L,A,B,R]=roof,[l,a,c,r]=lower;
      solid(p[j],L,-3,h,light);
      solid(R,p[j+1],-3,h,light);
      solid(L,A,bottom,h,light);
      solid(B,R,bottom,h,light);
      const axes=west?[2.06,5.08,8.17,11.16,14.18,16.84]:[3.42,5.84,8.83,11.49,14.14,17.14];
      face(A,B,h,lights(axes,lo,2.14,upper),warm,[],bottom);
      solid(l,a,-3,bottom,light);
      solid(c,r,-3,bottom,light);
      face(a,c,bottom,lights(west?[14.18,16.84]:[3.42,5.84],west?split:lo,2.14,ground),warm);
      const [start,end]=west?[lo,split]:[split,hi];
      face(pt(start),pt(end),bottom,lights(west?[4.04,7.95,11.03]:[9.52,12.43,16.32],start,1.93,ground),light);
      deck(cover,bottom,false,true);
      parts.ceiling(cover,bottom);
      // The unbroken support on edge 1 spans U=6.06..6.76. The foot
      // opposite is visible at U=13.37..13.94. Its top is obscured.
      const centre=west?6.41:13.66,radius=west?.35:.29;
      const column=[pt(centre-radius,1.1),pt(centre-radius,1.59),
        pt(centre+radius,1.59),pt(centre+radius,1.1)];
      column.forEach((v,k)=>solid(v,column[(k+1)%4],-2,bottom,light));
      parts.column(column);
      return roof;
    };
    const westRoof=classroom(1),eastRoof=classroom(17);
    const rows=[[1.16,3.17],[4.96,6.79]];
    wall(11,h,bays(regular(1.54,3.01,6),2.13,rows));
    // Rear of the east wing. The upper course ends in a
    // narrow single pane and a 2.2 m pair. Only the upper
    // openings resolve here. Keep the lower modules aligned
    // with the opposite class wing within the observed span.
    const back=[1.49,4.43,7.37,10.31,13.25,16.19];
    wall(15,h,[
      ...bays(back,2.13,[rows[0]]),
      ...bays([1.49,4.43,7.73,10.15,16.11],2.14,[rows[1]]),
      ...bays([13.37],.94,[rows[1]])
    ]);
    for(const i of [10,12,14,16])wall(i,h);
    solid(p[2],p[10],west+.42,h,light);
    solid(p[13],p[1],link+.42,h,light);
    solid(p[18],p[14],link+.42,h,light);

    deck(p.slice(2,11),west+.42);
    deck([p[0],p[1],p[13],p[14],p[18],corner,p[19]],link+.42);
    deck([p[1],...westRoof,p[2],p[10],p[11],p[12],p[13]],h+.42);
    deck([...p.slice(14,18),...eastRoof,p[18]],h+.42);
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

  // Rožňavská 29. Five distinct returns in run 46. The square curb
  // on the middle slab and the two outlets on the low slab also show
  // in GKÚ HRES. U runs from p1 towards p2, V inwards. The widths
  // of thin pipes and the flashings are estimates. Leave the second
  // bright patch on the far wing unresolved (no height samples).
  const [x,z]=p[1],L=Math.hypot(p[2][0]-x,p[2][1]-z);
  const frame={x,z,dx:(p[2][0]-x)/L,dz:(p[2][1]-z)/L};
  const flashing=paint('656666'),zinc=paint('aab0af');
  const box=(u,v,bottom,top,w,d,tint,key='anthraciteMetal')=>
    parts.box(frame,u,-v,bottom+delta,top+delta,w,d,key,tint);
  const outlet=(u,v,base,top,w,d)=>{
    box(u,v,base-.012,base+.075,w+.17,d+.17,flashing);
    box(u,v,base+.075,top-.055,w,d,zinc);
    box(u,v,top-.055,top,w+.055,d+.055,flashing);
  };
  outlet(.89,.81,3.8,4.97,.145,.16);
  outlet(19.89,6.61,3.8,4.81,.18,.21);
  outlet(23.55,8.44,3.8,4.65,.62,.65);
  box(27.15,7.10,6.94,7.28,1.52,1.28,paint('b9af95'),'plasterClean');
  box(27.15,7.10,7.28,7.37,1.65,1.41,paint('ebe5cd'),'plasterClean');
  outlet(27.80,7.06,7.37,7.85,.19,.33);
  outlet(29.12,9.20,6.95,7.53,.20,.82);
}

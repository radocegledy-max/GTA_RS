import {schoolRing48,schoolWings48} from './schoolWings48.js';
import earcut from 'earcut';
import {roofBox} from './rimava.js';
import {Color} from 'three';
import {renderSchoolFront,schoolFace,dobsinskeho1280} from './schoolFronts.js';

// P. Dobšinského. Street SRF1 heights are relative to yg+.14. The
// height of the classroom slabs is taken from the long, level returns,
// excluding branches and short isolated returns above the parapet.
// The middle school wing is darker in the GKÚ high-resolution ortho.
// Retain b.p, its edge numbers and atlas coordinates for inspection.
const profiles={
  3082:{n:20,h:7.9},
  2596:{n:22,h:3.38},
  1280:{n:29,h:10.58}, // cap 11.00, link 7.72, entries 4.36 and 3.80
  1281:{n:10,h:10.77}, // 11.51 less .32 m median local pavement bias
  1282:{n:6,h:10.72},  // 11.37 less .23 m pavement bias
  // The two low links meet the classroom wings at both ends. The
  // light roof strips in GKÚ HRES do not carry a hip or a mansard.
  1283:{n:12,h:3.46,link:true}, // 4.12 less .24 m pavement bias
  1284:{n:5,h:3.26,link:true},  // 4.07 less .39 m (north pavement)
};
const mix=([x,z],[a,c],t)=>[x+(a-x)*t,z+(c-z)*t];
function collisionRing(b){
  if(b.i===1281){
    // U 17.03–27.19. The projecting 2.55 m cadastral rectangle has
    // returns at pavement level only. All three courses continue behind it.
    return b.p.filter((_,i)=>i!==6&&i!==7);
  }
  if(b.i===1283){
    // U 3–6.2 and 15.15–18.37. The apparent projections have
    // pavement returns. The low wall at V 3.0 continues behind both.
    return [b.p[0],b.p[1],b.p[10],b.p[11]];
  }
  if(b.i!==1280)return schoolRing48(b);
  const p=b.p.slice();
  // Recessed entries under the canopies, not solid three-storey boxes.
  p[17]=mix(p[16],p[17],.456);
  p[18]=mix(p[19],p[18],.456);
  p[25]=mix(p[24],p[25],.434);
  p[26]=mix(p[27],p[26],.434);
  return p;
}

export function prepareCampus47(models){
  for(const b of models){
    const p=profiles[b.i];
    if(!p||b.p.length!==p.n||b.ho?.length||b.airborneRoof)continue;
    if(p.link){
      if(b.c!=='house'||b.use!=='publicServices')continue;
      b.c='commercial';
      b.rf={m:'flat'};
      b.r='roofFlatWhite';
      b.w='plasterClean';
    }else if(b.c!=='commercial'||b.rf?.m!=='flat')continue;
    b.campus47={collision:collisionRing(b)};
    b.h=p.h;
    if(b.i===2596){
      b.reviewedEave=p.h;
      b.surveyRidge=6.95;
      b.rise=3.57;
    }
    b.estimate={source:'scan',h:b.h};
    b.calibrated=false;
  }
}

const paint=s=>new Color('#'+s).toArray();
const pale=paint('ded6c6'),cream=paint('dfd5ba'),edge=paint('aba290');
const panel=(x,w,b,t,type='light')=>({x,w,b,t,type});
const regular=(u,d,n)=>Array.from({length:n},(_,i)=>u+i*d);
const bays=(xs,w,rows)=>rows.flatMap(([b,t])=>xs.map(x=>panel(x,w,b,t)));
const early=dobsinskeho1280;
// Where the cloud shows a continuous deep ribbon but not all mullions,
// the inner divisions are interpolated between the visible piers.
const strips={
  '1280_6':bays([1.37,4.14,6.91,9.66],2.17,early),
  '1280_11':bays([1.56,4.14,6.73,9.37,12.05],2.11,early.slice(1)),
};

// P. Dobšinského. The panel seams and the narrow raised panel are
// visible in photos 1280_13, 1282_3 and scan 1281_9. Pass 48 puts the panel
// .05–.08 m ahead of adjacent plaster. The other ends only have a scan.
// U, inward distance, raw mast tip and start of the decorative strip.
const schoolEnds={
  '1280_0':[5.50,.45,12.60,3.10],
  '1280_13':[5.14,.98,12.28,5.63],
  '1280_21':[5.01,.61,12.44,null],
  '1282_3':[5.06,.76,12.97,5.58],
  '1281_9':[null,null,null,5.58],
};
function panelEnd(b,i,builder,base){
  const [u,d,tip,relief]=schoolEnds[b.i+'_'+i];
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length],L=Math.hypot(a-x,c-z);
  const dx=(a-x)/L,dz=(c-z)/L,frame={x,z,dx,dz};
  const joint=paint('716e67'),skirt=paint('a39f94');
  const bar=(l,r,s,t,v,y,color)=>roofBox(builder,frame,(l+r)/2,(v+y)/2,
    base+s,base+t,r-l,y-v,'plasterClean',color);
  // Four horizontal courses below the full-height upright slabs.
  const first=b.i===1280?3.73:3.85;
  bar(.012,L-.012,-.52,first-2.67,-.008,.022,skirt);
  for(const yy of [first-2.66,first-1.19,first])
    bar(.012,L-.012,yy-.014,yy+.014,-.002,.013,joint);
  for(const m of [3.39,5.66])bar(m-.014,m+.014,first-2.65,first-.014,-.002,.013,joint);
  for(let n=0;n<9;n++){
    const m=1.04+1.15*n;
    if(relief!==null&&m>relief+.10&&m<relief+2.28)continue;
    bar(m-.012,m+.012,first+.014,b.h,-.002,.013,joint);
  }
  if(relief!==null){
    bar(relief,relief+2.39,first+.025,b.h,-.006,b.i===1281?.045:.065,paint('b9b1a6'));
    // Only the main strokes of the relief are legible. Keep them on
    // the photographed faces. The opposite scan cannot resolve them.
    const marks=i===3?[[.82,2.13,1.14],[1.14,1.97,1.31],[.82,1.68,1.45],
      [.56,1.79,2.17],[.15,2.10,3.09],[.12,1.72,3.26],[1.05,2.14,3.42]]:
      i===13?[[.62,1.79,1.06],[.35,1.87,1.21],[.32,1.91,2.16]]:[];
    for(const [l,r,y] of marks)
      bar(relief+l,relief+r,first+y,first+y+.032,.058,.081,joint);
  }
  // The neighbouring end at 1281_9 also has the panel but no mast.
  if(tip===null)return;
  // Narrow continuous returns in pass 48 above each parapet.
  // Local pavement is -.20 on the E-shaped school and +.23 on 1282.
  // Pass 24 is ~4 m higher throughout. Its duplicated walls are excluded.
  const peak=tip+(b.i===1280?.20:-.23);
  builder.antennaPass?.(true);
  roofBox(builder,frame,u,-d,base+b.h+.40,base+peak,.07,.07,'anthraciteMetal');
  builder.antennaPass?.(false);
}

// 1281_4, pass 48: an open cage on the narrow pier beside the stairs.
// Two rails at V=.43, side uprights near V=1 and a spine near V=1.40.
// Six horizontal clusters at 4.79, 6.31, 7.99, 9.59, 11.1 and 11.99.
// Subtract .32 for local paving. Interpreted as a roof ladder. Rung
// pitch, straps and metal sections are estimates below scan resolution.
function ladder1281(p,builder,base,grid){
  const [x,z]=p[4],[a,c]=p[5],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  const frame={x,z,dx,dz},steel=paint('979da3');
  const at=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v];
  const box=(u,v,lo,hi,w,d)=>roofBox(builder,frame,u,v,base+lo,base+hi,w,d,'plasterClean',steel);
  const rail=[[-.28,.43],[-.34,1],[-.20,1.30],[0,1.38],[.20,1.30],[.34,1],[.28,.43]];
  for(const [u,v] of rail)box(7.5+u,v,3.83,11.69,.035,.035);
  for(let i=0;i<25;i++){
    const y=4.01+i*.30;
    box(7.5,.43,y-.016,y+.016,.56,.035);
  }
  for(const y of [4.47,5.99,7.67,9.27,10.78,11.67]){
    if(y<11)for(const u of [7.22,7.78])box(u,.21,y-.024,y+.024,.045,.45);
    for(let i=1;i<rail.length;i++){
      const s=at(7.5+rail[i-1][0],rail[i-1][1]),t=at(7.5+rail[i][0],rail[i][1]);
      const w=Math.hypot(t[0]-s[0],t[1]-s[1]);
      roofBox(builder,{x:s[0],z:s[1],dx:(t[0]-s[0])/w,dz:(t[1]-s[1])/w},
        w/2,0,base+y-.02,base+y+.02,w+.01,.03,'plasterClean',steel);
    }
  }
  grid.addCeiling?.([at(7.14,0),at(7.14,1.4),at(7.86,1.4),at(7.86,0)],base+3.83);
}

export function renderCampus47(b,builder,dem,grid){
  if(!b.campus47)return false;
  const p=b.p,base=b.yg+.14,h=b.h;
  const body=b.campus47.collision;
  grid.addPolygon(body);
  const at=([x,z],t)=>[x,base+t,z];
  const length=(a,c)=>Math.hypot(a[0]-c[0],a[1]-c[1]);
  const solid=(a,c,lo,hi,rgb=pale,key='plasterClean')=>{
    const d=length(a,c);
    if(hi<=lo||d<.01)return;
    const N=[(a[1]-c[1])/d,0,(c[0]-a[0])/d];
    builder.addQuad(key,at(a,lo),at(c,lo),at(c,hi),at(a,hi),[0,0],[d/4,0],[d/4,(hi-lo)/4],[0,(hi-lo)/4],N,rgb);
  };
  const face=(a,c,top,cells=[],color=pale,bands=[],bottom=-3)=>{
    if(!schoolFace({...b,h:top},'campus',builder,base,dem,null,a,c,{color,cells,bands,bottom}))
      solid(a,c,bottom,top,color);
  };
  const standard=(i,j=(i+1)%p.length)=>{
    if(!renderSchoolFront(b,i,builder,base,dem,grid))face(p[i],p[j],h,strips[b.i+'_'+i],b.i===1280?cream:pale);
    if(schoolEnds[b.i+'_'+i])panelEnd(b,i,builder,base);
  };
  function deck(points,level,dark=false,soffit=false,thickness=.42){
    const indices=earcut(points.flat()),color=dark?[.64,.63,.61]:[.86,.86,.84];
    for(let i=0;i<indices.length;i+=3){
      const ps=indices.slice(i,i+3).map(k=>points[k]);
      // At the two projected wings a cap can include several
      // collinear original points. Skip only zero-area ears.
      const [[x,z],[a,c],[u,v]]=ps;
      if(Math.abs((a-x)*(v-z)-(c-z)*(u-x))<1e-8)continue;
      builder.addTri(soffit?'roofSoffit':'roofFlatWhite',...ps.map(q=>at(q,level)),
        ...ps.map(([x,z])=>[x/5,z/5]),[0,soffit?-1:1,0],color);
    }
    if(!soffit)points.forEach((q,i)=>solid(q,points[(i+1)%points.length],level-thickness,level,edge));
  }

  if(b.i===3082||b.i===2596){
    schoolWings48(b,{face,solid,standard,deck,bays,regular,paint,
      box:(frame,u,v,lo,hi,w,d,k,color)=>roofBox(builder,frame,u,v,base+lo,base+hi,w,d,k,color),
      ceiling:(ring,y)=>grid.addCeiling?.(ring,base+y),column:ring=>grid.addPolygon(ring)});
    return true;
  }
  if(b.i===1283||b.i===1284){
    // The low return band on the north of 1283 ends at ~1.24 m,
    // with sparse higher returns up to U 16. The glazing and frame
    // subdivision here are inferred. Do not copy it onto the solid
    // north wall of 1284 or invent doors at the attached ends.
    body.forEach((v,i)=>{
      const next=body[(i+1)%body.length];
      if(b.i===1283&&i===1){
        face(v,next,h,[panel(13.78,15.77,1.08,3.15)],cream);
      }else solid(v,next,-3,h,cream);
    });
    deck(body,h+.42);
    return true;
  }
  if(b.i===1281||b.i===1282){
    if(b.i===1281){
      for(const i of [0,1,2,3,4,8,9])standard(i);
      ladder1281(p,builder,base,grid);
      if(!renderSchoolFront(b,6,builder,base,dem,grid))solid(p[5],p[8],-3,h,pale);
    }else p.forEach((_,i)=>standard(i));
    deck(body,h+.42,b.i===1282);
    return true;
  }

  // The E-shaped school has three parallel pavilions separated by two
  // lower links. The back wall is not divided in the cadastral polygon;
  // the roof breaks lie opposite edges 14 and 22, not at edge midpoints.
  const A=mix(p[10],p[11],.662),C=mix(p[8],p[9],.662);
  const link=7.3;
  for(const i of [0,1,5,6,7,9,11,12,13,14,20,21,22,28])standard(i);
  deck([A,p[11],p[12],p[13],p[14],p[15]],h+.42);
  deck([C,p[9],p[10],p[20],p[21],p[22],p[23]],h+.42,true);
  deck([p[28],p[0],p[1],p[2],p[5],p[6],p[7],p[8]],h+.42);
  const small=[[1.37,3.06],[5.02,6.31]];
  for(const [a,end,front,outer] of [[A,11,15,20],[C,9,23,28]]){
    const start=front===15?p[10]:p[8];
    // Two levels remain visible on the back of each connector.
    face(start,a,link,bays(regular(1.34,2.64,8),2.13,small),cream);
    face(a,p[end],h,bays([1.36,4.03,6.68,9.31],2.13,early),cream);
    for(const j of [front,outer-1]){
      // SRF1 pass 48: a continuous opening, 18–21 cm behind the
      // spandrel. Five interior posts on 15 and 27. Edges 23 and 19
      // are partly hidden, carry over the matching module where unseen.
      const mid=j===front?3.54:3.64;
      const lights=[[1.18,3.10],[4.47,6.43]].map(([lo,hi])=>({
        ...panel(mid,6.46,lo,hi),depth:.20,mullions:regular(mid-1.80,.90,5)
      }));
      face(p[j],p[j+1],link,lights,cream);
    }
    solid(p[front],a,link+.42,h,cream);
    solid(start,p[outer],link+.42,h,cream);
    deck([start,a,p[front],p[front+1],p[outer-1],p[outer]],link+.42);
    // The return rises behind the shallow entry canopy.
    const j=front+1,l=p[j],r=p[j+3],U=body[j+1],V=body[j+2];
    solid(l,r,4.36,link,cream);
    solid(l,U,-3,3.24,cream);
    solid(V,r,-3,3.24,cream);
    const mid=length(U,V)/2;
    face(U,V,3.24,[panel(mid,2.06,0,3.09,'door'),...bays([mid-2.15,mid+2.15],1.91,[[.68,3.09]])],cream);
    const canopy=[l,p[j+1],p[j+2],r];
    deck(canopy,4.36,false,false,1.12);
    deck([U,p[j+1],p[j+2],V],3.24,false,true);
    grid.addCeiling?.(canopy,base+3.24);
    // Thin returns at both ends of the broad fascias. Keep the span
    // between supports open to the driver and the inspection camera.
    const inset=front===15?.12:.15;
    const a0=mix(p[j+1],l,inset),a1=mix(p[j+2],r,inset);
    const L=length(a0,a1),dx=(a1[0]-a0[0])/L,dz=(a1[1]-a0[1])/L;
    for(const [x,z] of [mix(a0,a1,.02),mix(a1,a0,.02)]){
      roofBox(builder,{x,z,dx,dz},0,0,base-1,base+3.24,.2,.24,'plasterClean',pale);
      grid.addPolygon([[-.1,-.12],[-.1,.12],[.1,.12],[.1,-.12]].map(
        ([u,v])=>[x+dx*u-dz*v,z+dz*u+dx*v]));
    }
  }
  // Separate narrow vestibule on the south elevation. The original points
  // stop near 3.8 m. The classrooms continue on the wall behind it.
  face(p[2],p[3],3.38,[panel(.94,1.42,0,3.19,'door')],cream);
  face(p[3],p[4],3.38,bays([.68,1.91],.94,[[1.31,3.23]]),cream);
  face(p[4],p[5],3.38,bays([1.06],1.29,[[1.31,3.22]]),cream);
  deck([p[2],p[3],p[4],p[5]],3.8);
  // The wall above the entrance is part of the continuous front 1–5.
  return true;
}

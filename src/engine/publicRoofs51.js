import {osvetaProfile62} from './osveta62.js';
import earcut from 'earcut';
import {squareMesh,drawSquareRoof} from './squareRoofMesh.js';

// U runs along the indicated surveyed edge. The two axes start at
// the minima of the rotated footprint, distances and heights in metres.
// Roof direction, folds and surfacing from the registered GKÚ ortho.
// BU peaks are retained where only the street eave can be seen in SRF1.
const across=(v,lo,hi,rise)=>[[0,rise/(v-lo),-lo*rise/(v-lo)],[0,-rise/(hi-v),hi*rise/(hi-v)]];
const along=(u,lo,hi,rise)=>across(u,lo,hi,rise).map(([,s,y])=>[s,0,y]);
const tile='roofTerra',steel='roofSlate',white='roofFlatWhite',felt='roofBitumen';
// [vertices, reference edge, eave, top material, gable finish, planes]
// Empty plane lists retain the game flat roof, including its 42 cm rim.
const sections={
  // Hospital, including the historic three connected ranges. The
  // projecting bay on the centre of the court has a separate cross ridge.
  2402:[17,16,9.34,white,'dddada',[]],
  2404:[44,38,11.48,tile,'d8bd83',[
    [...along(6.3,.96,11.7,3.49),[0,.65,0],[0,-.65,30.23]],
    [...across(4.44,0,8.94,3.1),[.65,0,-.62],[-.65,0,23.14]],
    [...across(42.32,38.1,46.53,3.1),[.65,0,-.62],[-.65,0,23.14]],
    [...across(23.46,19.5,27.5,3.13),[.65,0,-.62],[-.76,0,15.95]]
  ]],
  2409:[20,13,6.1,white,'daba86',[]],
  5041:[12,0,3.76,steel,'c1bbb6',[across(3.41,0,6.8,1.19)]],
  // #5042 is a low rectangular pavilion. The isolated blue returns
  // at 10–12 m are not part of the continuous 4.58 m wall edge.
  5042:[4,0,4.16,felt,'dad4c9',[]],
  5043:[10,0,7.53,white,'d9d4c8',[]],
  5046:[8,0,8.37,felt,'d4c7b8',[]],
  5048:[4,0,10.21,felt,'d4c7b8',[]],
  // Hospital. The SRF1 returns at 5360 form a continuous horizontal
  // edge at V=8.2, 1.4 m behind the lower 7.71 m street wall. The
  // 12 m section reaches 9.3 to 9.6 m and the dark return 8.67 m.
  5360:[10,2,7.71,felt,'ddd8ce',[
    [[0,0,1.66],[0,-24,24*8.3],[-24,0,24*12.23]],
    [[0,0,.96],[0,-24,24*8.55],[24,0,-24*12.1]]
  ]],
  // #5362. Three rows below the 13.10 rim along the entire 19 m
  // facade. Street datum offset +1.30. The L return at 16.0 m
  // (U=4.46..10.47, V=8.22) and the ortho show a raised rear bay.
  // Align it to the curved back wall of the mapped footprint.
  5362:[16,12,11.8,felt,'c3c0be',[
    [[0,0,2.9],[-24,0,24*9.17],[24,0,-24*2.7],[0,-24,24*8.32]]
  ]],

  // Francisciho. Match the rotated ridge to the sloping property line.
  2420:[13,11,7.04,steel,'e3c6b1',[
    [...across(11.73,5.1,18.36,2.36),[-.37,-.11,11.07]],
    [[.37,.11,-6.22],[-.37,-.11,11.07],[.1,-.38,4.54],[-.1,.38,1.16],[0,0,2.36]]
  ]],
  // The short gable at 2421_0 rises from 7.3 to 10.9 m towards
  // the crease. The two street and yard eaves are not parallel to V.
  2421:[14,6,7.36,tile,'dbbe9f',[[[.77,.77*.208,-2.56],[-.41,-.41*.208,6.88]]]],
  2425:[14,2,7.43,felt,'c6beb2',[]],

  // Hurbanova 15. One storey, pronounced cross hip over the front
  // projection and a low roof over the west extension.
  2472:[10,0,5.25,steel,'d8b8b2',[
    [...across(9.12,1.3,16.96,3.68),[.53,0,-1.59],[-.53,0,10.6]],
    [...along(11.55,8.4,14.7,3.08),[0,.65,0],[0,-.52,7.4]],
    [...along(7.12,3,11.1,2.44),[0,.62,-.81],[0,-.62,8.06]]
  ]],
  // The school gym rises to a long red ridge above its lean-to.
  // End section 6 has its apex 8.6 m from the start of the return.
  2525:[8,1,5.83,tile,'edd68d',[
    [...across(8.55,0,14.35,3.21),[4,0,-12.56],[-4,0,132.16]],
    // SRF1 returns on 0 and 2 drop by about 1.5 m over 7.8 m.
    // The full-width strip at the rear follows this shallower slope.
    [[0,0,0],[0,-.19,.19*14.42]]
  ]],
  // Dom Matice slovenskej: hip to the street, shorter return into
  // the party wall. Dom osvety: long range meeting a transverse wing.
  3020:[16,0,7.12,tile,'cfccd1',[
    [...along(11.61,7,16.36,3.37),[0,.76,0],[0,-.73,11.45]],
    [...across(10.98,6.54,15.68,3.37),[-.73,0,11.95]]
  ]],
  4733:[12,11,10.53,'roofChurchTerra','f0dfb5',osvetaProfile62.wings],

  // Technical campus. Both gable end returns on #1624 give the same
  // mid-span ridge. Lower cross roof on the narrow T extension.
  1599:[4,3,4.32,steel,'c8c0b9',[across(7.54,0,15.08,2.66)]],
  1624:[8,4,3.3,tile,'d7d1ca',[
    across(12.16,6.32,17.98,3.59),
    [...along(15.51,11.4,19.6,1.14),[0,-.34,3.55]]
  ]],
  // 1621 has a raised glazing strip midway along the hall instead of
  // an all-round hip. Keep its long service wall unobstructed.
  1621:[4,3,7.78,'roofBrownTile','b49886',[
    across(9.93,.48,19.91,1.15),
    [...across(9.93,6.85,13,2.12),[5,0,-27],[-5,0,157]]
  ]],
  3037:[4,3,7.08,white,'939ca6',[across(12.29,0,24.57,1.64)]]
};

export const publicRoofIds=Object.keys(sections).map(Number);
const ringFits=new Set([2525,3020,4733]);
export function preparePublicRoofs51(models){
  for(const b of models){
    const s=sections[b.i];
    if(!s||b.p.length!==s[0]||b.ho?.length||b.airborneRoof||b.centreRoof48||b.sectionEave)continue;
    const [,edge,eave,material,,planes]=s;
    const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length];
    const len=Math.hypot(a-x,c-z),dx=(a-x)/len,dz=(c-z)/len;
    const u=Math.min(...b.p.map(([X,Z])=>(X-x)*dx+(Z-z)*dz));
    const v=Math.min(...b.p.map(([X,Z])=>(Z-z)*dx-(X-x)*dz));
    const wings=b.i===4733 ? planes : planes.map(wing=>wing.map(([s,t,h])=>[s,-t,eave+h-s*u-t*v]));
    // Keep source heights separate from derived wall/crest values.
    if([2402,2421,5041,5043,5360,5362,5042].includes(b.i)){
      b.estimate=b.i===5041?{...b.estimate,h:eave}:{h:eave,source:'scan'};
      b.calibrated=false;
    }
    b.h=eave;
    b.r=material;
    if(b.i===5043){
      b.rf={m:'flat'};
      b.publicRoof51={edge,eave,low:4.34,top:8.23};
      b.surveyRidge=8.23;
      b.rise=.7;
    }else if(planes.length){
      const leanTo=b.i===2525 ? {floor:4.34,wallLevels:[4.34,4.34,4.34]} : {};
      b.publicRoof51=squareMesh(b,b.i===4733 ? {...osvetaProfile62,edge,eave} : {edge,eave,wings,...leanTo});
      // Three pre-existing survey rings retain the same eave and
      // crest. Keep them available as source data in the inspector.
      if(!ringFits.has(b.i))b.rf={m:'hip'};
      b.surveyRidge=Number(b.publicRoof51.top.toFixed(2));
      b.rise=Number((b.surveyRidge-eave).toFixed(2));
    }else{
      b.rf={m:'flat'};
      delete b.rise;
      delete b.surveyRidge;
    }
  }
}
// Pass 47. Side 7 and return 9 share a lateral offset of 1.6 m.
// Keep the cadastral ring. The low roof is followed along the return
// to the step at vertex 3, then up to the narrow raised edge of the
// taller range. Tall points in front of wall 0 are tree canopy.
function hospital5043(b,builder,yTop,key,color){
  const [A,B,C,D,E,F,G,H,I,J]=b.p,{low,eave,top}=b.publicRoof51;
  const mix=(p,q,t)=>p.map((x,j)=>x+(q[j]-x)*t);
  const K=mix(A,J,Math.hypot(C[0]-B[0],C[1]-B[1])/Math.hypot(J[0]-A[0],J[1]-A[1]));
  const P=mix(A,B,.023),Q=mix(K,D,.054);
  const at=(p,h)=>[p[0],yTop+h-eave,p[1]];
  const tex=p=>p.map(x=>x/3.2);
  const slab=(ring,h)=>{
    const idx=earcut(ring.flat());
    for(let i=0;i<idx.length;i+=3){
      const [a,c,d]=idx.slice(i,i+3).map(j=>ring[j]);
      builder.addTri(key,at(a,h),at(c,h),at(d,h),tex(a),tex(c),tex(d),[0,1,0],color,true);
    }
  };
  const wall=(a,c,s,t)=>{
    const dx=c[0]-a[0],dz=c[1]-a[1],L=Math.hypot(dx,dz);
    builder.addQuad('plasterClean',at(a,s),at(c,s),at(c,t),at(a,t),
      [0,0],[L/3,0],[L/3,(t-s)/3],[0,(t-s)/3],[-dz/L,0,dx/L],[.69,.67,.64]);
  };
  slab([P,B,C,D,Q],eave);
  slab([A,P,Q,K,J],top);
  slab([D,E,F,G,H,I,J,K],low);
  wall(D,Q,low,eave);wall(Q,K,low,top);wall(K,J,low,top);
  wall(A,P,eave,top);wall(P,Q,eave,top);wall(J,A,eave,top);
}
export function renderPublicRoof51(b,builder,yTop,key,color){
  if(b.i===5043)return hospital5043(b,builder,yTop,key,color);
  const profile=b.publicRoof51,square={color:'#'+sections[b.i][4]};
  if(b.i===1621){
    // Separate the two slopes of the glazed monitor. Reuse the same
    // clipped triangles so its base does not cover a second roof.
    const glass=new Set(profile.wings[1].slice(0,2));
    for(const pass of [false,true]){
      const cells=profile.cells.filter(([,face])=>glass.has(face)===pass);
      drawSquareRoof(builder,{...b,squareRoof:{...profile,cells},square},yTop,
        pass?'winGlassModern':key,pass?undefined:color);
    }
    return;
  }
  drawSquareRoof(builder,{...b,squareRoof:profile,square},yTop,key,color);
}

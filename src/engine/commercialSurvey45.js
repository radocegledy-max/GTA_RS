import {section2780,roofWorkshop2780} from './workshop2780.js';
import {section2792,roofService2792} from './service2792.js';
import {annex2792} from './branch2792.js';
import earcut from 'earcut';
import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {link833} from './link833.js';
import {druzstevnaCanopy} from './centreFaces56.js';
import {civicOpening56} from './civicPassage56.js';
import {roofBox} from './rimava.js';
import {roof2802,low2802,eave2802,peak2802} from './roof2802.js';
import {squareMesh,drawSquareRoof} from './squareRoofMesh.js';
import {drawSection} from './industrialRoofs.js';
import {buildElevation} from './squareMasonry.js';
import {measuredPaint,perforatedWall} from './facadePlan.js';

// Registered SRF1 returns in metres above the existing model street level.
// Match continuous roof lines on multiple facades. Ignore antennas, trees,
// stray returns from the next tower and scans doubled in height (3208).
// The flat roof builder includes a 42 cm parapet above the plaster.
const parapets={
  2485:8.63, // Družstevná, 31 m front + 26 m return, local apron +0.4
  2774:8.78, // upper windows of the two opposite 34 m facades
  2876:9.12, // Dukelských hrdinov, two full floors and basement vents
  3322:8.52, // Rožňavská, local apron +0.3 to +0.9
  3668:8.23, // Družstevná, glazing on the long classroom wing
  5068:6.49, // Železničná, 6.9–7.1 m coping, apron +0.5
};
const sections={
  // Školská. The valley and high points are visible across the 32.5 m
  // end (edge 12), the 59.6 m south wall has a continuous 7.9 m top.
  489:{angle:-48.3984,points:[[0,8.35],[14.9,10.18],[25.3,8.04],[36.2,10.08],[47.67,7.86]]},
  // The two white gables in photos 1628_0 and _8 belong to separate
  // roofs. The 4.9 m returns lie on the near pitch of the link.
  1628:{angle:13.8121,points:[[0,3.66],[5.96,6.42],[11.68,3.74],[11.68,3.48],
    [23.84,3.48],[23.84,3.66],[29.78,6.40],[35.53,3.73]],tile:true},
  // Okružná 50, taller end wings of a U-shaped complex. The narrow
  // vertical faces along 5–8 terminate at 12.5 m. The inner work hall
  // has a lower continuous fascia and only one row of high windows.
  1736:{angle:34.7809,points:[[0,12.58],[13.59,12.58],[13.59,7.72],[52.33,7.72]]},
  // Service bays on edge 3, low single-storey annex on the same plot.
  2792:section2792,
  2780:section2780,
  // Two intersecting ridges, a shallow panel roof and a low rear wing.
  2802:{points:[[0,eave2802],[1,peak2802]],tile:true},
  // Školská 17. End walls show a shallow cap above the upper window row,
  // not a 2.36 m mansard deck. The wall is seen twice, 0.8 m apart.
  3301:{angle:0,points:[[0,10.83],[100,10.83]]},
  // Main gable 10.6 m wide and an adjoining, lower 5.5 m return.
  4300:{angle:218.6894,points:[[0,6.82],[2.8,9.05],[5.57,6.82],[5.57,5.27],[8.49,6.21],[11.27,5.27]]},
};
// Kirejevská: only the rear extension is one storey. The 26 m wall at
// edge 6 reaches 9 m (local pavement −0.5). Step across the back wing.
sections[939]={angle:-61.759,points:[[0,5.41],[4.12,5.41],[4.12,9.03],[34.65,9.03]]};
export const commercialHeights45={...parapets,1608:6.76};
for(const [id,s] of Object.entries(sections))commercialHeights45[id]=Math.max(...s.points.map(q=>q[1]));

export function prepareCommercial45(models){
  for(const b of models){
    const top=commercialHeights45[b.i];
    if(!top||b.c!=='commercial'||b.ho?.length||b.zbgis||b.square||b.surveyedComplex)continue;
    const s=sections[b.i];
    // 4006: pavement-side pitches in drives 40, 48 intersect the
    // plaster at 3.64/3.65 m (2) and 3.70/3.70 m (6). Keep the ridge.
    b.h=b.i===1608?3.66:s?Math.min(...s.points.map(q=>q[1])):+(top-.42).toFixed(2);
    b.calibrated=false;
    b.estimate={source:'scan',h:b.h};
    b.rf={m:'flat'};
    delete b.rise;
    delete b.surveyRidge;
    if(s || b.i===1608){
      b.commercial45=true;
      b.r=b.i===2780?'roofFlatWhite':s?.tile||b.i===1608?'roofTerra':'roofBitumen';
      b.surveyRidge=top;
      b.rise=+(top-b.h).toFixed(2);
    }
  }
}

// The gable on 1608_1 is pierced above a solid end wall. Eight rows
// show the same gap and a 12 cm return. The scan does not resolve any
// panes or slats. Give it a dark backing without inventing a sash.
function gable4006(b,builder,base){
  const f=localFacade47(b,1,builder,base),{L}=f;
  const l=5.16,r=5.71,s=3.70,t=4.94,d=-.12;
  const points=[[0,b.h],[L,b.h],[L/2,b.h+b.rise],[l,s],[l,t],[r,t],[r,s]];
  const indices=earcut(points.flat(),[3]);
  const uv=points.map(([u,y])=>[u/4.2,(y-b.h)/4.2]);
  const xyz=points.map(([u,y])=>f.p(u,y,0));
  const plaster=new Color('#dfb8ad').toArray(),shade=new Color('#66494b').toArray();
  for(let i=0;i<indices.length;i+=3){
    const ix=indices.slice(i,i+3);
    builder.addTri('plasterClean',...ix.map(j=>xyz[j]),...ix.map(j=>uv[j]),f.n,plaster);
  }
  f.side(l,s,t,d,0,1,shade);f.side(r,s,t,d,0,-1,shade);
  f.slab(l,r,s,d,0,[0,1,0],shade);f.slab(l,r,t,d,0,[0,-1,0],shade);
  f.face(l,r,s,t,d,new Color('#2f292c').toArray());
}

// The low red roof at 1608 has two crossing ridges. Split each arm at
// its real gable midpoint. Valleys run from the four internal corners
// to the same crest, without overlaying two complete overlapping roofs.
function crossed(b,builder,y,key,rgb){
  const apex=y+b.rise;
  const midpoint=(p,q)=>[(p[0]+q[0])/2,apex,(p[2]+q[2])/2];
  const p=b.p.map(([x,z])=>[x,y,z]),c=midpoint(p[3],p[9]);
  const uv=([x,h,z])=>[x/3.2,z/3.2];
  const tri=(a,d,e)=>builder.addTri(key,a,d,e,uv(a),uv(d),uv(e),[0,1,0],rgb,true);
  for(const i of [1,4,7,10]){
    const a=p[i],d=p[i+1],m=midpoint(a,d),l=p[i-1],r=p[(i+2)%p.length];
    const dx=d[0]-a[0],dz=d[2]-a[2],len=Math.hypot(dx,dz);
    if(i===1&&b.h===3.66&&len>10.7&&len<10.75&&p[1][0]===-700.6&&p[1][2]===470.4)
      gable4006(b,builder,y-b.h);
    else builder.addTri('plasterClean',a,d,m,[0,0],[len/4.2,0],[len/8.4,b.rise/4.2],[-dz/len,0,dx/len],
      i===4?new Color('#daa389').toArray():undefined);
    tri(l,a,m);tri(l,m,c);tri(m,d,r);tri(m,r,c);
  }
  return true;
}
// 4010. In pass 40, the return slopes over the two wings are
// +.462/-.467 and +.463/-.466. The narrower roof runs across these
// axes, with a continuous -.375 pitch along U in the first half.
// Mirror that pitch across the ridge visible in GKÚ / NLC HRES.
// The last two planes only trim this ridge beneath the larger roofs.
function link4010(b,builder,y,key,rgb){
  const {points:p}=sections[1628];
  const slope=i=>{
    const [v,h]=p[i],[w,k]=p[i+1],m=(k-h)/(w-v);
    return [0,-m,h+(35.53-v)*m];
  };
  const wings=[
    [slope(0),slope(1)],[slope(5),slope(6)],
    [[.375,0,5.07-.375*15.44],[-.375,0,5.07+.375*15.44],[0,-1,32.53],[0,1,-3.03]]
  ];
  const squareRoof=squareMesh(b,{edge:7,eave:3.48,wings});
  drawSquareRoof(builder,{...b,square:{color:b.x||'#eae2d2'},squareRoof},y,key,rgb);
  return true;
}

export function renderCommercialRoof45(b,builder,y,key,rgb){
  if(!b.commercial45)return false;
  if(b.i===1608)return crossed(b,builder,y,key,rgb);
  if(b.i===1628&&b.p.length===12&&b.p[7][0]===-657.7&&b.p[7][1]===552&&
      b.p[8][0]===-650.3&&b.p[8][1]===521.9)return link4010(b,builder,y,key,rgb);
  const s=sections[b.i];
  if(b.i===2780&&b.p.length===9)return roofWorkshop2780(b,builder,y-b.h,key,rgb);
  if(b.i===2792&&b.p.length===7)return roofService2792(b,builder,y-b.h,key,rgb);
  if(b.i===2802)return roof2802(b,builder,y-b.h,key,rgb);
  return drawSection(b,skipMeasuredInfill(b,builder),y,key,rgb,s);
}


// Centres read along the oriented SRF1 section, in metres. Only use rows
// where the plane and openings can be followed across the measured face.
const windows=(xs,w,b,t)=>xs.map(x=>({x,w,b,t,type:'window'}));
const door=(x,w,t)=>({x,w,t,type:'door'});
const bank=(xs,w,...levels)=>levels.flatMap(([b,t])=>windows(xs,w,b,t));
// 2774_12, above and to either side of the drive-through. The raw local
// pavement is 0.22 m above the render datum. The last two lower windows
// sit a further 0.32 m below their four counterparts on the left.
const windows2774=[
  ...windows([2.24],1.84,5.51,7.34),
  ...windows([5.72,9.17,12.61,16.06,23.74,28.29,31.39],2.22,5.51,7.24),
  ...windows([5.72,9.17,12.61,16.06],2.22,1.98,3.75),
  ...windows([28.29,31.39],2.22,1.66,3.43)
].map(q=>({...q,recess:q.b>5?.26:.32,divisions:1}));
const faces={
  '2792_1':[],
  '489_12':windows([3.17,8.69,13.68,19.7,25.2,29.88],1.29,6.45,7.13),
  '489_13':[],
  // Camera 1608_4: paired metal leaves and a vent on either side.
  '1608_4':[...windows([2.07,8.57],1.41,2.06,3.01),door(5.18,3.19,2.93)],
  '1608_6':windows([1.66,3.97,6.38],1.33,2.06,3.22),
  '1628_0':windows([5.19],.74,1.32,3.03),
  '1628_8':windows([5.17],.74,1.32,3.03),
  '1736_5':bank([1.98,5.08,8.18,11.23],2.65,[4.62,6.13],[7.94,9.41],[11.03,12.26]),
  '1736_6':bank([6.56,8.18,9.8,11.42],1.38,[4.62,6.13],[7.94,9.41],[11.03,12.26]),
  '1736_7':bank([7.21,8.12],.77,[7.94,9.41],[11.03,12.26]),
  '1736_8':bank([1.68,4.59,7.51,10.43,13.35],2.46,[11.03,12.26]),
  '939_6':bank([3.9,9.96,16.02,22.08],4.24,[2.46,4.06],[5.92,7.31]),
  '939_7':[],
  // The six axes on the court side step by 3.10 m in pass 46.
  // The last ground opening faces the link to Rožňavská.
  '2485_0':[...windows([2.03,5.13,8.23,11.33,14.43],2.80,1.01,3.55),
    ...windows([2.03,5.13,8.23,11.33,14.43,17.53],2.80,4.62,7.23),door(17.53,2.76,3.54)]
    .map(o=>({...o,recess:o.type==='door'?.285:.28,divisions:2})),
  // Three registered passes resolve the piers at 5.75 + 6k. Estimate
  // the four lights per strip from the surviving narrow mullions.
  '2485_1':bank([2.75,8.75,14.75,20.75,26.75],5.20,[1.97,3.61],[5.55,7.24])
    .map(o=>({...o,recess:.23,divisions:4})),
  // 2485_3. The lower band ends beside the canopy. In the upper band
  // the last two glazed bays run further, to the pier at u=24.95.
  '2485_3':[...windows([8.26],2.08,2.43,3.54),...windows([11.41,14.67,17.49],2.61,2.43,3.54),
    ...windows([20.09],1.70,2.43,3.54),
    ...windows([8.26],2.08,5.65,7.28),...windows([11.41,14.67,17.49,20.75,23.56],2.64,5.65,7.28),door(22.32,1.88,3.35)],
  '2774_6':[],
  '2774_12':[{...door(19.35,1.79,2.26),recess:.4},...windows2774,
    {...windows([19.39],1.43,3.19,7.29)[0],recess:.23,divisions:1}],
  // The street sign over the service wing in pass 16 has a high
  // sill. It is not a door. The entrance is the last opening on 11.
  '2802_1':[], '2802_2':[], '2802_3':[], '2802_4':[], '2802_5':[], '2802_6':[],
  '2802_8':[...bank([3.21,8.17,12.25,16.33],1.84,[4.79,6.21],[8.49,9.94]),
    ...windows([20.61],1.84,8.49,9.94),...windows([8.17,12.25,16.33,20.61],1.84,1.44,2.88)],
  '2802_9':[...bank([3.19,7.26],2.12,[4.82,6.39],[8.43,10.06]),
    ...bank([13.28,16.55,19.84],2.29,[4.53,6.21],[8.02,9.74]),
    ...windows([3.21],2.04,1.42,2.99),...windows([16.29,19.71],2.29,.74,2.69),door(7.31,2.21,3.01)],
  '2802_11':[...bank([1.37,6.82,9.94,13.07,16.19],2.21,[4.37,6.14],[7.89,9.71]),
    ...windows([1.38,6.79,9.94,13.07],2.3,.51,2.64),...windows([4.09],1.54,.75,2.64),door(16.29,2.34,2.65)]
    // 2802_11. Median setbacks in passes 15 and 16, relative to
    // the plaster strip above each bay. The last is the entrance.
    .map((o,j)=>({...o,divisions:j>=10&&j<=13?1:undefined,recess:[.21,.23,.245,.225,.22,.21,.19,.215,.20,.17,
      .21,.225,.245,.23,.245,.58][j]})),
  // Photo 2876_0. Four broad windows below, five above and a
  // narrower pair on the stair axis. Vents are small squared groups.
  '2876_0':[...[
      ...bank([2.69,6.24,9.84,13.43],2.14,[3.43,5.08],[6.38,8.02]),
      ...windows([17.03],2.14,6.38,8.02),
    ].map(q=>({...q,recess:.33,divisions:1})),
    ...bank([25.36],1.29,[3.43,5.01],[6.38,7.99]).map(q=>({...q,recess:.29})),
    // Pass 15 retains the bright vent blocks centred at Y=1.95,
    // between the low fence in the photo and the lower window sills.
    ...windows([2.88,...[6.42,9.97,13.60].flatMap(x=>[x-.49,x,x+.49])],.249,1.82,2.08)],
  '2876_9':[],
  '3322_0':[...windows([2.56,5.47,7.61],.92,3.97,4.63),door(10.47,1.07,3.27)],
  '3322_4':windows([1.18,3.11,5.04,6.97,8.9,10.83,12.76,14.69,16.62],1.83,5.81,7.7),
  '5068_1':[door(3.43,1.92,3.58),...windows([5.86,8.42,10.97,13.52,16.08,18.09],1.57,2.16,4.28)],
  '5135_0':[],
  '5135_6':windows([10.24],.76,1.93,2.66),
  '4710_0':bank([2.01,4.57,7.13,9.69,12.25,14.81,17.37,19.93,22.49,25.05,27.61,30.17,32.73,35.29,37.85],1.24,
    [2.18,4.18],[5.94,7.94],[9.62,11.48]),
  // 4731_21 and its gate return are registered in centreFaces58.
};
export const commercialFronts45=Object.keys(faces);
const fullWall={
  '1736_5':12.58,'1736_6':12.58,'1736_7':12.58,'1736_8':12.58,
  '939_6':9.03,'939_7':9.03,
};
// At a measured higher wing the windows cut one continuous wall. Do
// not draw a second solid extension through the rear of the openings.
function skipMeasuredInfill(b,builder){
  if(b.i!==1736 && b.i!==939)return builder;
  const walls=b.p.flatMap(([x,z],i)=>{
    if(!fullWall[b.i+'_'+i])return [];
    const [a,c]=b.p[(i+1)%b.p.length],dx=a-x,dz=c-z,sq=dx*dx+dz*dz;
    return [([X,,Z])=>{
      const u=((X-x)*dx+(Z-z)*dz)/sq;
      return u>=-1e-6&&u<=1.000001&&Math.abs((X-x)*dz-(Z-z)*dx)<1e-6;
    }];
  });
  return {addTri(key,a,c,d,...args){
    if(key==='plasterClean'&&walls.some(contains=>[a,c,d].every(contains)))return;
    builder.addTri(key,a,c,d,...args);
  }};
}
// The light field in the low wing is set back from the wall. The
// yellow panel to its left is flush. Both are editable in adstudio.
function lowSign2802(b,builder,base,height){
  const f=localFacade47(b,3,builder,base);
  const l=3.31,r=6.03,s=.66,t=2.40,d=-.32;
  const wall=new Color('#cec7be').toArray(),shade=new Color('#908880').toArray();
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,height,[{l,r,b:s,t}],wall);
  f.side(l,s,t,d,0,1,shade);f.side(r,s,t,d,0,-1,shade);
  f.slab(l,r,s,d,0,[0,1,0],wall);f.slab(l,r,t,d,0,[0,-1,0],shade);
  f.face(l,r,s,t,d,wall);
  return true;
}

// The paired curved metal projections beside the downpipe on 2802_9.
// Both passes resolve the outer silhouette. Their function is unknown.
function metal2802(f){
  const silver=new Color('#92969c').toArray(),shadow=new Color('#545963').toArray();
  for(const sign of [-1,1]){
    const arc=(j,r,d)=>{
      const a=.12+j*.132;
      return f.p(9.22+sign*r*Math.sin(a),5.66+r*.80*Math.cos(a),d);
    };
    const quad=(q,n,c)=>f.builder.addQuad('plasterClean',...q,
      [0,0],[1,0],[1,1],[0,1],n,c,true);
    for(let j=0;j<9;j++){
      quad([arc(j,.41,.46),arc(j,.77,.46),arc(j+1,.77,.46),arc(j+1,.41,.46)],f.n,silver);
      const a=.12+(j+.5)*.132;
      for(const [r,m] of [[.77,1],[.41,-1]]){
        const x=sign*m*Math.sin(a);
        quad([arc(j,r,-.01),arc(j+1,r,-.01),arc(j+1,r,.46),arc(j,r,.46)],
          [x*f.a,m*Math.cos(a),x*f.c],m>0?silver:shadow);
      }
    }
    for(const j of [0,9])quad([arc(j,.41,-.01),arc(j,.77,-.01),arc(j,.77,.46),arc(j,.41,.46)],
      j?[0,-1,0]:[-sign*f.a,0,-sign*f.c],shadow);
  }
}

// Panoramas 1778490671.346041, 1778490669.047472, 1778490665.849461.
// A thin metal canopy turns into the passage between 2799 and 2802.
// Its centre post is resolved independently in passes 15 and 16. The
// underside shows a dark lattice, not a second storey of the pavilion.
function canopy2802(f,base,grid){
  const dark=new Color('#424146').toArray(),light=new Color('#cccdd0').toArray();
  const sheet=new Color('#9e9a8d').toArray();
  const rect=(l,r,v,w)=>[f.at(l,v),f.at(l,w),f.at(r,w),f.at(r,v)];
  for(const [l,r,v,w,n,m] of [[-1.94,2.64,0,2.4,6,3],[-1.94,.04,-6.58,0,3,8]]){
    f.box(l,r,3.015,3.09,v,w,sheet);
    // Repeated subdivisions are an estimate based on the visible front.
    for(let i=0;i<=n;i++){
      const x=l+(r-l)*i/n;
      f.box(x-.023,x+.023,2.935,3.014,v,w,dark);
    }
    for(let j=0;j<=m;j++){
      const z=v+(w-v)*j/m;
      f.box(l,r,2.91,2.98,z-.021,z+.021,dark);
    }
    grid?.addCeiling?.(rect(l,r,v,w),base+2.89);
  }
  f.box(-1.98,2.68,2.88,3.25,2.38,2.46,light);
  f.box(-1.98,-1.91,2.88,3.25,-1.3,2.38,light);
  f.box(2.61,2.68,2.88,3.25,0,2.38,light);
  f.box(.36,.48,-.38,2.96,2.28,2.4,light);
  grid?.addPolygon?.(rect(.36,.48,2.28,2.4));
}

export function renderCommercial45(b,i,builder,base,dem,grid){
  if(b.c!=='commercial'||b.f?.[i]&1)return false;
  const key=b.i+'_'+i,openings=faces[key];
  if(!openings)return false;
  if(key==='2792_1')return b.commercial45===true&&b.p.length===7&&annex2792(b,builder,base);
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length];
  const L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  const h=b.i===2802&&i>=1&&i<=6?low2802:fullWall[key]??b.h;
  const plan={style:'house',color:measuredPaint(b.i,i)||b.x,eave:h,floors:[{openings}]};
  if(b.i===2774){
    plan.passage=civicOpening56(b,i);
    plan.color='#ebebef';
    plan.transoms=false;
  }
  if(key==='2485_0'||key==='2485_1'){
    plan.color='#e7e6ea';
    plan.ground='#777381';
    plan.casement='#565865';
    plan.cladding={height:3.64,joints:[]};
    plan.transoms=i===0;
    if(i===0&&b.p.length===4&&x===506.8&&z===92.1&&a===521.8&&c===70.8)
      link833(localFacade47(b,0,builder,base),grid,base);
    plan.floors=[{openings:openings.filter(o=>o.t<3.64)},{openings:openings.filter(o=>o.t>=3.64)}];
  }
  if(key==='2485_3'){
    plan.color='#e7e6ea';
    plan.ground='#777381';
    plan.trim='#c6c6d0';
    plan.cladding={height:3.64,joints:[]};
    plan.transoms=false;
    plan.floors=[{openings:openings.filter(o=>o.t<3.64)},{openings:openings.filter(o=>o.t>=3.64)}];
    druzstevnaCanopy(localFacade47(b,i,builder,base),true);
  }
  // v76: the long side is one grey sheet wall without courses (489_0).
  if(key==='489_13'){plan.color=plan.ground=plan.trim='#a7b0ba';plan.transoms=false;}
  if(b.i===2876){
    // Pass 15. The same blue-grey courses wrap around the solid end
    // at 2876_9. Both transitions at 4.30 and 7.13 cut the glazing.
    plan.color='#beb7aa';
    plan.ground='#7789a1';
    plan.paintCourses=[[3.26,'#9aa8bb'],[4.30,plan.color],[7.13,'#9aa8bb'],[8.12,plan.ground]];
    plan.flushCap=true;
    if(i===0){
      // 2876_0. A double-width central pane and two narrow sidelights.
      // The stair lights remain paired and vents have no vertical bars.
      for(const q of openings)if(q.w>2)for(const d of [-.535,.535]){
        roofBox(builder,{x,z,dx,dz},q.x+d,.034-q.recess,base+q.b,base+q.t,.088,.071,'trimWhite');
      }
    }
    plan.transoms=false;
    plan.floors=[{openings:openings.filter(o=>o.t<2.79)},{openings:openings.filter(o=>o.t>=2.79)}];
  }
  if(b.i===2802 && (i===9 || i===11)){
    // Projected frames 2802_9 and 2802_11. The grey plinth is continuous,
    // interrupted only at the ground-floor openings. No invented lettering.
    plan.color='#e4e6eb';plan.ground='#84858b';plan.trim='#d3d4d6';
    plan.transoms=false;
    plan.cladding={height:3.13,joints:[.71,1.22,1.74,2.25,2.77]};
    plan.floors=[{openings:openings.filter(o=>o.t<3.13)},{openings:openings.filter(o=>o.t>=3.13)}];
    if(i===11){
      // The narrow pair centred at 4.09 m remains clear in 2802_11.
      plan.frostedBelow=1.86;plan.frostedMinWidth=2;
      plan.condenser=[10.94,7.03];
    }
  }
  if(key==='2802_8'){
    plan.color='#e4d7cc';
    plan.transoms=false;
  }
  if(b.i===2802){
    if(i===3){
      if(b.commercial45&&b.p.length===13&&Math.abs(L-10.12)<.02)
        canopy2802(localFacade47(b,3,builder,base),base,grid);
      return lowSign2802(b,builder,base,h);
    }
    if(i===9)metal2802(localFacade47(b,i,builder,base));
    const box=(l,r,s,t,d,depth,k,color)=>roofBox(builder,{x,z,dx,dz},(l+r)/2,d,
      base+s,base+t,r-l,depth,k,color);
    if(i===8){
      box(.02,L-.02,6.68,6.89,.12,.27,'anthraciteMetal');
      box(.02,L-.02,10.23,10.35,.17,.36,'trimWhite');
      box(.02,7.65,3.24,3.42,.64,1.3,'anthraciteMetal');
    }
    if(i===9){
      // Three red blinds behind the white frames. The attic grille
      // sits above the shorter bays, under the small transverse gable.
      for(const mid of [13.28,16.55,19.84]){
        for(const [l,r] of [[mid-1.08,mid-.04],[mid+.04,mid+1.08]])
          box(l,r,4.69,6.14,-.143,.019,'plasterClean',[.31,.048,.057]);
      }
      box(16.24,16.89,11.16,12.1,.023,.078,'trimWhite');
      for(let j=0;j<7;j++)box(16.31,16.82,11.23+j*.113,11.316+j*.113,.062,.015,'anthraciteMetal');
      box(10.47,10.58,.04,10.35,.062,.126,'anthraciteMetal');
    }
    if(i===11)box(14.55,L,3.07,3.26,.69,1.43,'anthraciteMetal');
  }
  buildElevation(builder,plan,b.i,[x,z],[dx,dz],[-dz,0,dx],L,base,h,
    u=>dem.surfaceAt(x+dx*u,z+dz*u)-base);
  if(key==='2774_12'){
    // The thin hood and stair lights are beside the passage, not in it.
    const bar=(l,r,s,t,d,material)=>roofBox(builder,{x,z,dx,dz},(l+r)/2,d/2,
      base+s,base+t,r-l,d,material);
    bar(18.08,20.75,2.52,2.71,.81,'anthraciteMetal');
    const inset=(u,y,w,h,recess)=>roofBox(builder,{x,z,dx,dz},u,.034-recess,
      base+y-h/2,base+y+h/2,w,.075,'trimWhite');
    // Single tall sheet on the stairs with two horizontal divisions.
    for(const y of [4.51,5.89])inset(19.39,y,1.43,.088,.23);
    for(const q of windows2774)inset(q.x-q.w*.11,(q.b+q.t)/2,.106,q.t-q.b,q.recess);
    // Security grilles on the first and third ground-floor openings.
    // The pole in front of the fourth bay is a street sign.
    for(const u of [5.72,12.61]){
      for(let j=-6;j<=6;j++){
        const a=u+j*.16;
        bar(a-.014,a+.014,1.98,3.75,.043,'anthraciteMetal');
      }
    }
    // White plaque beneath the independently editable vertical banner.
    bar(25.28,27.04,4.27,4.95,.067,'trimWhite');
  }
  if(b.i===1628){
    // Both photos have a red louvred panel on the right of the attic.
    const u=i===0?8.06:8.29;
    const q=(l,r,s,t,d,shade)=>{
      const p=(U,Y)=>[x+dx*U-dz*d,base+Y,z+dz*U+dx*d];
      builder.addQuad('plasterClean',p(l,s),p(r,s),p(r,t),p(l,t),
        [0,0],[1,0],[1,1],[0,1],[-dz,0,dx],shade);
    };
    q(u-.36,u+.36,4.12,4.87,.041,[.079,.023,.019]);
    for(let n=0;n<6;n++)q(u-.31,u+.31,4.19+n*.104,4.24+n*.104,.074,[.2,.056,.037]);
  }
  return true;
}

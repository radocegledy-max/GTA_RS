import {profile85} from './estateApproaches85.js';
import {courtyardDoors80,courtyardSide80} from './estateApproaches80.js';
import {bartokThreshold78} from './estateApproaches78.js';
import {westProfile75} from './estateApproaches75.js';
import {courtyardDoors74,courtyardProfile74} from './estateApproaches74.js';
import {stairProfile73} from './estateApproaches73.js';
import {stairProfile90} from './estateApproaches90.js';

// Longitudinal sections through the entrance in SRF1. Measure the rise
// from the *foot of the flight* to the landing, since the local DEM can
// differ from the scanned pavement. Repeat within the same section where
// the scanner saw one side only. Never infer stairs from height alone.
//
// rise, width, landing depth, recess under the projecting core, trim
// thickness. Values in metres. Stair counts and metalwork are estimates.
const profiles={
  // Športová 1539. Two registered passes at 602_20 disagree by
  // ~0.5 m in absolute levels but show the same rise and run.
  // Repeat the visible flight only on the matching entrance axes.
  602:[1.38,3.02,1.22,0,.03,.28],
  // Školská 865/3. Two short steps: SRF1 returns at .37, .53, .69 m.
  2985:[.32,2.1,.64,0,.03],
  // I. Hatvaniho 1602. 2201_21: upper step at y≈1.6 m,
  // foot about y=.4 m. Repeat the visible rise on obscured flights.
  2201:[1.21,3.15,.84,0,.045],
  // Repeated tread returns at 2203_40 and _42. The seven orange
  // approaches to Hostinského 1037 have a much shorter flight.
  2203:[1.58,3.01,.86,0,.045],
  2321:[.53,2.14,.63,0,.035],
  // 3050_3. Both landings near y=2.0, pavement y=0.34–0.50.
  3050:[1.60,3.20,1.46,0,.045],
  // L. Svobodu. Edge 1 of 5783 has a 1.55 m rise, confirmed again on
  // edges 3 and 5. The green block has a wider, steeper flight than 5724.
  5783:[1.58,3.32,1.52,0,.065],
  5872:[1.76,3.26,1.44,0,.065],
  5724:[1.29,2.24,1.36,0,.065],
  // Rybárska 1630 has projecting flights at 9.1, 23.5 and 41.5 m.
  920:[1.67,3.32,1.38,0,0],
  // On the other rows the steps ascend *inside* the overhang. See
  // 915_29, 916_26, 918_30, 921_49, 922_18 and 4055_8.
  915:[1.84,3.18,1.26,3.63,0],
  916:[1.68,3.04,1.24,3.52,0],
  918:[1.76,3.12,1.26,3.47,0],
  921:[1.58,2.48,1.18,3.18,0],
  922:[1.75,3.08,1.24,3.43,0],
  4055:[1.73,3.08,1.25,3.46,0],
  // Malohontská #601/#603/#604: compact ground-hugging concrete entry porch & flat canopy (1.73 m total projection, NOT 3.7-4.0 m!)
  601:[.64,2.42,.88,0,.04,.27],
  603:[.64,2.42,.88,0,.04,.27],
  604:[.64,2.42,.88,0,.04,.27],
  // 932_3 shows the side of the covered flight. The wall in front
  // is split at two of its three cores by redundant map vertices.
  932:[1.56,2.68,1.22,3.29,0],
  // The repeated tower sections descend beneath the overhang, e.g.
  // 1205_14, 2200_14 and 2320_23. Two passes at 2318/19 are displaced
  // vertically. Use the same rise as 2317, not the absolute return Y.
  1205:[1.49,3.12,1.36,3.52,0],
  1206:[1.49,3.12,1.36,3.52,0],
  2199:[1.49,3.12,1.36,3.52,0],
  2200:[1.34,3.12,1.36,3.18,0],
  4044:[1.34,3.12,1.36,3.18,0],
  2317:[1.49,3.12,1.36,2.87,0],
  2318:[1.49,3.12,1.36,2.87,0],
  2319:[1.49,3.12,1.36,2.87,0],
  2320:[1.49,3.12,1.36,2.87,0],
  // Two landings per 37–38 m section. The cropped second stair at
  // 2380 repeats the one measured at 10.28 m. 4045 turns at edge 10.
  2358:[1.54,3.37,1.27,0,0],
  2361:[1.31,3.37,1.27,0,0],
  2380:[1.61,3.37,1.27,0,0],
  4045:[1.55,3.32,1.29,0,0],
  // Sídlisko Rimava runs slightly oblique to this row. Keep the three
  // identical short flights clear of the lane even at its narrow end.
  1277:[.54,3.26,1,0,0]
};

// A landing window above an entrance shares the same horizontal axis.
// Use the measured window positions at 2358, 2361 and 1277. The other
// two blocks have no stored grid. Register their 3.60 m spacing against
// the repeated stair centres and roof rooms in blockRoofs.
const landingAxes={
  1277:{15:[9.95,24.40,42.46]},2358:{3:[10.15,28.23]},2361:{3:[10.14,28.16]},
  2380:{0:[10.28,28.28]},4045:{7:[9.97,27.97],8:[1.84],9:[16.70],11:[9.14,27.14,45.14]},
  5724:{2:[9.45,23.95,42.35,56.85]},
  5872:{2:[9.25,23.70,42.05,56.50]}
};
export function stairGrid(id,i,len){
  const axes=landingAxes[id]?.[i];
  if(!axes)return;
  if(id===5724 || id===5872){
    const windows=[];
    const step=len/18;
    for(let k=0;k<18;k++){
      const x=step*(k+.5);
      const hit=axes.find(c=>Math.abs(c-x)<1.4);
      windows.push([hit??x,hit?1.53:2.1]);
    }
    return {windows,balconies:[]};
  }
  if(id!==2380 && id!==4045)return;
  const windows=[];
  for(let x=axes[0]-3.6*Math.floor((axes[0]-1.25)/3.6);x<=len-1.25;x+=3.6)
    windows.push([x,axes.some(c=>Math.abs(c-x)<.05)?1.53:2.1]);
  return {windows,balconies:[]};
}
export function landingSlot(id,edge,x){
  return landingAxes[id]?.[edge]?.some(c=>Math.abs(c-x)<.05);
}

// Entrances confirmed on site by a resident in December 2026. The position
// follows the canopies and stairwell housings in the 2024 orthophoto. The
// contour often breaks at the door, `join` then spans two edges.
const residentDoors={
  602:[{edge:3,x:1.88},{edge:7,x:1.9},{edge:11,join:true},{edge:16,x:1.9}],
  605:[{edge:3,x:1.9},{edge:7,x:9.46}],
  606:[{edge:4,join:true},{edge:0,x:5.94}],
  2234:[{edge:7,x:12.15}],
  2236:[{edge:7,x:12.2}],
  2311:[{edge:8,join:true}]
};
export function residentEntries(b,edges){
  return (residentDoors[b.i]??[]).flatMap(({edge,x,join})=>{
    const e=edges[edge];
    if(!e)return [];
    const span=join?e.len+edges[(edge+1)%edges.length].len:undefined;
    const at=x??span/2;
    return at<(span??e.len)-.71?[{edge,x:at,...(span&&{span}),confirmed:true,resident:true}]:[];
  });
}
export function surveyedEntries(b,edges){
  // Several original contours introduce a harmless extra vertex right
  // at the door centre. Keep the two edge IDs for paint and collision.
  if(b.i===932 && b.series && edges.length===24 || b.i===4055 && b.series?.entrances){
    const first=b.i===932?[4,11,17]:b.series.entrances.map(d=>d.edge);
    const split=b.i===932?[4,17]:[3,20,25];
    return first.map(edge=>{
      const len=edges[edge].len;
      if(!split.includes(edge))return {edge,x:len/2,confirmed:true};
      const span=len+edges[edge+1].len;
      return {edge,x:span/2,span,confirmed:true};
    });
  }
  if(b.i===2380&&b.series?.paired85)return b.series.entrances;
  const axes=landingAxes[b.i];
  if(!axes)return;
  const street=Object.entries(axes).flatMap(([i,centres])=>
    centres.map(x=>({edge:Number(i),x,confirmed:true})));
  return courtyardDoors80(b,courtyardDoors74(b,street));
}

// The same rectangular stairwell appears on both pieces of a split
// blank wall. Cut each contour in its own local coordinates.
export function stairOpening(entries,i,len){
  for(const d of entries){
    const opening=d.stairs?.opening;
    if(!opening)continue;
    const [l,r,h]=opening;
    if(d.edge===i)return [l,Math.min(r,len),h];
    if(d.span && d.edge+1===i)return [0,r-(d.span-len),h];
  }
}

// All heights returned here are relative to the same yStreet as the bays.
export function planStairs(b,e,u,cells,terrain,length=e.len){
  if(courtyardSide80(b,e.i))return;
  if(b.series?.bartok78)return bartokThreshold78(b,e,u,cells,terrain,length);
  // The footprint of 863/36 includes the landing. Only the corrected
  // shell has the door on the measured facade plane.
  const rimava=b.series?.tower124&&b.roznavska83===e.i;
  const depth124=rimava?({2313:.68,2314:.85,2315:.81,2316:.94})[b.i]:0;
  const tower=rimava?[b.i===2314?.33:.32,2.54,depth124,0,0,.31]:
    b.i===3330&&b.roznavska83===e.i?[.64,2.36,.63,0,0,.33]:undefined;
  // 607_3: y=1.12 at 1.4–1.5 m, .68 at 2.32, .46 at 2.66 and
  // −.20 at 3.99. Only the first of the three rear profiles survives.
  const west=b.series?.janosikova159&&e.i===3&&Math.abs(u-8.93)<.01?[1.32,3.14,1.48,0,0,.33]:undefined;
  const profile=west??tower??profile85(b,e)??westProfile75(b,e)??courtyardProfile74(b,e)??stairProfile73(b,e)??stairProfile90(b,e)??profiles[b.i];
  if(!profile || e.party)return;
  const [rise,span,landing,recess,skin,run=.29]=profile;
  if(recess && cells.length)return;
  const [x,z]=b.p[e.i],{tx,tz}=e;
  const at=(du,v)=>terrain(x+tx*(u+du)-tz*v,z+tz*(u+du)+tx*v);
  const back=skin-recess,lip=back+landing;
  // A sloping pavement can move the sill relative to its upper landing
  // window. Leave room for the canopy beneath the lowest clear sill.
  let ceiling=Infinity;
  for(const c of cells){
    if(c.l<u+.8 && c.r>u-.8)ceiling=Math.min(ceiling,c.b-2.65);
  }
  let count=Math.round(rise/.164),foot,ground,base,step;
  while(count>=2){
    foot=lip+(count-1)*run;
    ground=at(0,foot);
    base=Math.min(ground+rise,ceiling);
    step=(base-ground)/count;
    if(step>.14)break;
    count--;
  }
  if(count<2 || step>.185)return;
  if(base+2.67>b.h || base<at(0,0)+(rimava||b.i===2985||b.i===3333||b.i===4045&&rise<=.35 ? .27 : .4))return;
  // Include the complete canopy and clearance to each side. Clamp
  // narrow returns where an entrance is split across map segments.
  // The two narrowest Vansovej approaches have an 8 cm left margin.
  const margin=b.i===927 ? .08 : .16;
  let half=Math.min(span/2,u-margin,length-u-margin);
  for(const c of cells){
    const deck=c.balcony?c.deck/2:0;
    const axis=(c.l+c.r)/2;
    if(c.b<base+2.64)half=Math.min(half,Math.abs(axis-u)-Math.max(deck,(c.r-c.l)/2)-.14);
  }
  if(half<.72)return;
  const bottom=Math.min(ground,at(0,0),at(-half,foot),at(half,foot),at(-half,lip),at(half,lip))-.18;
  return {base,ground,count,step,run,half,back,lip,foot,bottom,split:length>e.len,
    opening:recess?[u-half-.06,u+half+.06,base+2.58]:null};
}

// Keep all axis-aligned parts in the renderer's existing instance pools.
// Sloping rails need their own faces so both the web and Blender exports
// follow the pitch of the flight.
export function renderStairs(s,u,box,trim,frame,iron,builder,grid,origin,tangent,yStreet){
  const {base,ground,count,step,run,half,back,lip,foot,bottom,opening}=s;
  const [x,z]=origin,[tx,tz]=tangent;
  const point=(a,d,y)=>[x+tx*(u+a)-tz*d,yStreet+y,z+tz*(u+a)+tx*d];
  const width=half*2;
  if(opening){
    const h=opening[2]-bottom,front=s.split ? .17 : 0;
    box(frame,u,bottom+h/2,back-.045,width+.18,h,.09);
    for(const side of [-1,1])
      box(trim,u+side*(half+.098),bottom+h/2,(back+front)/2,.076,h,front-back);
    box(trim,u,opening[2]+.045,(back+front)/2,width+.12,.09,front-back);
  } else if(!s.separateCover){
    box(trim,u,base+2.445,(lip+back)/2,width,.125,lip-back+.14);
    box(frame,u,base+2.521,(lip+back)/2,width+.07,.04,lip-back+.20);
  }
  if(!s.separateCover)box(iron,u+.61,base+1.23,back+.067,.135,.28,.085);
  // One common top plane for the landing and the door threshold — weathered concrete mass (not blinding trimWhite!).
  const stepCol=[.40,.39,.36];
  const stepBox=(d0,d1,y0,y1)=>{
    const w=half;
    const p=(a,d,y)=>point(a,d,y);
    const nL=[-tx,0,-tz],nR=[tx,0,tz],nF=[-tz,0,tx];
    const q=(a,b,c,d,n,uS,vS)=>builder.addQuad('plasterClean',a,b,c,d,[0,0],[uS,0],[uS,vS],[0,vS],n,stepCol);
    q(p(-w,d1,y0),p(w,d1,y0),p(w,d1,y1),p(-w,d1,y1),nF,width/2,(y1-y0)/2);
    q(p(-w,d1,y1),p(w,d1,y1),p(w,d0,y1),p(-w,d0,y1),[0,1,0],width/2,(d1-d0)/2);
    q(p(-w,d0,y0),p(-w,d1,y0),p(-w,d1,y1),p(-w,d0,y1),nL,(d1-d0)/2,(y1-y0)/2);
    q(p(w,d1,y0),p(w,d0,y0),p(w,d0,y1),p(w,d1,y1),nR,(d1-d0)/2,(y1-y0)/2);
  };
  for(let j=0;j<count;j++){
    const start=j?lip+(j-1)*run:back-.075;
    const end=lip+j*run,top=base-j*step;
    stepBox(start,end,bottom,top);
    box(frame,u,top-.026,end+.009,width+.02,.034,.022);
  }
  const slope=step/run;
  const length=Math.hypot(1,slope);
  const topNormal=[-tz*slope/length,1/length,tx*slope/length];
  function rail(a,low,thick){
    const left=a-thick/2,right=a+thick/2;
    const near=base+low,far=ground+low+step;
    const flat=(x0,x1,y0,y1)=>[point(x0,lip,y0),point(x1,lip,y0),point(x1,foot,y1),point(x0,foot,y1)];
    const panels=[flat(left,right,near,far),flat(left,right,near+thick,far+thick)];
    const normals=[[tz,0,-tx],[tx,0,tz],[-tz,0,tx],[-tx,0,-tz]];
    const quad=(p,n)=>builder.addQuad('anthraciteMetal',...p,[0,0],[1,0],[1,1],[0,1],n);
    quad(panels[0],topNormal.map(q=>-q));
    quad(panels[1],topNormal);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      quad([panels[0][i],panels[0][j],panels[1][j],panels[1][i]],normals[i]);
    }
    box(iron,u+a,near+thick/2,(back+lip)/2,thick,thick,lip-back);
  }
  if(!s.low78)for(const sign of [-1,1]){
    const a=sign*(half-.085);
    rail(a,.96,.055);
    rail(a,.45,.032);
    for(let i=1;i<=3;i++)
      box(iron,u+a,base+.49,back+(lip-back)*i/4,.043,.99,.043);
    for(let j=0;j<count;j++)
      box(iron,u+a,base-j*step+.49,lip+j*run-.025,.043,.99,.043);
  }
  // Include the projecting nosing, not just the structural concrete.
  const side=half+.01,end=foot+.02;
  if(foot>.03)grid.addPolygon([[-side,-.02],[-side,end],[side,end],[side,-.02]].map(([a,d])=>{
    const [x,,z]=point(a,d,0);return [x,z];
  }));
}

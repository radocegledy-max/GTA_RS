// The short projections at the ends of the Rožňavská towers are
// single-storey volumes. Their front edges are not at the same depth as
// the upper wall. Each record is [edge, depth from plaster, cap, colour].
// Compare SRF1 strips normal to the adjacent gable with 3324_2,
// 3326_9, 3818_7 and 2530_8. Ground points on the two ends of the same
// tower can differ by several decimetres, so use separate local datums.
const rose=[.614,.304,.336],brick=[.518,.148,.157],grey=[.487,.524,.546];
const ends={
  // Sídlisko Rimava has significant offsets between drives. Subtract
  // pavement points from the same section. On 1059/3 both passes
  // resolve a flat upper wall but differ at the plinth. Retain the
  // recorded plan depths there. The lower heights are approximate.
  2313:[[1,1.08,3.04],[11,1.05,2.88]],
  2314:[[8,0,0],[13,1.31,.94,grey]],
  2315:[[1,1.30,2.52],[7,1.30,2.40]],
  2316:[[9,1.27,2.88,rose],[15,1.30,2.72]],
  // 863/36 has two flat upper gables in SRF1. At the east end
  // a slab stands at +0.64 m above the building datum with a much
  // narrower block on its left. No low returns at the opposite end.
  // Keep the plan depth there. Its low cap height is an estimate,
  // using the slab on this same building. No fittings inferred.
  3330:[[0,.81,.64],[10,1.27,.64,[.565,.529,.516]]],
  3324:[[2,1.28,3.10,rose],[8,1.29,3.08,[.354,.26,.267]]],
  3326:[[9,1.28,2.96,rose],[15,1.22,2.97,brick]],
  3818:[[7,1.29,3.04,brick],[13,1.33,3.08,brick]],
  2530:[[8,1.06,2.05,grey],[14,1.14,2.26,grey]]
};

// The map and the editable building retain the original contour.
// The collision ring keeps both lower volumes and the door setback.
export function towerFoot144(b,plan){
  const cfg=ends[b.i];
  if(!cfg||b.roznavska83==null||b.ends144)return b;
  const p=b.p.slice(),n=p.length,volumes=[];
  let series=b.series;
  for(const [i,d,h,tone] of cfg){
    const j=(i+1)%n,[e,f]=p[(j+1)%n];
    let [x,z]=p[(i+n-1)%n],w=Math.hypot(e-x,f-z);
    const a=(e-x)/w,c=(f-z)/w;
    if(w<2.8||w>3.32||b.series.edges[i]?.windows?.length)return b;
    function at(u,v){return [x+u*a-v*c,z+u*c+v*a];}
    if(i===8&&b.i===2314){
      // 1061/7. This central bay belongs to the flat rear wall.
      // Ten repeated recesses have returns behind the adjacent face.
      p[i]=at(.11,0);p[j]=at(w-.11,0);
      series={...series,edges:{...series.edges,8:{
        windows:[[w/2-.11,2.10]],cellar:[],balconies:[]
      }}};
      continue;
    }
    if(i===13&&b.i===2314){
      // A low object is visible only at u=2.13–3.04, not across the
      // full 3 m strip. Keep the corner and the old index for the
      // uninterrupted blind face to the left of it.
      [x,z]=at(2.07,0);w-=2.07;
      p[12]=[x,z];
      series={...series,edges:{...series.edges,11:{
        windows:[],cellar:[],balconies:[]
      }}};
    }
    p[i]=at(0,d);p[j]=at(w,d);
    volumes.push({i,j,d,h,w,a,c,tone,x,z});
  }
  return {...b,p,series,ends144:{plan,volumes}};
}

// The roof and upper walls meet on a straight gable. Preserve edge
// numbers for the registered photographs and each adjacent window grid.
export function towerWall144(b){
  if(!b.ends144||b.ends144.foot)return b;
  const p=b.p.slice();
  for(const {i,j,w,x,z,a,c} of b.ends144.volumes){
    p[i]=[x+.11*a,z+.11*c];p[j]=[x+(w-.11)*a,z+(w-.11)*c];
  }
  return {...b,p,ends144:{...b.ends144,foot:b.p}};
}

// Front, sides and shallow flat cap only. None of the photographs
// resolves the function of these volumes, or a further entrance.
export function renderTowerFoot144(b,builder,base,dem){
  if(!b.ends144?.foot)return;
  for(const {i,d,h:rise,w,a,c,tone=b.series.basement,x,z} of b.ends144.volumes){
    const h=rise+(b.series.tower124?dem.surfaceAt(x+w*a/2-c*d,z+w*c/2+a*d)-base:0);
    const pt=(u,v,y)=>[x+u*a-v*c,y+base,z+u*c+v*a];
    const side=(l,r,s,t,n)=>{
      const len=Math.hypot(l-r,s-t);
      builder.addQuad('plasterClean',pt(l,s,-3),pt(r,t,-3),pt(r,t,h),pt(l,s,h),
        [0,0],[len/4.2,0],[len/4.2,(h+3)/4.2],[0,(h+3)/4.2],n,tone);
    };
    side(0,w,d,d,[-c,0,a]);
    side(0,0,-.015,d,[-a,0,-c]);
    side(w,w,d,-.015,[a,0,c]);
    if(b.i===3330&&i===10){
      // 3330_10. The raised portion occupies only the first metre.
      // Split the slab cap around its base, leaving no stacked faces.
      const pale=[.785,.768,.76],top=1.44,edge=.96,depth=.66;
      const cap=(l,r,s,t,y)=>builder.addQuad('plasterClean',
        pt(l,t,y),pt(r,t,y),pt(r,s,y),pt(l,s,y),
        [l,t],[r,t],[r,s],[l,s],[0,1,0],pale);
      cap(0,edge,depth,d,h);cap(edge,w,-.015,d,h);cap(0,edge,-.015,depth,top);
      const wall=(l,r,s,t,n)=>builder.addQuad('plasterClean',
        pt(l,s,h),pt(r,t,h),pt(r,t,top),pt(l,s,top),
        [0,0],[.24,0],[.24,.2],[0,.2],n,grey);
      wall(0,edge,depth,depth,[-c,0,a]);
      wall(0,0,-.015,depth,[-a,0,-c]);
      wall(edge,edge,depth,-.015,[a,0,c]);
      continue;
    }
    builder.addQuad('roofBitumen',pt(0,d,h),pt(w,d,h),pt(w,-.015,h),pt(0,-.015,h),
      [0,0],[w/2,0],[w/2,d/2],[0,d/2],[0,1,0]);
  }
}

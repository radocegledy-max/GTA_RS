import earcut from 'earcut';
import {works106,worksRoof106} from './mlynskaWorks106.js';

// Sections read from registered SRF1 returns in two orthogonal projections.
// Coordinates are metres from the minimum projection onto the indicated axis.
// Use continuous eaves, slab edges and repeated slopes, excluding treetops,
// power lines, antennas and isolated mechanical equipment on the roof.
const flat=top=>({top});
const profile=(angle,points,material='roofBitumen')=>({angle,points,material});
const gable=(angle,width,eave,peak,centre=width/2,material)=>
  profile(angle,[[0,eave],[centre,peak],[width,eave]],material);
const step=(angle,x,a,b)=>profile(angle,[[0,a],[x,a],[x,b],[200,b]]);
const arch=(angle,width,eave,peak)=>profile(angle,Array.from({length:17},(_,i)=>{
  const t=i*Math.PI/16;
  return [(1-Math.cos(t))*width/2,eave+(peak-eave)*Math.sin(t)];
}),'roofFlatWhite');
// The higher returns on these sites form closed rectangles on part of
// the roof only. Each is [u0,u1,v0,v1,deck,top] in the same local frame.
const raised=(angle,deck,...boxes)=>({
  ...profile(angle,[[0,deck],[200,deck]]),boxes
});
const roofs={
  45:step(158.44,16.4,11.55,8.2),
  505:gable(236.222,22.18,9.45,11.85,10.3),
  // Both spans share the valley, retaining the indented outline and piers.
  513:profile(146.109,[[0,7.05],[1.7,7.05],[9.8,8.64],[17.6,7.05],[25.7,8.64],[32.8,7.05],[40,7.05]]),
  937:step(135.401,21.4,6.62,8.58),
  1120:arch(131.319,12.27,2.8,7),
  1122:profile(130.059,[[0,5.75],[14.3,5.75],[20.7,8.3],[26.52,5.75]]),
  // Malohontská 2293. Three parallel light roofs (GKÚ/NLC), 16.7 m
  // apart. The first span is partly obscured. SRF1 measures the other
  // two ridges at 15.4–15.6 m. The taller red hip is local to the end
  // of the first span, with returns along v=29..33 and u=18..21 m.
  1217:{...profile(-64.587,[[0,10.65],[2.85,10.65],[11.55,15.45],[19.95,10.65],
          [28.1,15.45],[36.48,10.65],[44.88,15.53],[53.46,10.65]],'roofFlatWhite'),
        boxes:[[9.57,20.38,25.9,32,10.65,17.45,{crest:20.48,key:'roofTerra'}]]},
  1218:profile(206.354,[[0,5.48],[5.25,8.36],[11.5,5.48],[22,5.48]]),
  1222:gable(115.648,16.37,8,11.36,7.9),
  2024:{...step(209.657,14.9,10.87,4.52),boxes:[[5.84,9.7,11.64,14.55,10.87,13.43]]},
  2078:raised(29.71,7.93,[46.9,58.9,8.5,31.9,7.93,10.47]),
  2558:flat(10.72),
  // SRF1, four independent facade strips. Leave 1.04 m from the
  // front of the upper hall to the pipe centre (measuredStacks63).
  // Súp. č. 1818. Plan of the tower from the street scan; heights from the
  // airborne scan (DMP 1.0, 2019–2020): hall deck 5.4–6.1 m, tower roof
  // 18.2–18.5 m, northern bay 6.6–7.6 m. The earlier 12.5 and 22.35 m came
  // from vertical streaks of the street scan above the real wall tops.
  2562:raised(-176.876,5.75,[17.99,48.32,5.64,21.53,5.75,18.3],[3.6,18.6,40.5,48,5.75,7.2]),
  2568:flat(8.35),
  // Nová 886/2. End sections at v=0 and 31.5 m both reach 8.15 m
  // before the local ground correction. Higher returns are two flues.
  2604:profile(-54.187,[[0,3.8],[3,4.24],[3,5.25],[13,7.61],[17.22,7.12]],'roofTerra'),
  3140:flat(8.5),
  3837:raised(-45.075,8.46,[51,52.5,11.3,13.7,8.46,13.38]),
  3843:profile(-45.113,[[0,3.4],[2.2,3.4],[8.18,5.86],[14.19,3.4]]),
  3847:profile(225.317,[[0,7.95],[3.3,7.95],[10.4,9.57],[16.69,7.95]]),
  3860:raised(-45.424,6.12,[25.65,28.28,8.65,13.48,6.12,15.46]),
  3861:profile(224.5,[[0,7.55],[12.55,10.55],[25.1,7.55],[35,7.55]],'roofTerra'),
  3872:profile(128.273,[[0,5.04],[6.5,6.45],[12.75,5.04],[19.25,6.45],[25.5,5.04]],'roofFlatWhite'),
  4077:flat(8.78),
  4078:{...step(2.37,23.5,24.5,10.2),boxes:[
    [12.9,20.44,12.85,18.72,24.5,29.52],
    [4.85,7.35,5.1,7.55,24.5,28.13]
  ],paint:[.39,.38,.37]},   // v79: bare grey render on the street photos
  // Two 25.5 m diameter tanks. The continuous shells terminate at the
  // same elevation. Do not extrapolate their height onto adjacent sheds.
  4081:flat(29.7),
  4084:flat(29.7),
  4083:profile(-177.938,[[0,10.71],[48.8,10.71],[48.8,20.44],[79.6,20.44],[79.6,11.68],[123,11.68]]),
  4104:raised(-55.688,7.19,[85.12,98.92,12.45,52.49,7.19,10.46]),
  // GKÚ/NLC orthophoto, matching three roof lights across the bay.
  // SRF1 returns at v=20.3 and 32.7 m reach 12.4 m. The third row is
  // outside the near-side laser view and uses the same cross section.
  4107:raised(-145.889,10.5,...[8.37,20.37,32.37].map(v=>[12.42,36.78,v,v+3.1,10.5,12.4])),
  // 4110_2. The sheet rises continuously across the long warehouse:
  // 5.72, 6.36, 6.84 m at 2.25, 4.25, 6.25 m across the span.
  4110:profile(38.403,[[0,5.39],[2.25,5.72],[7.42,7.17],[11.9,5.7]],'roofFlatWhite'),
  4115:gable(3.721,15.33,5.48,7.27),
  5070:gable(-42.378,18.75,5.54,8.81,9.5,'roofTerra'),
  4170:profile(-177.754,[[0,5.9],[3.8,5.9],[3.8,8.96],[20.4,8.13],[20.4,5.9],[34,5.9]]),
  // The small raised part at the left end is present in both SRF1
  // and GKÚ/NLC. The spreading crown over the far end is excluded.
  4171:{...step(2.331,42.15,10.66,6.69),boxes:[[15.11,16.98,2.7,6.29,10.66,15.7]]},
  4263:arch(45.644,12.59,3.82,7.58),
  // Stavbárov. Common street pitch, 0.578 m/m on the unobstructed
  // red planes. Ignore the dormer fronts when fitting the slope.
  4313:gable(33.196,9.87,7.27,10.31,4.61,'roofTerra'),
  4346:gable(33.473,11.32,9.36,12.88,5.22,'roofTerra'),
  4895:raised(178.061,7.38,[20.62,24.96,24.28,30.48,7.38,12.72]),
  5274:gable(226.498,15.71,7.15,8.9,7.35),
  5439:gable(140.405,6.45,5.46,6.84,3.2,'roofTerra'),
  5593:flat(6.78),
  5972:arch(-49.748,10.91,2.97,6.46)
};

export function prepareIndustrialRoofs(models){
  for(const b of models){
    const s=roofs[b.i];
    if(!s||!b.rf||b.series||b.square||b.ho?.length||!['industrial','hall','retail'].includes(b.c))continue;
    if(b.estimate?.source==='scan'&&b.surveyRidge&&!b.industrialRoof)continue;
    const heights=s.points?.map(p=>p[1]);
    b.h=heights?Math.min(...heights):Math.round((s.top-.42)*100)/100;
    b.estimate={source:'scan',h:b.h};
    b.calibrated=false;
    b.rf={m:'flat'};
    b.r=s.material||'roofBitumen';
    delete b.surveyRidge;
    delete b.rise;
    if(heights){
      b.industrialRoof=true;
      b.surveyRidge=Math.max(...heights,...(s.boxes??[]).map(box=>box[6]?.crest??box[5]));
      b.rise=Math.round((b.surveyRidge-b.h)*100)/100;
    }
  }
}

export function industrialRoof(b,builder,yTop,roofKey,roofRgb,fullHeightFaces){
  if(!b.industrialRoof)return false;
  if(works106(b))return worksRoof106(b,builder,yTop,roofKey,roofRgb,drawSection);
  const s=roofs[b.i];
  return drawSection(b,builder,yTop,roofKey,roofRgb,fullHeightFaces ? {...s,fullHeightFaces} : s);
}

// Clip each convex Earcut triangle separately. Intersecting a concave
// footprint as a single polygon would bridge the gaps between its wings.
function cut(poly,t,sign){
  const out=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length];
    const da=(a[2]-t)*sign,db=(b[2]-t)*sign;
    if(da>=0)out.push(a);
    if(da*db<0){
      const f=da/(da-db);
      out.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,t]);
    }
  }
  return out;
}

export function drawSection(b,builder,yTop,key,rgb,{angle,points,boxes=[],fullHeightFaces,paint}){
  const theta=angle*Math.PI/180,tx=Math.cos(theta),tz=Math.sin(theta);
  const pos=b.p.map(([x,z])=>x*tx+z*tz),origin=Math.min(...pos);
  const p=b.p.map(([x,z],i)=>[x,z,pos[i]-origin]);

  const wall=(a,c,a0,c0,a1,c1,n)=>{
    const A=[a[0],a0,a[1]],B=[c[0],c0,c[1]],C=[c[0],c1,c[1]],D=[a[0],a1,a[1]];
    const u=Math.hypot(a[0]-c[0],a[1]-c[1])/4;
    if(u<1e-7)return;
    const k='plasterClean';
    if(c1>c0+1e-7)builder.addTri(k,A,B,C,[0,a0/4],[u,c0/4],[u,c1/4],n,paint);
    if(a1>a0+1e-7)builder.addTri(k,A,C,D,[0,a0/4],[u,c1/4],[0,a1/4],n,paint);
  };
  const datum=yTop-points.reduce((v,p)=>Math.min(v,p[1]),Infinity);
  const ringLength=p.length,holes=[];
  const ortho=Math.min(...b.p.map(([x,z])=>z*tx-x*tz));
  // Cut the exact openings in the main roof so that its surface does
  // not continue inside the tower. Wall normals point out of each box.
  for(const [u0,u1,v0,v1,lower,upper,hip] of boxes){
    const deck=datum+lower,top=datum+upper;
    const ring=[[u0,v0],[u0,v1],[u1,v1],[u1,v0]].map(([u,v])=>[
      (u+origin)*tx-(v+ortho)*tz,(u+origin)*tz+(v+ortho)*tx,u
    ]);
    holes.push(p.length);
    p.push(...ring);
    for(let i=0;i<4;i++){
      const a=ring[i],c=ring[(i+1)%4],dx=c[0]-a[0],dz=c[1]-a[1],L=Math.hypot(dx,dz);
      wall(a,c,deck,deck,top,top,[-dz/L,0,dx/L]);
    }
    const cap=ring.map(([x,z])=>[x,top,z]);
    if(hip){
      // Long axis along u. Both hips and the two pitched planes share
      // the same ridge vertices and terminate on the opening's walls.
      const half=(v1-v0)/2, v=v0+half+ortho;
      for(const u of [u0+half+origin,u1-half+origin])
        cap.push([u*tx-v*tz,datum+hip.crest,u*tz+v*tx]);
      const uv=cap.map(([x,,z])=>[x/4,z/4]);
      for(const [a,c,d] of [[0,1,4],[1,2,5],[1,5,4],[2,3,5],[3,0,4],[3,4,5]])
        builder.addTri(hip.key,cap[a],cap[c],cap[d],uv[a],uv[c],uv[d],[0,1,0],undefined,true);
      continue;
    }
    const uv=ring.map(([x,z])=>[x/4,z/4]);
    for(const i of [1,2])builder.addTri(key,cap[0],cap[i],cap[i+1],uv[0],uv[i],uv[i+1],[0,1,0],rgb,true);
  }
  const idx=earcut(p.flat(),holes,3);
  let arcLength=0;
  for(let j=1;j<points.length;j++){
    const [u,h]=points[j-1],[v,t]=points[j];
    if(u===v){
      // Vertical return between two horizontal wings.
      const sign=Math.sign(h-t),n=[sign*tx,0,sign*tz];
      const low=datum+Math.min(h,t),high=datum+Math.max(h,t);
      for(let i=0;i<idx.length;i+=3){
        const tri=[p[idx[i]],p[idx[i+1]],p[idx[i+2]]];
        const e=cut(tri,u,1).filter(q=>q[2]===u);
        if(e.length===2&&tri.some(q=>q[2]>u))wall(e[0],e[1],low,low,high,high,n);
      }
      continue;
    }
    const end=j===points.length-1 ? Math.max(...pos)-origin : v;
    const y=a=>datum+h+(t-h)*(a[2]-u)/(end-u);
    // Use cumulative distance along the arc so the material remains
    // continuous over adjacent slopes of each barrel vault.
    const slope=Math.hypot(1,(t-h)/(end-u));
    const uv=a=>[(-tz*a[0]+tx*a[1])/4,(arcLength+(a[2]-u)*slope)/4];
    const lift=a=>[a[0],y(a),a[1]];
    for(let i=0;i<idx.length;i+=3){
      const tri=[p[idx[i]],p[idx[i+1]],p[idx[i+2]]];
      const strip=cut(cut(tri,u,1),end,-1);
      for(let k=2;k<strip.length;k++){
        const a=strip[0],c=strip[k-1],d=strip[k];
        if(Math.abs((c[0]-a[0])*(d[1]-a[1])-(c[1]-a[1])*(d[0]-a[0]))<1e-9)continue;
        builder.addTri(key,lift(a),lift(c),lift(d),uv(a),uv(c),uv(d),[0,1,0],rgb,true);
      }
    }
    arcLength+=(end-u)*slope;
    // Extend only boundary faces to the roof, leaving no diagonal infill
    // walls inside the halls. Ring winding follows the city model.
    for(let i=0;i<ringLength;i++){
      // Some plans already supply full-height perforated exterior walls.
      if(fullHeightFaces?.has(i))continue;
      const a=p[i],c=p[(i+1)%ringLength],delta=c[2]-a[2];
      if(Math.max(a[2],c[2])<u||Math.min(a[2],c[2])>end)continue;
      const dx=c[0]-a[0],dz=c[1]-a[1],L=Math.hypot(dx,dz);
      if(L<1e-7)continue;
      const clamp=q=>{
        if(!delta||q[2]>=u&&q[2]<=end)return q;
        const x=Math.max(u,Math.min(end,q[2])),f=(x-a[2])/delta;
        return [a[0]+dx*f,a[1]+dz*f,x];
      };
      const l=clamp(a),r=clamp(c);
      wall(l,r,yTop,yTop,y(l),y(r),[-dz/L,0,dx/L]);
    }
  }
  return true;
}

import {roofBox} from './rimava.js';
import {schoolFace} from './schoolFronts.js';

// U,V are metres from the minimum projected coordinates, rotated by angle.
// Nodes are [u,v,height above yg+.14]. Triangle indices refer to the current
// cadastral outline first, followed by the internal ridges and valleys.
// Height control: registered SRF1 returns. Plan: GKÚ Ortofoto HRES. The
// folds behind the street are interpolated from the visible roof breaks.
const profiles={
  2087:{c:'modern_office',n:8,h:15.18}, // parapet +.42
  // Družstevná. Separate low and high wings, not a single mansard.
  2526:{c:'commercial', n:6, h:7.05, angle:36.829,
    nodes:[[6.55,11.9,9.52],[9.24,11.9,9.52],[11.9,9.24,10.42],[18.54,9.24,10.42]],
    triangles:[7,1,9,9,8,7,7,6,0,1,7,0,1,2,9,9,3,8,3,9,2,3,4,8,4,5,6,6,7,8,8,4,6,5,0,6]},
  2528:{c:'commercial', n:16, h:8.52, angle:-53.824,
    nodes:[[6.2,5.55,10.97],[6.2,11.21,10.97],[7.24,12.28,11.55],[33.68,12.28,11.55],[34.8,11.21,10.97],[34.8,5.55,10.97]],
    triangles:[19,1,20,1,19,0,1,2,20,2,3,21,21,20,2,3,4,21,4,5,21,5,6,21,21,7,20,7,21,6,18,8,17,8,18,19,19,20,7,8,19,7,8,9,16,16,17,8,9,10,16,10,11,16,11,12,16,12,13,17,17,16,12,13,14,17,14,15,18,18,17,14,15,0,19,19,18,15]},
  2529:{c:'commercial', n:20, h:12.03, angle:-53.681,
    nodes:[[7.9,5.66,14.85],[7.9,11.31,14.85],[8.95,12.36,15.33],[35.42,12.36,15.33],[36.55,11.24,14.85],[36.55,5.66,14.85],[42.28,19.31,12.03]],
    triangles:[26,1,2,26,3,4,1,26,0,3,26,2,4,5,25,5,6,25,25,7,24,7,25,6,22,8,21,8,22,23,23,24,7,8,23,7,8,9,20,20,21,8,9,10,20,10,11,20,11,12,20,20,13,21,13,20,12,17,14,15,15,16,17,18,19,22,18,13,17,14,17,13,21,18,22,13,18,21,22,0,23,0,22,19,23,0,26,4,25,24,24,23,26,26,4,24]},
  // Bottova. A raised central section joins the two long ridges.
  2910:{c:'commercial', n:30, h:12.01, angle:36.08,
    nodes:[[4.8,6.84,15.89],[10.49,6.84,16.29],[10.44,17.92,16.29],[10.43,20.55,18.64],[10.45,25.15,18.64],[10.47,27.82,16.29],[10.56,38.67,16.29],[4.92,38.67,15.92]],
    triangles:[1,35,34,33,32,28,28,29,0,28,34,33,1,28,0,34,28,1,35,2,36,2,35,1,2,3,37,37,36,2,3,4,37,4,5,36,36,37,4,5,6,36,6,7,36,36,8,35,8,36,7,8,9,35,35,10,34,10,35,9,10,11,34,34,12,33,12,34,11,12,13,33,13,14,32,32,33,13,14,15,32,15,16,31,31,32,15,16,17,31,17,18,31,18,19,31,19,20,31,20,21,31,21,22,23,23,31,21,23,24,31,24,25,30,30,31,24,25,26,30,30,27,31,27,30,26,27,28,32,32,31,27]},
  // Šrobárova. The repeated red roof planes above the side wing are
  // separate from the steep central bay (SRF1 Y = 1.325 U − .030 V + 12.782).
  3111:{c:'historic', n:39, h:12.15, angle:-152.939,
    nodes:[[7,5.58,16.62],[15.2,5.52,16.62],[7.03,27.91,16.62],[6.78,33.86,20.75],
      [10.18,33.42,16.24],[20.33,33.51,15.15],[39.69,33.51,15.15],[7.26,39.04,16.62],
      [7.36,61.74,16.62],[26.63,61.69,16.62],[29.47,59.18,14.76],[3.35,33.86,16.21],
      [3.35,30.45,16.31],[3.35,37.27,16.11],[10.18,30.45,16.24],[10.18,37.27,16.24]],
    triangles:[5,3,4,5,6,47,2,46,1,3,5,2,46,2,47,2,5,47,6,7,48,48,47,6,7,8,49,49,48,7,8,9,49,10,11,48,10,49,9,49,10,48,
      11,12,13,14,15,16,47,48,11,14,16,47,47,11,13,13,14,47,16,17,46,46,47,16,18,19,43,19,20,44,44,43,19,20,21,22,20,45,44,45,20,22,
      22,23,45,23,24,25,25,44,45,45,23,25,44,26,43,26,44,25,27,43,26,41,29,39,29,41,28,29,30,40,40,39,29,30,31,40,31,32,39,39,40,31,33,34,35,39,32,33,33,35,39,36,37,41,39,35,36,36,41,39,
      38,0,50,38,50,51,50,0,52,1,0,52,1,52,46,37,38,51,51,41,37,
      46,52,54,41,51,53,46,54,18,46,18,17,18,54,43,27,41,53,27,53,43,41,27,28,
      42,51,50,42,50,52,42,52,54,42,54,43,42,43,53,42,53,51]},
};
const annexTop=4.03;
// 2529_2. The five 2.2 m recesses in the one-storey wing end at
// U=16.8. The next 5.3 m return to a darker plane at V=-1.71,
// above a step about 0.16 m high. Screen divisions are inferred.
const annexWall={
  color:[.54,.56,.27],bands:[],
  cells:[...[1.94,5.09,8.24,11.39,14.54].map(x=>({x,w:2.2,b:1.39,t:3.11,type:'light',depth:.22})),
    {x:19.47,w:5.24,b:.16,t:3.31,type:'door',depth:1.71}]
};

export function preparePublicRoofs46(models){
  for(const b of models){
    const extra=equipment[b.i];
    if(extra&&b.c==='commercial'&&b.p.length===extra.n&&!b.ho?.length&&b.rf&&!b.airborneRoof){
      b.publicEquipment46=true;
      if(b.i===1724)b.r='roofTerra';
      continue;
    }
    const p=profiles[b.i];
    if(!p||b.c!==p.c||b.p.length!==p.n||b.ho?.length||!b.rf||b.airborneRoof)continue;
    b.publicRoof46=true;
    b.h=p.h;
    b.estimate={source:'scan',h:p.h};
    b.calibrated=false;
    b.rf={m:'flat'};
    if(!p.nodes)continue;
    b.r=b.i===3111?'roofChurchTerra':'roofTerra';
    b.surveyRidge=Math.max(...p.nodes.map(q=>q[2]));
    b.rise=Math.round((b.surveyRidge-b.h)*100)/100;
  }
}

function vertices(b,base){
  const p=profiles[b.i], theta=p.angle*Math.PI/180;
  const dx=Math.cos(theta),dz=Math.sin(theta);
  const a=Math.min(...b.p.map(([x,z])=>x*dx+z*dz));
  const c=Math.min(...b.p.map(([x,z])=>z*dx-x*dz));
  return [...b.p.map(([x,z],i)=>[x,base+b.h+(b.i===3111&&(i===38||i===0)?1.87:0),z]), ...p.nodes.map(([u,v,h])=>[
    dx*(a+u)-dz*(c+v),base+b.h+(h-p.h),dz*(a+u)+dx*(c+v)])];
}

function panel(builder,a,c,y0,y1,color){
  const dx=c[0]-a[0],dz=c[2]-a[2],len=Math.hypot(dx,dz);
  builder.addQuad('plasterClean',[a[0],y0,a[2]],[c[0],y0,c[2]],[c[0],y1,c[2]],[a[0],y1,a[2]],
    [0,0],[len/4,0],[len/4,(y1-y0)/4],[0,(y1-y0)/4],[-dz/len,0,dx/len],color);
}

// Družstevná 9. Passes 44, 45, 47 agree on a step in the end wall.
// Only the plinth follows the survey ring. The low room is at U=1.54,
// the blind upper wall at U=2.43. Two external flues, visible in HRES,
// rise above the eave. Diameters, brackets and hidden returns estimated.
function serviceEnd2529(b,builder,base,dem){
  const A=profiles[2529].angle*Math.PI/180,dx=Math.cos(A),dz=Math.sin(A);
  const a=Math.min(...b.p.map(([x,z])=>x*dx+z*dz));
  const c=Math.min(...b.p.map(([x,z])=>z*dx-x*dz));
  const frame={dx,dz,x:a*dx-c*dz,z:a*dz+c*dx};
  const at=(u,v)=>[frame.x+dx*u-dz*v,0,frame.z+dz*u+dx*v];
  const box=(u,v,w,d,h,k,key,color)=>roofBox(builder,frame,u,v,base+h,base+k,w,d,key,color);
  const p=vertices(b,base),corner=at(2.43,12.59);
  const wall=[.41,.53,.23],slate=[.32,.35,.42],stone=[.26,.27,.25];
  const curb=.82;
  for(let i=13;i<=17;i++)panel(builder,p[i],p[i+1],base-3,base+curb,stone);
  // Close the plinth and the underside of the overhanging hips.
  p.push(corner);
  for(const [h,ny] of [[curb,1],[b.h,-1]]){
    const deck=i=>[p[i][0],base+h,p[i][2]];
    for(const f of [[15,16,17],[14,15,17],[14,17,13],[13,17,18],[13,18,27]]){
      const pts=f.map(deck);
      builder.addTri('plasterClean',...pts,...pts.map(([x,,z])=>[x/3,z/3]),[0,ny,0],stone);
    }
  }
  panel(builder,p[13],corner,base+curb,base+b.h,wall);
  panel(builder,corner,p[18],base+curb,base+b.h,wall);
  panel(builder,p[18],p[19],base-3,base+b.h,wall);
  const l=at(1.54,12.62),r=at(1.54,15.82),xz=t=>[t[0],t[2]];
  panel(builder,p[13],l,base+curb,base+3.46,slate);
  panel(builder,r,p[18],base+curb,base+3.46,slate);
  schoolFace({...b,h:3.46},'2529_14',builder,base,dem,null,xz(l),xz(r),{
    color:slate,bottom:curb,bands:[],omitFascia:true,
    cells:[{x:2.07,w:1.41,b:2.39,t:3.23,type:'light',depth:.67,mullions:[2.07]}]
  });
  box(1.91,14.22,1.08,3.27,3.46,3.56,'anthraciteMetal');
  const steel=[.55,.65,.76];
  for(const [v,top] of [[15.94,14.53],[16.65,14.69]]){
    const [x,,z]=at(1.91,v);
    for(let i=0;i<10;i++){
      const radius=.145,t=i*Math.PI/5,k=t+Math.PI/5;
      const pt=(s,y)=>[x+radius*Math.cos(s),base+y,z+radius*Math.sin(s)];
      builder.addQuad('plasterClean',pt(t,2.1),pt(k,2.1),pt(k,top),pt(t,top),
        [0,0],[.09,0],[.09,3],[0,3],[Math.cos((t+k)/2),0,Math.sin((t+k)/2)],steel);
      builder.addTri('anthraciteMetal',pt(t,top),pt(k,top),[x,base+top,z],
        [0,0],[1,0],[0,1],[0,1,0]);
    }
    for(const h of [2.14,4.81,7.99,11.02])box(2.18,v,.60,.09,h-.04,h+.04,'anthraciteMetal');
  }
}

// At 2529, the L-shaped strip wrapping the end of the wing ends at the lower
// grey metal deck. The return at U=42.28 carries the upper classroom floors.
// The collision ring stays at street level. No cuts assumed on the blind return.
export function renderPublicAnnex46(b,i,builder,base,dem){
  if(b.publicRoof46&&b.i===3111&&i===38){
    tompaCrown(b,builder,base,vertices(b,base));
    return false; // The entrance and both storeys below still use the school frontage.
  }
  if(!b.publicRoof46||b.i!==2529)return false;
  if(i>=13&&i<=18){
    if(i===13)serviceEnd2529(b,builder,base,dem);
    return true;
  }
  if(i>3)return false;
  const a=b.p[i],c=b.p[i+1];
  if(i===2 && !(b.f?.[i]&1) && schoolFace({...b,h:annexTop},'2529_2',builder,base,dem,null,a,c,annexWall))return true;
  panel(builder,[a[0],0,a[1]],[c[0],0,c[1]],base-3,base+annexTop,[.54,.56,.27]);
  if(i===0){
    const v=vertices(b,base);
    for(const [a,c] of [[0,26],[26,4]])panel(builder,v[a],v[c],base+annexTop,base+b.h,[.41,.53,.23]);
  }
  return true;
}

// The upper strip on the main front is 1.87 m taller than the wings.
// SRF1 defines its coping, pediment, four short projections and narrow
// finial. Hidden returns, mouldings, finish and pole taper are estimates.
function tompaCrown(b,builder,base,v){
  const cream=[.91,.75,.55],stone=[.94,.85,.7],clay=[.76,.46,.29];
  const [x,z]=b.p[38], [a,c]=b.p[0], L=Math.hypot(a-x,c-z);
  const dx=(a-x)/L,dz=(c-z)/L,frame={dx,dz,x,z};
  const point=(u,y,r)=>[x+dx*u-dz*r,base+y,z+dz*u+dx*r];
  const block=(u,w,r,d,lo,hi,rgb)=>roofBox(builder,frame,u,r,base+lo,base+hi,w,d,'plasterClean',rgb);
  panel(builder,v[38],v[0],base+b.h,base+14.02,cream);
  for(const [i,j,k] of [[37,38,38],[0,1,0]]){
    const l=v[i],r=v[j],d=Math.hypot(l[0]-r[0],l[2]-r[2]);
    builder.addTri('plasterClean',[l[0],base+b.h,l[2]],[r[0],base+b.h,r[2]],v[k],
      [0,0],[d/4,0],[k===j?d/4:0,1.87/4],[(l[2]-r[2])/d,0,(r[0]-l[0])/d],cream);
  }
  block(L/2,L+.1,.055,.17,12.17,12.35,stone);
  block(L/2,L+.15,.09,.21,13.50,13.72,clay);
  block(L/2,L+.25,.13,.31,13.72,13.91,stone);
  block(L/2,L+.32,.14,.36,13.91,14.05,cream);
  for(const u of [.48,4.90,10.07,L-.45]){
    block(u,.52,.11,.46,12.34,14.61,cream);
    block(u,.64,.13,.52,14.53,14.73,stone);
    block(u,.48,.12,.43,14.73,14.83,clay);
  }
  // Apex at 7.46 m along edge 38, above the paired windows and entry.
  const h=7.46,out=[-dz,0,dx];
  const face=(depth,side)=>builder.addTri('plasterClean',point(h-2.37,13.86,depth),
    point(h+2.37,13.86,depth),point(h,16,depth),[0,0],[1.18,0],[.59,.54],side,cream);
  face(.23,out);
  face(-.35,out.map(x=>-x));
  const strip=(p,q,r,s,n,color)=>builder.addQuad('plasterClean',p,q,r,s,
    [0,0],[.8,0],[.8,.14],[0,.14],n,color,true);
  for(const sign of [-1,1]){
    const end=h+2.37*sign;
    strip(point(h,16,-.35),point(end,13.86,-.35),point(end,13.86,.23),point(h,16,.23),[0,1,0],stone);
    const moulding=(y0,y1,back,front,color)=>{
      const A=point(h,y0,front),B=point(end,y0-2.14,front);
      const C=point(end,y1-2.14,front),D=point(h,y1,front);
      const E=point(h,y0,back),F=point(end,y0-2.14,back);
      const G=point(end,y1-2.14,back),H=point(h,y1,back);
      strip(A,B,C,D,out,color);
      strip(A,B,F,E,[0,-1,0],color);
      strip(D,C,G,H,[0,1,0],color);
      strip(E,F,G,H,out.map(x=>-x),color);
      strip(B,C,G,F,[sign*dx,0,sign*dz],color);
    };
    moulding(15.67,15.9,.20,.27,clay);
    moulding(15.9,16.1,-.38,.33,stone);
  }
  block(h,.4,.06,.6,15.94,16.37,stone);
  // 16 returns in a 46 x 60 cm column above the pyramid.
  const cap={...frame,x:v[42][0],z:v[42][2]};
  for(const [lo,hi,w] of [[20.39,20.88,.37],[20.88,21.31,.16],[21.31,21.54,.28],[21.54,22.75,.085]])
    roofBox(builder,cap,0,0,base+lo,base+hi,w,w,'anthraciteMetal');
}

export function renderPublicRoof46(b,builder,yTop,pitchTriangle){
  if(b.publicEquipment46)renderEquipment46(b,builder,yTop,equipment[b.i]);
  if(!b.publicRoof46)return false;
  if(b.i===2087){
    renderEquipment46(b,builder,yTop,{angle:-64.863645});
    return false; // still render the original deck and its parapet
  }
  const p=profiles[b.i], base=yTop-b.h;
  const v=vertices(b,base), atDeck=([x,,z])=>[x,base+annexTop,z];
  for(let j=0;j<p.triangles.length;j+=3){
    const ids=p.triangles.slice(j,j+3), pts=ids.map(i=>v[i]);
    if(b.i===2529&&ids.some(k=>k>=1&&k<=3)){
      const flat=pts.map(atDeck);
      builder.addTri('roofFlatWhite',...flat,...flat.map(([x,,z])=>[x/4,z/4]),[0,1,0],[.52,.55,.57]);
    }else if(b.i===3111&&ids.includes(22)&&ids.includes(23)){
      // Vertical end of the east cross wing.
      const [x,z]=b.p[22], [a,c]=b.p[23], len=Math.hypot(x-a,z-c);
      builder.addTri('plasterClean',...pts,[0,0],[len/4,0],[len/8,.75],
        [(z-c)/len,0,(a-x)/len],[.91,.76,.55]);
    }else pitchTriangle(...pts);
  }
  return true;
}

// These features sit on existing roofs. Keep the surrounding deck, eaves,
// surveyed heights, collision polygon and every non-roof edge unchanged.
const equipment={
  2577:{angle:-54.436,n:32},
  4503:{angle:44.069,n:18},
  1724:{angle:-67.487,n:4},
};
function renderEquipment46(b,builder,yTop,p){
  const theta=p.angle*Math.PI/180,dx=Math.cos(theta),dz=Math.sin(theta);
  const a=Math.min(...b.p.map(([x,z])=>x*dx+z*dz)),c=Math.min(...b.p.map(([x,z])=>z*dx-x*dz));
  const frame={dx,dz,x:a*dx-c*dz,z:a*dz+c*dx};
  const box=(u,v,w,d,s,t,k,paint)=>roofBox(builder,frame,u,v,yTop+s,yTop+t,w,d,k,paint);
  const white=[.83,.81,.76];
  if(b.i===2087){
    // Roof of the police building. At U=34 m the lower SRF1 pass
    // peaks at 18.87 m, the overlapping one at 24.05 m. The paired
    // street levels differ by 5.28 m. Keep only one light housing.
    // Width and cap are estimates from the HRES plan and return span.
    const pale=[.72,.76,.8];
    box(33.91,4.85,1.30,1.72,-.04,3.54,'plasterClean',pale);
    box(33.91,4.85,1.46,1.86,3.52,3.64,'roofFlatWhite');
    // Lower strip aligned with the short projection of the end wall.
    // Most returns on V=1.84 reach 17.01 m between U=36 and 37.7.
    box(37.32,1.16,2.77,1.29,-.04,1.73,'plasterClean',pale);
    box(37.32,1.16,2.87,1.36,1.71,1.83,'roofFlatWhite');
  }else if(b.i===2577){
    // Školská 31/15. Returns on V=42.64 and 46.27, end wall at U=24.3.
    // The light back and rust-coloured cap are visible in SRF1 and HRES.
    box(28.02,44.45,7.44,3.55,.02,6.51,'plasterClean',white);
    box(28.02,44.45,7.62,3.68,6.51,6.64,'plasterClean',[.48,.21,.13]);
  }else if(b.i===4503){
    // K. Mikszátha. One broad low housing, then a smaller, offset one.
    // Nearest faces are at V=18.57 and 18.15. No extra floors below.
    box(44.66,20.07,5.99,3,.02,2.27,'plasterClean',[.55,.59,.63]);
    box(44.66,20.07,6.14,3.14,2.27,2.45,'plasterClean',white);
    box(49.19,19.1,2.89,1.9,.02,3.02,'anthraciteMetal');
  }else if(b.i===1724){
    // The DEM varies by 4.3 m here. Use the difference between the
    // observed cornice (19.42) and the equipment, not its absolute datum.
    // The return cluster is on the mast, not a 30 m high school wall.
    box(39.19,3.18,2.95,2.66,.35,1.92,'anthraciteMetal');
    builder.antennaPass?.(true);
    box(39.19,3.18,.19,.19,1.91,10.43,'anthraciteMetal');
    for(const [u,v,w,d,lo,hi] of [
      [38.93,4.1,.26,.44,8.8,11.22],[40,2.73,.27,.39,7.93,10.13],
      [40.17,3.94,.27,.31,8.8,10.34],[38.27,3.11,.34,.28,9.71,10.27],
      [39.08,2.2,.26,.24,9.75,10.34]
    ]){
      box(u,v,w,d,lo,hi,'plasterClean',white);
      const mid=(lo+hi)/2;
      box((u+39.19)/2,3.18,.07+Math.abs(u-39.19),.07,mid-.04,mid+.04,'anthraciteMetal');
      box(u,(v+3.18)/2,.07,.07+Math.abs(v-3.18),mid-.04,mid+.04,'anthraciteMetal');
    }
    builder.antennaPass?.(false);
  }
}

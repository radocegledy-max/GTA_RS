import {drawSection,industrialRoof} from './industrialRoofs.js';
import {buildElevation} from './squareMasonry.js';
import {perforatedWall} from './facadePlan.js';

// Registered SRF1 sections. Only the return connected to the street enters
// these profiles. E.g. the upper image of the Lidl apron (3208) is 5.12 m
// above the lower one, even across the parking lot. Do not lift that roof.
const sections={
  // Both ends of the long hall show the same fall, highest on edge 2.
  50:{angle:66.922,points:[[0,4.23],[12.52,5.08]]},
  // The roof lines on the short ends are independent of the trees behind.
  3864:{angle:40.55,points:[[0,4.63],[6.22,5.94],[12.34,4.64]]},
  3867:{angle:46.166,points:[[0,5.02],[5.53,6.28],[11.81,4.82]]},
  // The 24.9 m front (4206_6) is the high part. On the right a separate,
  // lower sheet starts at the step in the footprint, at about 53.4 m.
  4206:{angle:-53.266,points:[[0,6.84],[53.4,6.84],[53.4,5.6],[94,5.6]]},
  4212:{angle:24.478,points:[[0,3.83],[4.15,5.86],[8.23,3.85]]},
  // Gorkého 31A. Keep the existing height of the unsurveyed rear wings.
  // The street span slopes in both directions from the 5.2 m ridge.
  5330:{angle:-51.34,points:[[0,5.02],[29.24,5.02],[29.24,3.48],[35.18,5.2],[41.12,3.48]]},
};
export const survey46Tops={50:5.08,3864:5.94,3867:6.28,4206:6.84,4212:6.44,5330:13.33};
export function prepareSurvey46(models){
  for(const b of models){
    const s=sections[b.i];
    if(!s||b.c!==(b.i===5330?'commercial':'industrial')||b.ho?.length||b.zbgis||b.square||b.surveyedComplex)continue;
    b.h=Math.min(...s.points.map(p=>p[1]));
    b.survey46=true;
    b.estimate={source:'scan',h:b.h};
    b.calibrated=false;
    b.rf={m:'flat'};
    b.r=b.i===4212?'roofTerra':'roofBitumen';
    b.surveyRidge=survey46Tops[b.i];
    b.rise=+(b.surveyRidge-b.h).toFixed(2);
  }
}
function plane(builder,key,a,b,c,d,normal,tint){
  const u=Math.hypot(...a.map((v,i)=>v-b[i]))/4,v=Math.hypot(...a.map((v,i)=>v-d[i]))/4;
  builder.addQuad(key,a,b,c,d,[0,0],[u,0],[u,v],[0,v],normal,tint);
}
// The square roof has a flared foot and a steeper tip. Three bands from
// 0.5 m cross-sections at the two symmetry axes. The survey is translated
// to the centre of the cadastrally mapped entrance before fitting.
function entranceRoof(b,builder,base,key,rgb){
  const p=b.p,[x,z]=p[2],dx=p[3][0]-x,dz=p[3][1]-z,L=Math.hypot(dx,dz);
  const a=[x+dz,z-dx],c=[p[3][0]+dz,p[3][1]-dx];
  const rear=[p[0],p[1],a,c,...p.slice(4)];
  drawSection({p:rear},clearEdges(builder,[[p[1],a],[a,c],[c,p[4]]]),base+b.h,key,rgb,sections[5330]);
  const ring=[a,p[2],p[3],c],cx=(x+c[0])/2,cz=(z+c[1])/2;
  for(const j of [0,2,3]){
    // The front itself is built as one wall around the arched opening.
    const [u,v]=ring[j],[q,r]=ring[(j+1)%4];
    plane(builder,'plasterClean',[u,base+b.h,v],[q,base+b.h,r],[q,base+7.32,r],[u,base+7.32,v],
      [(v-r)/L,0,(q-u)/L],[.84,.77,.63]);
  }
  const at=(i,r,h)=>[cx+(ring[i][0]-cx)*2*r/L,base+h,cz+(ring[i][1]-cz)*2*r/L];
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    for(const [a,h,c,t] of [[L/2,7.32,3.28,7.86],[3.28,7.86,.8,11.67]]){
      const A=at(i,a,h),B=at(j,a,h),C=at(j,c,t),D=at(i,c,t);
      const w=a*.5,d=c*.5,v=Math.hypot(a-c,t-h)/4;
      builder.addTri(key,A,B,C,[0,0],[w,0],[(w+d)/2,v],[0,1,0],rgb,true);
      builder.addTri(key,A,C,D,[0,0],[(w+d)/2,v],[(w-d)/2,v],[0,1,0],rgb,true);
    }
    builder.addTri(key,at(i,.8,11.67),at(j,.8,11.67),[cx,base+13.33,cz],[0,0],[.4,0],[.2,.46],[0,1,0],rgb,true);
  }
}
function dormer(b,builder,base){
  const [x,z]=b.p[3],[a,c]=b.p[0],L=Math.hypot(a-x,c-z),tx=(a-x)/L,tz=(c-z)/L;
  const P=(u,y,v)=>[x+tx*u+tz*v,base+y,z+tz*u-tx*v];
  // Small sheet canopy over the two-light window on 4212_3.
  const n=[-tz,0,tx],lo=10.63,hi=15.48;
  const shade=[.59,.62,.65],trim=[.85,.86,.87];
  const rect=(key,l,r,s,t,d,col)=>plane(builder,key,P(l,s,d),P(r,s,d),P(r,t,d),P(l,t,d),n,col);
  rect('plasterClean',lo,hi,3.83,5.54,0,shade);
  for(const u of [lo,hi])plane(builder,'plasterClean',P(u,3.83,0),P(u,5.8,4.1),P(u,6.44,4.1),P(u,5.54,0),
    [tx*(u===lo?-1:1),0,tz*(u===lo?-1:1)],shade);
  plane(builder,'roofFlatWhite',P(lo,5.54,0),P(hi,5.54,0),P(hi,6.44,4.1),P(lo,6.44,4.1),[0,1,0]);
  plane(builder,'plasterClean',P(lo,5.8,4.1),P(hi,5.8,4.1),P(hi,6.44,4.1),P(lo,6.44,4.1),[tz,0,-tx],shade);
  rect('plasterClean',11.77,13.43,4,5.22,-.03,trim);
  for(const l of [11.84,12.64])rect('winGlassModern',l,l+.72,4.09,5.14,-.045);
}
export function renderSurveyRoof46(b,builder,yTop,key,rgb){
  if(b.i===4171&&b.industrialRoof)return industrialRoof(b,clearEdges(builder,[[b.p[9],b.p[10]]]),yTop,key,rgb);
  if(!b.survey46)return false;
  if(b.i===5330)entranceRoof(b,builder,yTop-b.h,key,rgb);
  else {
    drawSection(b,builder,yTop,key,rgb,sections[b.i]);
    if(b.i===4212)dormer(b,builder,yTop-b.h);
  }
  return true;
}

// Let the measured frontage take the full wall height. Exclude the
// overlapping roof infill on the same segment, including clipped pieces.
function clearEdges(builder,segments){
  return {addTri(key,a,b,c,...args){
    if(key==='plasterClean'&&segments.some(([[x,z],[u,v]])=>{
      const dx=u-x,dz=v-z,L2=dx*dx+dz*dz;
      return [a,b,c].every(([X,,Z])=>{
        const f=((X-x)*dx+(Z-z)*dz)/L2;
        return f>=-1e-6&&f<=1.000001&&Math.abs((X-x)*dz-(Z-z)*dx)<1e-6;
      });
    }))return;
    builder.addTri(key,a,b,c,...args);
  }};
}

export const survey46Faces=['4212_3','5330_0','5330_1','5330_2','5330_3','5330_4','4171_9'];
export function renderSurvey46(b,i,builder,base,dem){
  if(!(b.survey46||b.i===4171&&b.industrialRoof)||b.f?.[i]&1)return false;
  const key=b.i+'_'+i;
  if(!survey46Faces.includes(key))return false;
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length];
  const L=Math.hypot(a-x,c-z),tx=(a-x)/L,tz=(c-z)/L;
  const n=[-tz,0,tx],at=(u,y,d=0)=>[x+tx*u-tz*d,base+y,z+tz*u+tx*d];
  const ground=u=>dem.surfaceAt(x+tx*u,z+tz*u)-base;
  const face=(material,l,r,s,t,d,col)=>plane(builder,material,at(l,s,d),at(r,s,d),at(r,t,d),at(l,t,d),n,col);
  const pierce=(openings,paint)=>perforatedWall(builder,[x,z],[tx,tz],n,L,base,-3,b.h,openings,paint);
  const inset=({l,r,b:s,t},material,color,depth=.12)=>{
    face(material,l,r,s,t,-depth,color);
    const shadow=[.31,.29,.26];
    for(const u of [l,r]){
      const f=u===l?1:-1;
      plane(builder,'plasterClean',at(u,s,0),at(u,t,0),at(u,t,-depth),at(u,s,-depth),[tx*f,0,tz*f],shadow);
    }
    for(const y of [s,t])plane(builder,'plasterClean',at(l,y,0),at(r,y,0),at(r,y,-depth),at(l,y,-depth),[0,y===s?1:-1,0],shadow);
  };
  if(key==='4212_3'){
    // Frame 4212_3, aligned to the two loading openings and the small
    // window directly below the dormer. Leave the actual trim continuous.
    const cells=[{l:6.62,r:9.41,b:ground(8)-.03,t:2.91},{l:20.55,r:24.27,b:ground(22.4)-.03,t:3.1},
      {l:11.81,r:13.4,b:1.41,t:2.64}];
    pierce(cells,[.062,.081,.11]);
    for(const [j,q] of cells.entries()){
      inset(q,j===2?'winGlassModern':'garageWall',j===2?undefined:[.65,.7,.76]);
      if(j<2)for(let k=1;k<6;k++){
        const s=q.b+(q.t-q.b)*k/6;
        face('anthraciteMetal',q.l,q.r,s,s+.024,-.1);
      }
    }
    for(const [l,r] of [[0,6.62],[9.41,11.81],[13.4,20.55],[24.27,L]])
      face('plasterClean',l,r,1.58,2.29,.018,[.69,.258,.054]);
    return true;
  }
  if(key==='5330_4'){
    // Round window and service door. Cut a square in the wall and fill
    // only its four corners, leaving the round reveal and recessed pane.
    const u=4.94,y=1.48,R=.78,paint=[.85,.82,.76];
    const door={l:10.01,r:10.9,b:ground(10.47)-.03,t:2.36};
    pierce([{l:u-R,r:u+R,b:y-R,t:y+R},door],paint);
    inset(door,'shopGlass',[.29,.24,.21],.21);
    const point=(j,r,d,square=false)=>{
      const theta=j*Math.PI/12,c=Math.cos(theta),s=Math.sin(theta);
      if(square)r/=Math.max(Math.abs(c),Math.abs(s));
      return at(u+r*c,y+r*s,d);
    };
    for(let j=0;j<24;j++){
      const ring=(r1,r2,d1,d2,k,tint,square=false)=>{
        const A=point(j,r1,d1),B=point(j,r2,d2,square),C=point(j+1,r2,d2,square),D=point(j+1,r1,d1);
        if(Math.hypot(...A.map((v,i)=>v-B[i]))>1e-5)builder.addTri(k,A,B,C,[0,0],[1,0],[1,1],n,tint);
        if(Math.hypot(...D.map((v,i)=>v-C[i]))>1e-5)builder.addTri(k,A,C,D,[0,0],[1,1],[0,1],n,tint);
      };
      ring(R,R,0,0,'plasterClean',paint,true);
      ring(R-.09,R,-.11,0,'plasterClean',[.24,.15,.08]);
      builder.addTri('winGlassModern',at(u,y,-.11),point(j,R-.09,-.11),point(j+1,R-.09,-.11),
        [.5,.5],[.5+.5*Math.cos(j*Math.PI/12),.5+.5*Math.sin(j*Math.PI/12)],
        [.5+.5*Math.cos((j+1)*Math.PI/12),.5+.5*Math.sin((j+1)*Math.PI/12)],n);
    }
    return true;
  }
  if(key==='5330_0'){
    // The survey resolves the continuous plaster and eaves. Shrubs hide
    // the base, so do not project the entrance bays onto this wall.
    pierce([],[.85,.82,.76]);
    return true;
  }
  const openings=[],h=key==='4171_9'?10.66:key==='5330_2'?7.32:b.h;
  if(key==='4171_9'){
    // Continuous post-and-beam window banks, fourth lower bay set back.
    for(let j=0;j<7;j++){
      const x=3.37+6.01*j;
      openings.push({type:'window',x,w:4.71,b:7.88,t:9.81});
      if(j!==3)openings.push({type:'window',x,w:4.71,b:4.55,t:6.46});
      else openings.push({type:'door',x,w:2.22,t:5.54});
    }
  }else if(key==='5330_2'){
    openings.push({x:L/2,w:2.05,t:2.95,type:'portal'},{x:L/2,w:1.26,b:4.01,t:5.6,type:'window'});
  }
  const color=key==='4171_9'?'#c5b8ab':key==='5330_2'?'#dfb883':'#eee7db';
  buildElevation(builder,{style:'house',color,eave:h,floors:[{openings}]},
    b.i,[x,z],[tx,tz],n,L,base,h,ground);
  return true;
}

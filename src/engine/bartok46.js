import {squareMesh,drawSquareRoof} from './squareRoofMesh.js';
import {historicElevation} from './historicFronts.js';
import {buildElevation} from './squareMasonry.js';

// Heights above yg+.14. Coordinates are relative to the minimum U,V of
// each local ring. U runs towards the street along the specified pair of
// wall vertices. V increases clockwise in map coordinates. For the upper
// envelope of intersecting roofs we use the same clipping as the square.
// Each inner list describes one roof as min(aU+bV+c, ...).
const surfaces={
  // Daxnera 1251. Four diagonal hips in Ortofotomozaika SR 2024. The
  // recorded 46.5% end pitch meets the crest ~6.6 m from the end. Keep
  // the official total height, the street pass is vertically offset.
  2103:{axis:[1,0],h:15.52,material:'roofTerra',wings:[
    [[.465,0,15.52],[-.465,0,42.16],[0,.49,15.52],[0,-.49,21.73],[0,0,18.59]]]},
  // B. Bartóka. High gables facing the street, and a hip at the back.
  // SRF1 measures the rear slope and ridge. The obscured opposing planes
  // are completed from the roof junction on the ortho.
  2388:{axis:[0,1],h:9.46,material:'roofTerra',wings:[
    [[.946,.055,9.21],[.011,-.886,19.70],[0,1.05,10.18],[0,0,15.36]]]},
  2389:{axis:[3,2],h:9.31,material:'roofTerra',wings:[
    [[1.117,.026,10.08],[0,.92,10.2],[0,-.847,19.55],[0,0,14.78]]]},
  // Lower return at the back. The two higher lines above this roof are
  // shifted returns, not a second storey.
  2390:{axis:[7,6],h:4.64,material:'roofSlate',wings:[
    [[.583,.007,4.746],[.016,-.892,23.29],[0,.845,4.83],[0,0,8.65]]]},
  // 6,348 airborne ground-excluded samples inside a 27 cm inset. The
  // photographed three arches belong to a lower rear wing with dormers,
  // not to the full 9.7 m street elevation. Preserve the retail survey on 1.
  2391:{axis:[3,2],h:7.8,floor:4.91,customWalls:[0,2],source:'airborne',material:'roofTerra',wings:[
    [[.018,.847,3.856],[.002,-.832,13.015],[.839,-.009,4.663],[-28,0,408.5]],
    [[-.011,.573,6.695],[46,0,-665.7],[0,0,12.58],[-.695,-.070,30.96]],
    [[.717,.05,-6.11],[-.695,-.070,30.96],[0,0,12.71]],
  ]},
  // 1,889 airborne samples in the NW strip. The opposite slope and the
  // far hip are visible in SRF1 and meet the 14.2 m ridge.
  2394:{axis:[5,4],h:10.45,material:'roofSlate',wings:[
    [[.0045,.63,10.432],[.062,-.622,17.04],[.805,.052,9.81],[-.654,-.035,31.60],[0,0,14.22]]]},
  // Two intersecting roofs and the small triangular return above the
  // entrance at U=14 m. Plane fits from 6,923 airborne samples.
  2395:{axis:[3,2],h:7.8,source:'airborne',material:'roofTerra',wings:[
    [[-.026,.625,8.512],[.03,-.608,16.09],[-.609,-.071,29.957]],
    [[.617,.037,-3.292],[-.609,-.071,29.957],[.03,-.608,16.09],[0,0,13.43]],
    [[.68,0,.53],[-.68,0,19.57],[0,-.5,10.29]],
  ]},
};

function roofShape(b,s){
  const {p}=b,[j,k]=s.axis;
  const [x,z]=p[j],[a,c]=p[k],length=Math.hypot(a-x,c-z);
  const dx=(a-x)/length,dz=(c-z)/length;
  const u=Math.min(...p.map(([X,Z])=>(X-x)*dx+(Z-z)*dz));
  const v=Math.min(...p.map(([X,Z])=>(Z-z)*dx-(X-x)*dz));
  const [xx,zz]=p[(j+1)%p.length],L=Math.hypot(xx-x,zz-z);
  const co=((xx-x)*dx+(zz-z)*dz)/L,si=((zz-z)*dx-(xx-x)*dz)/L;
  const wings=s.wings.map(roof=>roof.map(([m,n,h])=>
    [m*co+n*si,m*si-n*co,h-m*u-n*v]));
  return squareMesh(b,{edge:j,wings,eave:s.h,floor:s.floor,customWalls:s.customWalls});
}
export function prepareBartok46(models){
  for(const b of models){
    const s=surfaces[b.i];
    if(!s||b.ho?.length||!b.rf)continue;
    b.bartok46=roofShape(b,s);
    b.h=s.h;
    b.r=s.material;
    b.rf={m:'hip'};
    b.surveyRidge=Number(b.bartok46.top.toFixed(2));
    b.rise=Number((b.surveyRidge-b.h).toFixed(2));
    if(b.i===2103)continue;
    b.estimate={h:b.h,source:s.source||'scan'};
    b.calibrated=false;
    if(b.i===2394)b.c='commercial';
  }
}

const run=(xs,w,type='window')=>xs.map(x=>({x,w,type}));
const row=(bottom,top,openings)=>({bottom,top,openings});
const door=(x,w,t)=>({x,w,b:0,t,type:'door'});
// Only apply the two observed courses, retaining the blank short return.
// The orange shop band runs below the common upper wall. Keep its
// glazing on that edge. Door widths and glazing depth are estimated.
function shops(i,L){
  switch(i){
    case 2:return [row(.82,2.88,[...run([3.78,6.4,9.1,13.71,18.19,21.23],1.66,'shop'),door(25.02,1.56,2.85)])];
    case 3:return [
      row(.18,3.92,[door(5.43,2.42,3.12),...run([8.24,10.13],1.71,'shop')]),
      row(6.39,8.02,[...run([2.07,8.66,10.65],1.45),...run([5.19],2.08)])];
    case 4:return [
      row(.91,2.82,[...run([5.22,10.82,16.46,21.99,27.23],2.49)]),
      row(6.36,8.19,run([5.98,7.98,10.97,12.94,16.91,18.86,22.42,24.39,27.76,29.89].map(u=>L+.53-u).sort((a,b)=>a-b),1.53))];
    default:return [];
  }
}
export function renderBartok46Face(b,i,builder,base,dem){
  if(b.i!==2391 && b.i!==2394)return false;
  if(b.i===2391 && i!==3)return i!==1;
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length],len=Math.hypot(a-x,c-z);
  const dx=(a-x)/len,dz=(c-z)/len;
  const terrain=s=>dem.surfaceAt(x+s*dx,z+s*dz)-base;
  const rear=b.i===2391;
  const plan=rear?{...historicElevation(b,i),eave:4.91}:{
    style:'modern',color:'#c6c8c9',ground:i===2?'#d98252':'#a7a5a1',trim:'#ded7c9',
    eave:10.45,floors:shops(i,len)};
  const eave=rear?b.h-2.89*Math.min(1,Math.max(0,b.h-1)/2.89):b.h;
  buildElevation(builder,plan,b.i,[x,z],[dx,dz],[-dz,0,dx],len,base,eave,terrain);
  return true;
}

export function renderBartok46Roof(b,builder,yTop,key,color){
  drawSquareRoof(builder,{...b,squareRoof:b.bartok46,square:{
    color:b.i===2394?'#c6c8c9':'#e6d8c6'
  }},yTop,key,color);
  if(b.i===2391)dormers(b,builder,yTop,key,color);
}

// Two small dormers with red-brown frames in photograph 2391_3. Local
// crests at 6.85–7.04 m in the airborne section behind the front wall.
// The cheeks are continued into the hipped roof. No duplicated glass on
// the two adjoining party walls.
function dormers(b,builder,yTop,key,color){
  const [x,z]=b.p[3],[a,c]=b.p[0],L=Math.hypot(a-x,c-z);
  const tx=(a-x)/L,tz=(c-z)/L,normal=[-tz,0,tx],roof=[0,1,0];
  const brick=[.28,.071,.049],trim=[.89,.84,.71],glass=[.075,.114,.15];
  const scale=Math.min(1,Math.max(0,b.h-1)/2.89);
  const at=(s,d,y)=>[x+tx*s+tz*d,yTop+(y-7.8)*scale,z+tz*s-tx*d];
  function quad(k,n,rgb,...points){
    builder.addQuad(k,...points,[0,0],[.58,0],[.58,.83],[0,.83],n,rgb,true);
  }
  for(const s of [3.47,7.69]){
    const panel=(m,w,lo,hi,d,rgb)=>quad(m,normal,rgb,
      at(s-w,d,lo),at(s+w,d,lo),at(s+w,d,hi),at(s-w,d,hi));
    panel('plasterClean',.67,4.92,6.34,.51,brick);
    panel('plasterClean',.54,5.25,6.23,.465,trim);
    panel('sashPane',.45,5.34,6.14,.431,glass);
    panel('plasterClean',.029,5.34,6.14,.418,trim);
    panel('plasterClean',.45,5.88,5.93,.412,trim);
    builder.addTri('plasterClean',at(s-.67,.51,6.34),at(s+.67,.51,6.34),at(s,.51,6.94),
      [0,0],[.55,0],[.275,.24],normal,brick);
    for(const dir of [-1,1]){
      const e=s+dir*.67,t=s+dir*.81;
      quad('plasterClean',[dir*tx,0,dir*tz],brick,
        at(e,.51,4.92),at(e,3.8,4.92),at(e,3.8,6.34),at(e,.51,6.34));
      quad(key,roof,color,at(t,.36,6.25),at(t,3.82,6.25),at(s,3.82,7.03),at(s,.36,7.03));
    }
  }
}

import {Color} from 'three';
import earcut from 'earcut';
import {localFacade47,inset} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Železničná 675/1. Cadastral ring, registered SRF1 roof sections and
// GKÚ orthophoto. The old 14.47 m flat cap crossed the lower wing and
// cut through the corner turret. All offsets are from yg + .14 in metres.
const ring=[[108.1,-230.8],[108.1,-233],[100.1,-232.8],[102.1,-234.9],
  [102.6,-234.5],[107.9,-240.3],[105.9,-242.1],[105.4,-241.5],[104.3,-242.5],[103.7,-241.8],
  [98.8,-246.1],[86.5,-232.8],[86.3,-233.1],[82.7,-229.1],[82.8,-229],
  [81.6,-227.6],[83,-224.6],[89.9,-224.8],[89.9,-225],[104,-225.4]];
const paint=s=>new Color('#'+s).toArray();
const pale=paint('e1ded8'),merlot=paint('74343b'),gray=paint('aaa5a2'),black=paint('49454b');
const eave=6.72;
function matches(b){
  return b.i===4922 && b.c==='commercial' && !b.zbgis && !b.square && !b.west && !b.airborneRoof &&
    !b.ho?.length && b.p.length===ring.length && b.p.every(([x,z],i)=>x===ring[i][0] && z===ring[i][1]);
}
export function prepareCentreFaces57(models){
  for(const b of models){
    if(!matches(b) || b.h!==14.05 || b.rf?.m!=='flat'|| b.sectionEave || b.ringHeights)continue;
    b.h=eave;
    b.estimate={source:'scan',h:b.h};
    b.calibrated=false;
    b.rf={m:'hip',e:b.p};
    b.surveyRidge=18.30;
    b.rise=b.surveyRidge-b.h;
    b.r='roofSlate';
    b.corner57=true;
  }
}
function active(b){return b.corner57 && b.h===eave && b.surveyRidge===18.3 && matches(b);}

// The original 20 points, six surveyed breaks in the perimeter and seven
// internal ridge intersections. The two sides of each vertical step are
// kept at independent elevations so neither roof stretches over the other.
const points=ring.slice();
for(const [i,t] of [[10,.279],[12,.62],[16,.123],[16,.886],[19,.54],[19,.72]]){
  points.push(ring[i].map((v,j)=>v+(ring[(i+1)%ring.length][j]-v)*t));
}
points.push([points[23][0],-228.316],[points[23][0],-229.51],[points[22][0],-229.51],
  [86.14,-227.11],[95.96,-237.32],[100.47,-241.6],[104.2,-238.8]);
const surfaces=[
  // Low wing along 4922_9. Top at 7.0 m, ridge at 8.14.
  [[20,7.04],[10,6.98],[31,8.14]],
  [[31,8.14],[10,6.98],[9,7.18],[8,6.99],[7,6.98],[6,6.94],[5,6.91],[32,8.14]],
  [[32,8.14],[5,6.91],[4,7.46],[3,7.76]],
  [[20,7.04],[31,8.14],[32,8.14],[3,7.76]],
  // Diagonal street front. SRF1 slope +.79 per metre behind edge 10.
  [[20,8.43],[30,11.44],[27,11.74],[28,10.64],[21,10.42],[12,10.42],[11,8.86]],
  [[20,8.43],[3,8.31],[30,11.44]],
  [[30,11.44],[3,8.31],[2,8.8],[27,11.74]],
  // Steps between the rear slope and street ridge along 4922_18.
  [[27,11.74],[2,8.8],[1,8.91],[0,10.34],[25,11.31]],
  [[27,13.61],[25,13.61],[24,13.61],[26,13.61]],
  [[26,13.61],[24,13.61],[19,11.7],[18,11.7],[17,11.7],[23,11.7]],
  [[21,10.42],[28,10.64],[22,11.51],[16,11.51],[15,11.51],[14,10.91],[13,10.91]],
  // Four pitched sides of the turret. Peak returns at 18.2–18.4 m.
  [[28,14.61],[27,14.61],[29,18.3]],
  [[27,14.61],[26,14.61],[23,14.61],[29,18.3]],
  [[23,14.61],[22,14.61],[29,18.3]],
  [[22,14.61],[28,14.61],[29,18.3]],
];
const triangles=[],sides=new Map();
for(const surface of surfaces){
  const indices=earcut(surface.flatMap(([k])=>points[k]));
  for(let i=0;i<indices.length;i+=3)triangles.push(indices.slice(i,i+3).map(k=>surface[k]));
  for(let i=0;i<surface.length;i++){
    const [a,y]=surface[(i+1)%surface.length],[c,z]=surface[i];
    const key=Math.min(a,c)*points.length+Math.max(a,c);
    const old=sides.get(key);
    if(!old)sides.set(key,[a,c,y,z,eave,eave]);
    else if(old[2]===z && old[3]===y)sides.delete(key);
    else sides.set(key,y>old[3]?[a,c,y,z,old[3],old[2]]:[old[0],old[1],old[2],old[3],z,y]);
  }
}
export function renderCentreRoof57(b,builder,base,pitch){
  if(!active(b))return false;
  const point=([k,h])=>[points[k][0],base+h,points[k][1]];
  for(const tri of triangles)pitch(...tri.map(point));
  for(const [a,c,y,z,d,e] of sides.values()){
    const [x0,z0]=points[a],[x1,z1]=points[c],L=Math.hypot(x1-x0,z1-z0);
    const n=[(z0-z1)/L,0,(x1-x0)/L];
    builder.addQuad('plasterClean',point([a,d]),point([c,e]),point([c,z]),point([a,y]),
      [0,d/4],[L/4,e/4],[L/4,z/4],[0,y/4],n,pale);
  }
  return true;
}

const lights=(xs,w,s,t)=>xs.map(u=>[u-w/2,u+w/2,s,t]);
const openings={
  // 4922_9: the adjacent green silhouette is vegetation.
  9:[],
  10:[...lights([2.24,3.54,7.43,8.66,11.61,14.54,15.92],.88,1.51,3.76),
    ...lights([2.24,3.54],.86,4.63,5.91),...lights([7.43,8.66,11.61,14.54,15.92],.89,4.62,6.34)],
  12:[[2.09,3.08,1.54,3.75],[2.09,3.08,4.64,6.33]],
  15:[[.42,1.97,null,2.77]],
  16:[[1.96,3.48,null,3.06],[3.77,4.93,4.12,6.45]],
  18:[[.15,1.01,1.01,3.66],[2.96,3.88,1.02,3.64],[4.18,6.13,1.03,3.66],
    [6.43,7.45,null,3.68],[8.24,9.28,.97,3.65],[10.78,12.42,null,3.75]],
};
// Raised white bands stop at the recessed openings. Splitting at the
// jambs keeps every glass pane exposed, including the sunken doorways.
function band(f,bays,h,w){
  let x=0;
  for(const q of bays){
    if(q.b>=h+w || q.t<=h)continue;
    if(q.l>x)f.box(x,q.l,h,h+w,-.005,.047,pale);
    x=q.r;
  }
  if(x<f.L)f.box(x,f.L,h,h+w,-.005,.047,pale);
}
export function renderCentreFace57(b,i,builder,base,dem){
  if(b.i===2352 || b.i===2357)return shopFront(b,i,builder,base,dem);
  if(!active(b))return false;
  const f=localFacade47(b,i,builder,base),{box,face,L}=f;
  const bays=(openings[i]??[]).map(([l,r,y,t])=>({l,r,b:y??(dem.surfaceAt(...f.at((l+r)/2,0))-base-.04),t,
    kind:y==null?'door':'window'}));
  const trim=i===10 || i===12 || i===16 || i===18;
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,L,base,-3,eave,bays,trim?merlot:pale);
  for(const q of bays){
    inset(f,q,b.i);
    const {l,r,b:s,t}=q;
    if(q.kind==='door'){
      face(l+.1,r-.1,s+.21,t-.1,-.108,undefined,'winGlassModern');
      box(r-.19,r-.155,s+.86,s+1.24,-.11,-.041,black);
    }else{
      box(l-.08,r+.08,s-.08,s,-.07,.14,pale);
      if(t-s>1.8)box(l+.02,r-.02,t-.56,t-.49,-.13,.005,black);
    }
    for(const u of [l-.067,r+.067])box(u-.055,u+.055,s,t+.06,0,.056,pale);
    box(l-.16,r+.16,t,t+.097,0,.09,pale);
  }
  if(trim){
    for(const h of [.72,1.52,2.47,3.43,4.24,5.26,6.43])band(f,bays,h,.112);
    box(0,L,3.93,4.16,0,.168,pale);
  }
  if(i===9)box(5.28,5.37,.13,6.69,.01,.14,gray);
  if(i===10){
    box(5.16,5.29,.17,8.31,0,.14,gray);
    box(5.33,L,7.86,8.04,0,.19,pale);
  }
  if(i===16 || i===18)box(0,L,8.49,8.71,0,.21,pale);
  return true;
}

// Both stores have flat roofs in the orthophoto. The car park at 2352
// lies 2.44 m up in the local SRF1 section (see cityProfiles42).
// Repeat only the continuous red strip seen at 5.2–6.0 m on both sides.
// At 2357 the near pavement starts at 2.1 m and the high ribbon is
// interrupted at both corners. Frame 2357_9 confirms the 2.5–5.0 m bay.
const shops={
  '2352_1':[-144.4,461.8,-125.5,474.9],
  '2352_9':[-110.1,460,-126.1,448.9],
  '2357_1':[-405.8,449.9,-397.6,454.7],
  '2357_5':[-394.7,456.4,-387.5,460.6],
  '2357_8':[-386.4,464.6,-388.2,467.8],
  '2357_9':[-388.2,467.8,-376.9,474.3],
};
function shopFront(b,i,builder,base,dem){
  const coords=shops[b.i+'_'+i],coop=b.i===2352;
  if(!coords || b.h!==(coop?6.52:5.38) || b.rf?.m!=='flat'|| b.c!=='commercial' ||
     b.f?.[i]&1 || b.zbgis || b.square || b.west || b.airborneRoof || !b.p[i] ||
     ![...b.p[i],...b.p[(i+1)%b.p.length]].every((v,k)=>v===coords[k]))return false;
  const f=localFacade47(b,i,builder,base),{box,face,L}=f;
  const bays=[];
  if(!coop && i===9)bays.push({l:2.52,r:5.04,b:dem.surfaceAt(...f.at(3.78,0))-base-.04,t:2.24,kind:'door'});
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,L,base,-3,b.h,bays,coop?paint('d9d7d4'):paint('d6c6b8'));
  if(coop){
    box(0,L,2.77,3.54,0,.048,paint('be2939'));
    box(0,L,3.54,3.61,0,.094,gray);
    box(0,L,-2,.18,0,.04,gray);
    // The dark 2 m patch is flush with the surrounding material. It need
    // not be a doorway. Do not add a shop window or a handle there.
    if(i===1)face(5.96,8.05,.21,2.74,.01,paint('988e8e'));
  }else if(i!==8){
    const l=i===9 ? .81 : i===1 ? .59 : .04,r=i===9 ? L-.84 : L-.05;
    box(l,r,2.24,3.19,0,.043,paint('564643'));
    box(l,r,3.19,3.28,0,.117,gray);
    for(const q of bays){
      inset(f,q,b.i);
      for(const [a,c] of [[q.l+.09,3.73],[3.83,q.r-.09]])
        face(a,c,q.b+.15,q.t-.08,-.095,undefined,'winGlassModern');
    }
  }
  return true;
}

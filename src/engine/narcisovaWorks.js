import {Color,ShapeUtils,Vector2} from 'three';
import {band} from './sobotkaUtilities.js';

// 2024 Ortofotomozaika SR (ÚGKK SR, GKÚ Bratislava, NLC): light membrane,
// a 60.6 m barrel with three side roof sections, and a 50.4 m gabled shed.
// The older northern shadow confirms the barrel. Rise and apron details
// are approximate. There are no reliable ground views of the entrances.
const plans={
  5264:{mode:'flat',rise:.42,
    ring:[[372.6,-917.4],[409.6,-895.4],[408.1,-892.8],[411.9,-890.5],
      [413.5,-893],[424.7,-886.4],[449.7,-928.6],[397.6,-959.5]]},
  5265:{mode:'barrel',rise:3.4,
    ring:[[446.7,-1012.2],[439.8,-1016.5],[432.2,-1003.6],[434.4,-1002.1],
      [431.6,-997.3],[436.3,-994.6],[432.6,-988.5],[425.8,-992.4],[421.3,-984.6],
      [428.1,-980.6],[416.1,-960.2],[431.1,-951.5],[462,-1003.7],[447,-1012.7]]},
  5387:{mode:'gable',rise:1.15,
    ring:[[359.3,-911.8],[385,-955.2],[375.3,-961],[349.6,-917.5]]},
};
const matches=b=>b.narcisovaGrade&&plans[b.i]&&!b.ho?.length&&!b.west&&!b.zbgis&&
  b.p.length===plans[b.i].ring.length&&plans[b.i].ring.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z);

export function prepareNarcisovaWorks(b){
  if(!matches(b))return false;
  const {mode,rise}=plans[b.i];
  b.c='industrial';
  b.w=b.r='plasterClean';
  b.rf=mode==='flat'?{m:mode}:{m:mode,e:b.p};
  b.rise=rise;
  b.calibrated=false;
  delete b.orthoRoofRgb;
  delete b.surveyRidge;
  delete b.series;
  if(b.i===5264){
    // Registered SRF1 returns at the southern edge reach Y 25.95.
    b.h=+(25.95-b.yg-.14-rise).toFixed(2);
    b.estimate={source:'scan',h:b.h};
  }else if(b.i===5265){
    // ZBGIS 3151145C-FE62-4871-99E5-EAD6D2DB565C, 8 m from the low corner.
    b.h=+(8-(b.yg-b.y0)-rise).toFixed(2);
    b.calibrated=true;
    delete b.estimate;
  }else{
    // Neither a BU height nor an SRF1 wall. Keep the 3.8 m eave estimate.
    b.h=3.8;
    b.estimate={source:'model',h:b.h};
  }
  b.narcisovaWorks=b.h;
  return true;
}

const key='plasterClean',up=[0,1,0];
const tint=hex=>new Color(hex).toArray();
const wall=tint(0xc3c5c6);
const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
const xyz=([x,z],y)=>[x,y,z];
const uv=([x,y,z])=>[x/3,z/3];

function flat(builder,p,y,hex){
  const rgb=tint(hex);
  for(const tri of ShapeUtils.triangulateShape(p.map(([x,z])=>new Vector2(x,z)),[])){
    const v=tri.map(i=>xyz(p[i],y));
    builder.addTri(key,...v,...v.map(uv),up,rgb);
  }
}

// Span a roof strip between the two short end profiles. Actual edge
// coordinates keep the roof flush with both ends of a skewed footprint.
function crossSections(builder,ends,y,profile,finish,left=true,right=true){
  const [[a,b],[c,d]]=ends;
  const dx=c[0]-a[0],dz=c[1]-a[1],L=Math.hypot(dx,dz);
  const end=(p,q)=>profile.map(([v,h])=>xyz(mix(p,q,v),y+h));
  const l=end(a,b),r=end(c,d);
  for(let j=0;j<profile.length-1;j++){
    const strip=[l[j],r[j],r[j+1],l[j+1]];
    builder.addQuad(key,...strip,...strip.map(uv),up,tint(finish(j)),true);
    for(const [section,s] of [[l,-1],[r,1]]){
      if((s===-1&&!left)||(s===1&&!right))continue;
      const p=section[j],q=section[j+1];
      const A=xyz([p[0],p[2]],y),B=xyz([q[0],q[2]],y);
      const n=[s*dx/L,0,s*dz/L];
      const u=Math.hypot(p[0]-q[0],p[2]-q[2])/3;
      if(profile[j][1]>0)builder.addTri(key,A,p,q,[0,0],[0,(p[1]-y)/3],[u,(q[1]-y)/3],n,wall,true);
      if(profile[j+1][1]>0)builder.addTri(key,A,q,B,[0,0],[u,(q[1]-y)/3],[u,0],n,wall,true);
    }
  }
}

function barrel(builder,p,y,rise){
  // Eastern 13 m of the 17.4 m body are arched. Model the western
  // strip and both annexes as separate surfaces. The intermediate
  // roof material starts and stops in line with vertices 9 and 5.
  const a=mix(p[11],p[10],.745),b=mix(p[12],p[13],.745);
  const u=mix(a,b,23.51/60.66),v=mix(a,b,39.74/60.66);
  flat(builder,[a,u,p[9],p[10]],y,0xdeedf1);
  flat(builder,[u,v,p[5],p[6],p[9]],y,0xc8d6ce);
  flat(builder,[v,b,p[13],p[0],p[5]],y,0xe2edef);
  flat(builder,p.slice(0,6),y,0xa8b1af);
  flat(builder,p.slice(6,10),y,0xc4d4d3);
  const width=13,rad=width*width/(8*rise)+rise/2;
  const profile=Array.from({length:25},(_,j)=>{
    const t=j/24;
    return [t,j===0||j===24?0:Math.sqrt(rad*rad-(width*(t-.5))**2)-rad+rise];
  });
  crossSections(builder,[[p[11],a],[p[12],b]],y,profile,()=>0x96998b);
}

function gable(builder,p,y,rise){
  // White 40 x 2 m longitudinal panel measured along the blue ridge.
  const profile=[[0,0],[.41,.82*rise],[.5,rise],[.59,.82*rise],[1,0]];
  const ends=t=>[mix(p[0],p[1],t),mix(p[3],p[2],t)];
  const stations=[0,5/50.44,45/50.44,1];
  for(let i=1;i<stations.length;i++){
    const endPair=[ends(stations[i-1]),ends(stations[i])];
    crossSections(builder,endPair,y,profile,j=>i===2&&(j===1||j===2)?0xd0e6f4:0x567486,i===1,i===3);
  }
}

export function renderNarcisovaWorks(b,builder,base){
  if(!matches(b)||b.h!==b.narcisovaWorks||b.c!=='industrial')return false;
  const y=base+b.h,p=b.p;
  band(builder,p,b.y0-.85,y,key,wall);
  if(b.i===5264){
    const top=y+b.rise;
    band(builder,p,y,top,key,tint(0xcad3cf));
    flat(builder,[p[0],p[1],...p.slice(4)],top,0xe0e9e5);
    flat(builder,p.slice(1,5),top,0x697980);
  }else if(b.i===5265)barrel(builder,p,y,b.rise);
  else gable(builder,p,y,b.rise);
  return true;
}

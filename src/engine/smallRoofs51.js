import sections from '../data/small-roofs51.json' with {type:'json'};
import {roofBox} from './rimava.js';

// Registered SRF1 slopes clipped to each source plan. The less visible
// pitches toward the courtyards are estimates constrained by HRES ridges.
// Heights here are metres above the same street datum as the window survey.
const fronts={
  1484:{
    5:[4.76,[[2.09,1.96,3.33,3.41],[6.43,1.96,7.67,3.41]],null,'photo+SRF1'],
    0:[4.76,[],null,'SRF1']
  },
  3102:{
    1:[6.58,[[1.46,.63,3.94,4.87],[5.98,.63,8.52,4.87],[10.61,2.41,13.09,4.87]],null,'SRF1'],
    3:[6.58,[[1.96,.79,3.76,4.69],[5.59,.79,7.38,4.69],[9.24,.79,11,4.69],
      [12.95,.79,14.67,4.69],[16.65,.79,18.43,4.69]],null,'photo+SRF1']
  },
  4831:{0:[6.56,[[7.77,1.83,9.57,3.08],[11.86,1.83,13.66,3.08],
    [7.77,4.89,9.57,6.14],[11.86,4.89,13.66,6.14]],null,'photo+SRF1']}
};
export function prepareSmallRoofs51(models){
  for(const b of models){
    const s=sections[b.i];
    if(!s || b.c!=='house'||b.zbgis||b.square||((b.sectionEave||b.roof46)&&b.roof46!==s)||
       b.roofMesh44||b.roofMesh45||b.airborneRoof||b.ringHeights||b.ho?.length||
       !b.p.every(([x,z])=>s.v.some(([u,v])=>Math.hypot(u-x,v-z)<.00001)))continue;
    if(b.h!==s.h){
      b.h=s.h;
      b.estimate={source:'scan',h:s.h};
      b.calibrated=false;
    }
    if(fronts[b.i])b.sectionWindows={...b.sectionWindows,...fronts[b.i]};
    if(b.i===1484)b.sectionPaint={...b.sectionPaint,0:'#5eb29a',5:'#62bc91'};
    b.sectionEave=b.h;
    b.rf={m:'hip',e:b.p};
    b.surveyRidge=s.crest;
    b.rise=s.crest-b.h;
    if(s.material)b.r=s.material;
    b.roof46=s;
  }
}

// Letná 1350/8, right gable and street elevation. At offsets 0, .5,
// 1.25 m outside the street wall the returns on the roof are 5.75,
// 5.30 and 4.76 m over the street. Both dormer faces sit ~0.5 m
// outside the plane. The dark panes are directly above the lower pair.
// The generic roof pass closes the gables after the dormers are added.
export function renderSmallRoofs51(b,yTop,builder,key,rgb){
  if(b.i!==1484 || !b.sectionEave || b.roof46?.crest!==sections[1484].crest)return false;
  const base=yTop-b.sectionEave;
  const frame=(i)=>{
    const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length],len=Math.hypot(a-x,c-z);
    return {x,z,dx:(a-x)/len,dz:(c-z)/len,len};
  };
  const wall=frame(5),end=frame(0);
  const wood=[.38,.22,.11],skirt=[.62,.57,.45];
  const box=(f,u,v,lo,hi,w,d,k,t)=>roofBox(builder,f,u,v,base+lo,base+hi,w,d,k,t);
  const pt=(s,h,d)=>[wall.x+wall.dx*s-wall.dz*d,base+h,wall.z+wall.dz*s+wall.dx*d];
  const slope=(l,r,v0,v1,y0,y1,t0=y0,t1=y1)=>{
    const depth=v0-v1,pitch=((y1-y0)+(t1-t0))/(2*depth),n=Math.hypot(1,pitch);
    const uv=(a,v)=>[a/3.2,v*n/3.2];
    builder.addQuad(key,pt(l,y0,v0),pt(r,t0,v0),pt(r,t1,v1),pt(l,y1,v1),
      uv(l,v0),uv(r,v0),uv(r,v1),uv(l,v1),[-wall.dz*pitch/n,1/n,wall.dx*pitch/n],rgb);
  };
  slope(0,wall.len,1.19,0,4.76,5.7815,4.76,5.7065);
  box(wall,wall.len/2,1.16,4.63,4.77,wall.len,.13,'anthraciteMetal');
  builder.addQuad('roofSoffit',pt(0,4.66,1.16),pt(wall.len,4.66,1.16),
    pt(wall.len,4.66,0),pt(0,4.66,0),[0,0],[3,0],[3,1],[0,1],[0,-1,0]);
  for(const [u,sign,h] of [[0,-1,5.7815],[wall.len,1,5.7065]]){
    builder.addTri('plasterClean',pt(u,4.76,0),pt(u,4.76,1.19),pt(u,h,0),
      [0,0],[.4,0],[0,.3],[sign*wall.dx,0,sign*wall.dz],skirt);
  }
  for(const x of [2.72,7.07]){
    box(wall,x,.32,5.17,6.78,2.01,.57,'plasterClean',skirt);
    for(const sign of [-1,1]){
      const u=x+sign*.99;
      builder.addQuad('plasterClean',pt(u,5.18,.58),pt(u,6.76,.58),
        pt(u,7.54,-2.16),pt(u,7.36,-2.16),[0,0],[0,.6],[1,.9],[1,.8],
        [sign*wall.dx,0,sign*wall.dz],skirt);
    }
    slope(x-1.11,x+1.11,.82,-2.45,6.76,7.63);
    box(wall,x,.76,6.65,6.78,2.22,.13,'anthraciteMetal');
    box(wall,x,.63,5.29,6.63,1.42,.09,'trimWhite');
    box(wall,x,.694,5.37,6.55,1.28,.055,'winGlassModern');
    box(wall,x,.738,5.34,6.57,.055,.05,'trimWhite');
    box(wall,x,.68,5.25,5.33,1.50,.24,'trimWhite');
  }
  // Existing measured 1484_0 opening, now above the street eave.
  box(end,4.765,.037,5.61,6.23,.61,.082,'trimWhite',wood);
  box(end,4.765,.09,5.66,6.18,.51,.041,'winGlassModern');
  return false;
}

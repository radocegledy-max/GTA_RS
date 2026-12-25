// Hand-modelled volumes that the surveys contradict, corrected building by
// building (v56). Every entry of hand-models56.json belongs to one building
// and carries the numbers read on that building:
//   state airborne scan (DMP 1.0 / DMR 5.0, ÚGKK SR, CC BY 4.0, 2019–2020),
//   2024 orthophoto (Ortofotomozaika SR, GKÚ Bratislava, NLC) and the
//   terrestrial scan in public/scan-tiles (2026).
//   h          eave or flat roof above the street datum (yg + .14)
//   roof       parts of the roof as in roof-fixes53.json (walls end at its
//              lowest point), m roofing and c colour from the photo
//   drop       flags of an invented hand renderer that no longer apply
//   layoutH    height the generated openings were laid out for; they stay
//              where they were and nothing is invented above blankAbove
//   shiftBays  generated openings hang from the measured cornice
//   facadeDrop measured openings were drawn above a street base that the
//              scan has since corrected; metres to lower them
//   panels     photovoltaic fields traced on the orthophoto, in the frame
//              of the roof (u along the ridge, d down the slope)
// Fixes that need the renderer of the building itself live in its module:
// civicRoofs58.js and schoolFronts.js (1724), industrialRoofs.js and
// measuredStacks63.js (2562), treatmentWorks.js (522), smallRoofs54.js (2564).
// Tools: scripts/models56/.
import data from '../data/hand-models56.json' with {type:'json'};
import {applyRoofFix53} from './roofFixes53.js';
import {prepareCivicRoofs58} from './civicRoofs58.js';

export const handModels56=data.models;

export function useHandModels56(models){
  let count=0;
  for(const b of models){
    const f=data.models[b.i];
    if(!f||b.aerial||b.surveyWings||b.partOf!=null||!b.p||b.p.length<3)continue;
    count++;
    b.hand56=f;
    for(const key of f.drop??[])delete b[key];
    if(f.c)b.c=f.c;
    if(f.x)b.x=f.x;
    if(f.h!=null){
      b.h=f.h;
      b.estimate={source:'aerial',h:f.h};
      b.calibrated=false;
    }
    if(f.roof)applyRoofFix53(b,f.roof);
    // The school roof is a mesh hung from the eave; rebuild it there.
    if(b.civicRoof58)prepareCivicRoofs58([b]);
  }
  return count;
}

// Model whose height the generated openings are laid out for.
export const layoutModel56=b=>{
  const f=b.hand56,h=f?.layoutH??(f?.shiftBays?f.was:null);
  return h==null?b:{...b,h};
};

// Generated openings of a corrected volume: keep those of the old volume,
// invent none in the part of the wall the survey added.
export function handBays56(b,bays){
  const f=b.hand56;
  if(!f||!bays?.length)return bays;
  if(f.blankAbove!=null)return bays.filter(q=>q.kind==='entrance'?f.blankAbove>0:q.t<=f.blankAbove+.05);
  if(f.shiftBays){
    const d=f.h-f.was;
    return bays.filter(q=>q.kind!=='entrance').map(q=>({...q,b:q.b+d,t:q.t+d}));
  }
  return bays;
}

// Photovoltaic fields lying on one plane of a gable roof.
export function renderHand56(b,yTop,builder){
  const s=b.hand56?.panels;
  if(!s)return;
  const [ox,oz]=s.o,[ax,az]=s.a,nx=-az*s.side,nz=ax*s.side,base=yTop-b.h;
  const point=(u,d,lift)=>[ox+ax*u+nx*d,base+s.y-s.s*d+lift,oz+az*u+nz*d];
  const len=Math.hypot(1,s.s),normal=[nx*s.s/len,1/len,nz*s.s/len];
  const quad=(l,r,d,e,lift,rgb)=>builder.addQuad('plasterClean',
    point(l,e,lift),point(r,e,lift),point(r,d,lift),point(l,d,lift),
    [0,0],[(r-l)/96,0],[(r-l)/96,(e-d)/96],[0,(e-d)/96],normal,rgb,true);
  const [d0,d1]=s.d,rows=s.rows;
  s.u.forEach(([l,r],k)=>{
    quad(l,r,d0,d1,.05,[.55,.60,.62]);
    const cols=s.cols[k],w=(r-l)/cols,h=(d1-d0)/rows;
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)
      quad(l+i*w+.07,l+(i+1)*w-.07,d0+j*h+.07,d0+(j+1)*h-.07,.075,[.030,.052,.105]);
  });
}

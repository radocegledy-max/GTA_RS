import {squareMesh,drawSquareRoof} from './squareRoofMesh.js';

// U runs along the surveyed edge. Both axes start at the minima
// of the rotated footprint. Heights relative to the model base (m).
const across=(v,lo,hi,rise)=>[[0,rise/(v-lo),-lo*rise/(v-lo)],[0,-rise/(hi-v),hi*rise/(hi-v)]];
const along=(u,lo,hi,rise)=>across(u,lo,hi,rise).map(([,s,y])=>[s,0,y]);
const felt='roofBitumen';
// [vertices, reference edge, eave, top material, gable finish, planes]
const sections={
  // The short end at 2_2 exposes the entire gable, including the ridge.
  2:[4,1,4.76,'roofSlate','cbb59e',[across(5.43,0,10.99,5.51)]],
  // Okružná: main hip with a shallow cross slope over the gate
  // projection. Preserve the existing crest behind the visible eaves.
  6:[20,15,8.96,'roofTerra','bcc8ad',[
    [...across(12.92,3.7,23.14,2.41),[.26,0,-.3],[-.26,0,9.85]],
    [[0,.22,0],[.92,0,-6.61],[-.92,0,18.1],[0,-.39,3.8]]
  ]],
  // GKÚ ortho: long tiled hip, two perpendicular wings bordering
  // the courtyard. The eave is in SRF1, crest retained from BU.
  2907:[16,10,5.36,'roofTerra','e7dec1',[
    [...along(4.09,0,8.15,3.48),[0,1.08,0],[0,-1.08,25.38]],
    ...[3.26,20.36].map(v=>[...across(v,v-3.23,v+3.23,3.15),
      [1,0,-1],[ -1,0,11.38]])
  ]],
  // Level parapets in the scan, continuous flat membranes in the ortho.
  3869:[8,7,9.65,felt,'dad9cb',[]],
  3876:[9,1,9.42,felt,'dfddd5',[]],
  5056:[6,5,12.7,felt,'c3b9ab',[]],
  5579:[5,1,9.18,felt,'efd2c1',[]]
};
export const civicRoofIds=Object.keys(sections).map(Number);
export function prepareCivicRoofs53(models){
  for(const b of models){
    const s=sections[b.i];
    if(!s||b.p.length!==s[0]||b.ho?.length||b.airborneRoof||b.centreRoof48||b.sectionEave)continue;
    const [,edge,eave,material,,planes]=s;
    const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length];
    const len=Math.hypot(a-x,c-z),dx=(a-x)/len,dz=(c-z)/len;
    const u=Math.min(...b.p.map(([X,Z])=>(X-x)*dx+(Z-z)*dz));
    const v=Math.min(...b.p.map(([X,Z])=>(Z-z)*dx-(X-x)*dz));
    const wings=planes.map(wing=>wing.map(([s,t,h])=>[s,-t,eave+h-s*u-t*v]));
    b.estimate={h:eave,source:'scan'};
    b.calibrated=false;
    b.rf={m:b.i===2?'gable':planes.length?'hip':'flat'};
    b.h=eave;
    b.r=material;
    // The stair landing closes the small protrusion between 17 and
    // 0 separately, 4.65 m below the eaves of the main block.
    const body=b.i===6?{p:b.p.slice(0,18)}:b;
    b.civicRoof53=squareMesh(body,{edge,eave,wings});
    b.surveyRidge=Number(b.civicRoof53.top.toFixed(2));
    b.rise=Number((b.surveyRidge-eave).toFixed(2));
  }
}
export function renderCivicRoof53(b,builder,yTop,key,color){
  const profile=b.civicRoof53,square={color:'#'+sections[b.i][4]};
  if(b.i===6){
    const landing={p:[...b.p.slice(17),b.p[0]]};
    const h=4.31,squareRoof=squareMesh(landing,{edge:0,eave:h,wings:[]});
    drawSquareRoof(builder,{...landing,h,squareRoof,square},yTop-b.h+h,'roofBitumen');
  }
  drawSquareRoof(builder,{...b,squareRoof:profile,square},yTop,key,color);
}

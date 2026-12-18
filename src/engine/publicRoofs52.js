import {squareMesh,drawSquareRoof} from './squareRoofMesh.js';

// U runs along the indicated surveyed edge. The two axes start at
// the minima of the rotated footprint, distances and heights in metres.
// Roof direction, folds and surfacing from the registered GKÚ ortho.
// BU peaks are retained where only the street eave can be seen in SRF1.
const across=(v,lo,hi,rise)=>[[0,rise/(v-lo),-lo*rise/(v-lo)],[0,-rise/(hi-v),hi*rise/(hi-v)]];
const along=(u,lo,hi,rise)=>across(u,lo,hi,rise).map(([,s,y])=>[s,0,y]);
// Small isolated stacks and the equipment enclosure have multiple
// SRF1 returns. Clip each to the deck and keep steep faces separate.
const box=(x,z,w,d,h)=>[[0,0,h],[50,0,-50*(x-w/2)],[-50,0,50*(x+w/2)],
  [0,50,-50*(z-d/2)],[0,-50,50*(z+d/2)]];
const steel='roofSlate',felt='roofBitumen';
// [vertices, reference edge, eave, top material, gable finish, planes]
const sections={
  // The grey west lean-to is lower than the long red gable.
  1617:[12,0,6.71,'roofBrownTile','e0d9d4',[
    [...across(6.48,.92,12.03,1.31),[4.95,0,-13.761]]
  ]],
  // The near gable remains open to the ridge. Hip only at the rear.
  3666:[4,1,5.02,steel,'e2dedd',[[...along(5.74,0,11.42,2.84),[0,.575,0]]]],
  // The tall points along the street are in foliage outside the roof.
  // Use only the 4m enclosure visible further back in both surveys.
  4911:[13,0,8.79,felt,'b6b0a7',[box(24.4,7.36,4.24,2.96,2.13)]],
  5139:[12,1,6.82,felt,'b4aca7',[
    box(3.96,6.19,.7,.7,1.62),box(8.04,6.15,.68,.68,1.62),
    box(4.63,8.58,.74,.72,1.62),box(14.41,8.76,.72,.69,1.62)
  ]],
  // Elevation of the north run is ~7.1 relative to base, with returns
  // on the pavement at +3.35. Maintain BU crest on both ranges.
  5551:[8,1,3.76,steel,'a4a39e',[
    [...across(7.06,4.01,10.04,3.1),[1,0,0]],
    [...along(3.05,0,6.08,3.1),[0,-1.02,10.24]]
  ]]
};
export const publicRoofIds=Object.keys(sections).map(Number);
export function preparePublicRoofs52(models){
  for(const b of models){
    const s=sections[b.i];
    if(!s||b.p.length!==s[0]||b.ho?.length||b.airborneRoof||b.centreRoof48||b.sectionEave)continue;
    const [,edge,eave,material,,planes]=s;
    const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length];
    const len=Math.hypot(a-x,c-z),dx=(a-x)/len,dz=(c-z)/len;
    const u=Math.min(...b.p.map(([X,Z])=>(X-x)*dx+(Z-z)*dz));
    const v=Math.min(...b.p.map(([X,Z])=>(Z-z)*dx-(X-x)*dz));
    const wings=planes.map(wing=>wing.map(([s,t,h])=>[s,-t,eave+h-s*u-t*v]));
    if(b.i!==3666){
      b.estimate={h:eave,source:'scan'};
      b.calibrated=false;
      b.rf={m:b.i===5139||b.i===4911?'flat':'hip'};
    }
    b.h=eave;
    b.r=material;
    b.publicRoof52=squareMesh(b,{edge,eave,wings});
    b.surveyRidge=Number(b.publicRoof52.top.toFixed(2));
    b.rise=Number((b.surveyRidge-eave).toFixed(2));
  }
}
export function renderPublicRoof52(b,builder,yTop,key,color){
  const profile=b.publicRoof52,square={color:'#'+sections[b.i][4]};
  if(b.i===1617){
    const deck=profile.cells.filter(([,face])=>!face[0]&&!face[1]);
    const gable=profile.cells.filter(([,face])=>face[0]||face[1]);
    drawSquareRoof(builder,{...b,squareRoof:{...profile,cells:deck},square},yTop,'roofSlate');
    drawSquareRoof(builder,{...b,squareRoof:{...profile,cells:gable},square},yTop,key,color);
    return;
  }
  drawSquareRoof(builder,{...b,squareRoof:profile,square},yTop,key,color);
}

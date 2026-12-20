import {draw4597,roof4597} from './eaves107.js';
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
// Šibeničný vrch, railway side. The two gables end on either side of
// the low link. On #5543 the three broad cross wings and two narrow
// ones follow the GKÚ/NLC orthophoto. The BU peak is preserved.
// The hidden cross slopes use the pitch of the main range.
const hillSlope=4.45/3.6;
const hillFront=[0,-hillSlope,12.8*hillSlope];
const hillWing=(u,w)=>[...along(u,u-w,u+w,w*hillSlope),hillFront];
// [vertices, reference edge, eave, top material, gable finish, planes]
const sections={
  // The grey west lean-to is lower than the long red gable.
  1617:[12,0,6.71,'roofBrownTile','e0d9d4',[
    [...across(6.48,.92,12.03,1.31),[4.95,0,-13.761]]
  ]],
  3666:roof4597,
  // The tall points along the street are in foliage outside the roof.
  // Use only the 4m enclosure visible further back in both surveys.
  4911:[13,0,8.79,felt,'b6b0a7',[box(24.4,7.36,4.24,2.96,2.13)]],
  5139:[12,1,6.82,felt,'b4aca7',[
    box(3.96,6.19,.7,.7,1.62),box(8.04,6.15,.68,.68,1.62),
    box(4.63,8.58,.74,.72,1.62),box(14.41,8.76,.72,.69,1.62)
  ]],
  // The connecting roof meets 5551 at y = 8.49. The low eave agrees
  // with pass 17. Pass 47 has a local vertical offset of about 3.35 m.
  5543:[20,19,3.09,steel,'ac9a84',[
    [...across(9.2,5.63,12.8,4.45),[50,0,-100]],
    hillWing(4.83,2.80),hillWing(10.98,1.52),hillWing(16.32,2.79),
    hillWing(21.69,1.51),hillWing(27.89,2.79)
  ]],
  // Elevation of the north run is ~7.1 relative to base, with returns
  // on the pavement at +3.35. Maintain BU crest on both ranges.
  5551:[8,1,3.76,steel,'a4a39e',[
    // Run 47 sees the exposed white gable before the flat link.
    [...across(7.06,4.01,10.04,3.1),[1,0,0],[-50,-.556,50*15.824]],
    [...along(3.05,0,6.08,3.1),[0,-1.02,10.24]]
  ]]
};
export const publicRoofIds=Object.keys(sections).map(Number);
export function preparePublicRoofs52(models){
  for(const b of models){
    const s=sections[b.i];
    if(b.i===5543&&(b.c!=='house'||b.p[19]?.[0]!==589.1||b.p[0]?.[1]!==-202.7))continue;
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
// Six groups of roof lights on the long pitch. Their centres are read
// from the registered orthophoto. Frame depth is estimated. Keep the
// lights on the plane as the user adjusts the height of the building.
function hillLights(b,builder,yTop){
  const {x,z,tx,tz}=b.publicRoof52;
  const n=[-tz*hillSlope,1,tx*hillSlope].map(v=>v/Math.hypot(1,hillSlope));
  const p=(u,v,d)=>[x+tx*u+tz*v+n[0]*d,yTop+hillSlope*v+n[1]*d,z+tz*u-tx*v+n[2]*d];
  function rect(key,u,w,lo,hi,d,tint){
    builder.addQuad(key,p(u-w,lo,d),p(u+w,lo,d),p(u+w,hi,d),p(u-w,hi,d),
      [0,0],[1,0],[1,1],[0,1],n,tint);
  }
  for(const [centre,count] of [[4.39,2],[9.28,4],[13.93,1],[16.70,1],[21.21,4],[26.24,2]]){
    for(let i=0;i<count;i++){
      const u=centre+(i-(count-1)/2)*.94;
      const surround=[[u-.445,.49],[u+.445,.49],[u+.445,1.47],[u-.445,1.47]];
      for(let j=0;j<4;j++){
        const a=surround[j],b=surround[(j+1)%4];
        const normal=[[-tz,-hillSlope,tx],[tx,0,tz],[tz,hillSlope,-tx],[-tx,0,-tz]][j];
        builder.addQuad('plasterClean',p(...a,-.01),p(...b,-.01),p(...b,.043),p(...a,.043),
          [0,0],[1,0],[1,1],[0,1],normal,[.19,.20,.21],true);
      }
      rect('plasterClean',u,.445,.49,1.47,.043,[.56,.60,.63]);
      rect('winGlassModern',u,.365,.55,1.41,.054);
    }
  }
}

export function renderPublicRoof52(b,builder,yTop,key,color){
  const profile=b.publicRoof52,square={color:'#'+sections[b.i][4]};
  if(b.i===3666){
    // Close the gable on the wall polygon. The roof itself reaches the
    // surveyed drip line outside this polygon, on the same three planes.
    drawSquareRoof({addTri(){},addQuad:(...args)=>builder.addQuad(...args)},
      {...b,squareRoof:profile,square},yTop,key,color);
    draw4597(builder,b,yTop,key,color);
    return;
  }
  if(b.i===1617){
    const deck=profile.cells.filter(([,face])=>!face[0]&&!face[1]);
    const gable=profile.cells.filter(([,face])=>face[0]||face[1]);
    drawSquareRoof(builder,{...b,squareRoof:{...profile,cells:deck},square},yTop,'roofSlate');
    drawSquareRoof(builder,{...b,squareRoof:{...profile,cells:gable},square},yTop,key,color);
    return;
  }
  drawSquareRoof(builder,{...b,squareRoof:profile,square},yTop,key,color);
  if(b.i===5543)hillLights(b,builder,yTop);
}

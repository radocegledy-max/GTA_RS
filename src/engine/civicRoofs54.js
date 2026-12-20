import albedo from '../data/roof-albedo.json' with {type:'json'};
import {squareMesh,drawSquareRoof} from './squareRoofMesh.js';

// U runs along the surveyed edge. Both axes start at the minima
// of the rotated footprint. Heights relative to the model base (m).
const across=(v,lo,hi,rise)=>[[0,rise/(v-lo),-lo*rise/(v-lo)],[0,-rise/(hi-v),hi*rise/(hi-v)]];
const along=(u,lo,hi,rise)=>across(u,lo,hi,rise).map(([,s,y])=>[s,0,y]);
const felt='roofBitumen';
// [vertices, reference edge, eave, top material, gable finish, planes]
const sections={
  // Školská 4890 between 3301 and 3297. Run 22, raw Y=4.06 on
  // wall 3 and 4.50 on 5, pavement +.32. Continuous gray strip
  // in GKÚ HRES. Interpolate the fall over the 6.50 m span.
  3311:[6,3,3.74,felt,'a73a38',[[[0,-.44/6.5,.44]]]],
  // SRF1 parapet above the fourth row of windows. Continuous felt in the ortho.
  4656:[6,5,12.78,felt,'d9cdb6',[]],
  // The two ends have asymmetric gables. Preserve the exposed upper
  // window on the short end by continuing the infill above the eave.
  3716:[5,3,5.1,'roofTerra','e2d4c3',[across(4.78,-1.2,11.46,5.42)]],
  // Železničná, long hip crossed by a narrower transverse gable.
  4271:[4,0,11.12,'roofTerra','f1c5af',[
    [...across(6.56,0,13.07,3.2),[.58,0,0],[-.58,0,19.14]],
    along(16.16,13.7,18.64,2.05)
  ]],
  // Daxnerova. A shallow projecting pediment and two courtyard
  // wings intersect the long roof. Ridge levels estimated from BU.
  4753:[16,6,6.95,'roofTerra','e6e1d4',[
    [...along(7.46,1.29,13.78,2.82),[0,.62,0],[0,-.62,19.2]],
    [...across(15.27,11.2,19.28,2.16),[-.48,0,4.8]],
    [...across(4.36,0,8.8,2.44),[.47,0,-1.25],[-.57,0,9.1]],
    [...across(26.55,22,31,2.44),[.47,0,-.42],[-.57,0,7.99]]
  ]]
};
export const civicRoofIds=Object.keys(sections).map(Number);
export function prepareCivicRoofs54(models){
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
    b.rf={m:b.i===3716?'gable':planes.length&&b.i!==3311?'hip':'flat'};
    b.h=eave;
    b.r=material;
    if(b.i===3311&&b.roofFinish44){
      // Preserve the measured linear albedo across the material change.
      const f=b.roofFinish44;
      if(f.key!==material)b.roofFinish44={...f,key:material,
        rgb:f.rgb.map((v,j)=>v*albedo[f.key][j]/albedo[material][j])};
    }
    b.civicRoof54=squareMesh(b,{edge,eave,wings});
    b.surveyRidge=Number(b.civicRoof54.top.toFixed(2));
    b.rise=Number((b.surveyRidge-eave).toFixed(2));
  }
}
export function renderCivicRoof54(b,builder,yTop,key,color){
  const profile=b.civicRoof54,square={color:'#'+sections[b.i][4]};
  drawSquareRoof(builder,{...b,squareRoof:profile,square},yTop,key,color);
}

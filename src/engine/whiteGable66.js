import {Color} from 'three';
import {localFacade47} from './retail47.js';

// Súpisné číslo 1939 next to the garage extension. The pale GKÚ/NLC
// orthophoto has an east-west ridge ~56% of the width from the yard.
// In the U=3..4 and 15..18 m strips of wall 1 the SRF1 eave is +4.96.
// GKÚ DMR at the two front corners is 1.07 and 1.48 m higher than
// the game pavement. Interpolate at those two strips and use one eave.
// Retain the registered BU peak, not the foliage above the northern half.
const plan=[[359.6,-871.7],[359.5,-859.3],[382.6,-859.1],[382.7,-863.2],[382.4,-871.4]];
const eave=3.71,crest=6.32;
const match=b=>b.i===5269&&b.c==='commercial'&&!b.airborneRoof&&!b.zbgis&&!b.ho?.length&&!b.west&&
  !b.square&&b.p?.length===5&&plan.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z);
export function prepareWhiteGable66(models){
  for(const b of models){
    if(!match(b)||b.rf?.m!=='flat'||b.h!==5.9||!b.calibrated)continue;
    b.h=eave;b.rise=2.61;b.surveyRidge=crest;b.r='roofFlatWhite';
    b.rf={m:'gable'};b.estimate={source:'scan',h:eave};b.calibrated=false;
    // Median 227,241,241 sRGB on the uncovered lower plane. The full
    // orthophoto sample includes the tree and yields a dark grey roof.
    b.hallFinish53={key:b.r,rgb:[1.22,1.413,1.505]};
    b.whiteGable66=true;
  }
}
const plaster=new Color('#b7b6bf').toArray();
export function renderWhiteGable66(b,builder,base,pitch){
  if(!b.whiteGable66||!match(b)||b.h!==eave||b.rf?.m!=='gable'||b.surveyRidge!==crest)return false;
  const [a,c,d,e,g]=b.p.map(([x,z])=>[x,base+eave,z]);
  const mix=(p,q,t,h)=>[p[0]+t*(q[0]-p[0]),base+h,p[2]+t*(q[2]-p[2])];
  const l=mix(c,a,.56,crest),r=mix(e,g,.34,crest);
  const split=[e[0],base+eave+b.rise*(4.1/(4.1+.34*8.2)),e[2]];
  // Split the pitched plane and its fascia at the actual BU kink.
  pitch(a,l,r);pitch(a,r,g);
  pitch(c,d,split);pitch(c,split,r);pitch(c,r,l);
  function gable(i,p,q,z){
    const wall=localFacade47(b,i,builder,base);
    builder.addTri('plasterClean',p,q,z,[0,0],[1,0],[1,1],wall.n,plaster);
  }
  gable(0,a,c,l);gable(2,d,e,split);gable(3,e,r,split);gable(3,e,g,r);
  return true;
}

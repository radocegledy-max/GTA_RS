import {Color} from 'three';
import {band,cap} from './sobotkaUtilities.js';

// Narcisová. Two halls with a shared long wall. SRF1 has 570 points
// along the wall up to Y 30.13, but just 19 at the outer east edge up to
// Y 24.41. BU heights of 10 and 5 m respectively confirm the step. The
// height of either cap is inferred from its uppermost measured return.
// HRES medians on the newer roofs. Street doors are unresolved.
const plans={
  4296:{yg:19.99,tip:24.41,paint:0xe0e4d5,
    ring:[[494.7,-984.3],[483.5,-991],[455.7,-943.5],[467,-936.9]]},
  4334:{yg:20.99,tip:30.13,paint:0xe9f7fa,
    ring:[[455.7,-943.5],[483.5,-991],[472.2,-997.6],[444.4,-950.1]]},
};
const match=b=>{
  const q=plans[b.i];
  return q&&b.c==='industrial'&&!b.ho?.length&&!b.west&&!b.zbgis&&
    b.p.length===q.ring.length&&q.ring.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z);
};
export function prepareNarcisova(b){
  if(!match(b))return;
  const q=plans[b.i];
  b.narcisova=true;
  if(!b.narcisovaGrade)b.yg=q.yg;
  b.h=+(q.tip-b.yg-.14-.42).toFixed(6);
  b.rf={m:'flat'};
  b.r='roofFlatWhite';
  b.estimate={source:'scan',h:b.h};
  b.calibrated=false;
  delete b.orthoRoofRgb;
  delete b.surveyRidge;
  delete b.rise;
}

export function renderNarcisova(b,builder,base){
  if(!b.narcisova||!match(b))return false;
  const q=plans[b.i],low=b.y0-.52,eave=base+b.h,top=eave+.42;
  band(builder,b.p,low,eave,'plasterClean',new Color(0xb7b6bf).toArray());
  band(builder,b.p,eave,top,'plasterClean',[.66,.68,.69]);
  cap(builder,b.p,top,'plasterClean',new Color(q.paint).toArray());
  return true;
}

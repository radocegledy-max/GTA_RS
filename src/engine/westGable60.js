// Parcel C 439/4 in 852473. GKÚ, INSPIRE Buildings, CC BY 4.0.
// The original four vertices cut off the NW gable. Preserve the editor
// key and expose the same registered outline to rendering and collisions.
const key='C8B4FCDD-9BC3-44E7-ACEA-2DCEEC3052A0';
const old=[[-1204.9,541.7],[-1208.5,546.5],[-1197.3,554.9],[-1193.7,550]];
const ring=[[-1194.57969,549.33025],[-1205.30994,540.76005],
  [-1209.54492,546.09417],[-1200.86780,553.02874],
  [-1198.81467,554.66437],[-1196.97062,552.34067]];

// Both end profiles converge on a 45 degree roof. The 6 m BU entry is
// close to the eaves. Keep it as a separate reference. The wall returns
// only constrain the upper band and do not locate the ground-floor bays.
export function prepareWestGable60(models,raw,dem){
  const b=models.find(q=>q.i===1837);
  if(!b||b.c!=='house'||b.zbgis||b.roof46||b.west||b.ho?.length||
    b.p.length!==4||b.p.some(([x,z],i)=>Math.hypot(x-old[i][0],z-old[i][1])>.001))return;
  const p=ring.map(q=>q.slice()),levels=p.map(q=>dem.heightAt(...q));
  const yg=levels.reduce((a,t)=>a+t,0)/levels.length;
  const h=-3.14+5.79-yg-.14,rise=3.40,crest=h+rise;
  const ridge=(a,d,t)=>[...p[a].map((v,i)=>v+(p[d][i]-v)*t),crest];
  const v=p.map(([x,z],i)=>[x,z,i===5?crest-.439:h]);
  v.push(ridge(1,2,.5),ridge(5,0,.1142));
  // Retain both coplanar vertices on the attached elevation. The extra
  // survey point on the south-east gable lies 44 cm below the ridge.
  const t=[[0,1,6],[6,7,0],[6,2,3],[6,3,7],[7,3,5],[5,3,4]];
  Object.assign(b,{p,f:[0,0,1,1,0,0],h,yg,y0:Math.min(...levels),
    r:'roofTerra',rf:{m:'hip',e:p},rise,sectionEave:h,surveyRidge:crest,
    roof46:{h,crest,v,t},estimate:{source:'scan',h},calibrated:false,
    buFootprint:b.p,zbgis:key,westGable60:true});
  if(raw[1837])raw[1837]={...raw[1837],p,h,zbgis:key,buFootprint:raw[1837].buFootprint??raw[1837].p};
}

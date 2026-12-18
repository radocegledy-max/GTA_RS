// Súpisné 5083 a 5082. A single red shed roof crosses their party
// wall in the ortho. The two SRF1 roof traces slope by .67 and .63
// m/m. Anchor this common plane to the lower pass, not the parallel
// trace 1.0 m above it. The numbers are in world Y metres.
const profiles={
  5285:[94,-439.7,10.38,10.38,7.82,7.86],
  5286:[91.4,-436.6,7.86,7.86,10.43,10.38]
};
export function prepareGaragePairs63(models){
  for(const b of models){
    const row=profiles[b.i];
    if(!row||b.c!=='garage'||b.ho?.length||b.zbgis||b.west||b.airborneRoof||
       b.square||!Number.isFinite(b.yg)||b.p?.length!==4||b.garageSlope||
       b.rf?.m!=='flat'||row[0]!==b.p[0][0]||row[1]!==b.p[0][1])continue;
    const levels=row.slice(2),low=Math.min(...levels)-.08;
    const h=low-b.yg-.14;
    if(h<1.8||h>2.5)continue;
    b.h=h;b.r='roofTerra';
    b.garageSlope=levels.map(y=>y-low);
    b.rise=Math.max(...b.garageSlope);b.surveyRidge=h+b.rise;
    b.rf={m:'shed'};b.calibrated=false;b.estimate={source:'scan',h};
  }
}

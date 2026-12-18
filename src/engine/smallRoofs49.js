import {drawSection} from './industrialRoofs.js';

// Parameters of the fitted transverse sections. Angles in world XZ,
// distances from the minimum projection, heights from the street datum.
// Where only one pitch is visible, the return slope is an estimate.
const sections={
  // Sedliacka 1179/48: 228 returns on the long street wing, pitch .663.
  1031:[138.62148,[[0,3.94],[5.60,7.53]]],
  // 945 inliers on the white mono-pitch. Higher narrow blue lines
  // continue for over 20 m outside the outline.
  1339:[45.45836,[[0,3.50],[7.925,4.78]],'roofFlatWhite'],
  // 654 and 408 inliers on overlapping passes. Brown gable, not white sheet.
  1899:[48.48327,[[0,2.95],[2.99,5.25],[5.66,2.95]],'roofBrownTile'],
  // 201/204 returns on the visible grey plane: slope .694 to central ridge.
  2835:[140.34306,[[0,2.73],[3.16,4.93],[6.33,2.73]],'roofSlate'],
  // 553 points, slope .64, taller scattered returns at the foliage end.
  2902:[35.94211,[[0,3.21],[4.28,5.96],[5.02,5.91]]],
};
const hips={
  // Kvetná. The lower roof runs into the adjacent taller gable.
  1863:[3.29,4.25,[[-791.939,188.071],[-788.17,178.572],[-788.022,178.631],[-791.79,188.13]]],
  // Dostojevského. Three independent planes (.682, .690 and -.689).
  4980:[4.43,7.58,[[-31.092,-657.447],[-30.907,-657.768],[-30.769,-657.688],[-30.954,-657.367]]],
};

export function prepareSmallRoofs49(models){
  for(const b of models){
    const s=sections[b.i],p=hips[b.i];
    if(!s&&!p)continue;
    if(s){
      const ys=s[1].map(q=>q[1]);
      b.h=Math.min(...ys);
      b.surveyRidge=Math.max(...ys);
      b.rf={m:'flat',section49:true};
      if(s[2])b.r=s[2];
    }else{
      b.h=p[0];
      b.surveyRidge=p[1];
      b.rf={m:'mansard',e:b.p,k:[[p[2],[]]]};
    }
    b.rise=b.surveyRidge-b.h;
    // Retain registered sill heights when a new roof adjusts an eave.
    b.measuredEave47=b.h;
    b.calibrated=false;
    b.estimate={source:'scan',h:b.h};
  }
}
export function renderSmallRoofs49(b,builder,yTop,key,rgb){
  const s=sections[b.i];
  if(!s||!b.rf?.section49)return false;
  return drawSection(b,builder,yTop,key,rgb,{angle:s[0],points:s[1]});
}

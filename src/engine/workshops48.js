import {Color} from 'three';
import {drawSection} from './industrialRoofs.js';
import {perforatedWall} from './facadePlan.js';
import {localFacade47,inset} from './retail47.js';

// Colour SRF1, height from yg + 0.14 m. Distances from the minimum
// projection onto the horizontal axis indicated in degrees. A repeated
// abscissa is a vertical upstand, never a very steep strip of roofing.
const sections={
  // 483_8. The central 9.5 m of the short wing rises above two low
  // shoulders. The separate long span has its own lower ridge.
  483:{angle:59.084,points:[[0,6.17],[2.67,7.14],[8.46,5.08],
    [13.1,5.08],[18.54,5.8],[20.55,5.8],[20.55,7.51],[25.06,9.33],
    [29.93,7.46],[29.93,5.81],[32.21,5.81],[33.8,5.38]]},
  // 1121_11. The ridge is offset towards the 45 m straight wall.
  // Lower returns continue on both ends of the attached side span.
  1121:{angle:133.636,points:[[0,4.41],[4.91,5.38],[11.28,6.69],[16.9,5.47]]},
  // 3846_9 and 3846_8. Trace the eave rather than the isolated high
  // return at the corner of the adjoining, taller building.
  3846:{angle:-136.637,points:[[0,6.29],[6.02,7.56],[12.52,6.32],[17,6.32]]},
  // 3893_2. The red parapet and its short return are higher than
  // the roof immediately behind. Do not extrapolate the fascia for 71 m.
  3893:{angle:-53.13,points:[[0,5.42],[.46,5.42],[.46,4.26],[9.6,4.26],[9.6,2.35],[71,2.35]]},
  // Cross wall of the high hall runs across the entire 11.7 m span
  // at u=5.8. The matching vertical seam is visible on 4099_3.
  4099:{angle:140.528,points:[[0,3.34],[5.81,3.34],[5.81,8.94],[24.4,8.94]]},
  // 4203_3. Three narrow doors to the left of the step, then the
  // personnel door and four tall doors. Tree returns at the back excluded.
  4203:{angle:128.431,points:[[0,3.86],[15.97,3.86],[15.97,4.77],[35.5,4.77]]},
  // Red roof sampled repeatedly along 41.7 m on 5570_1. The main
  // slope descends from 5.55 at u=8 to 4.1 at u=15.8.
  // Five distinct clusters above that line. Use envelopes only, as the
  // scan cannot resolve individual cowls. Keep the two sparser clusters
  // at v=35 and 37 m out of the model.
  5570:{angle:138.576,points:[[0,3.86],[8.07,5.57],[15.9,4.08]],boxes:[
    [7.89,8.22,4.56,5.79,5.52,6.52],[7.81,8.2,10.07,10.86,5.51,6.36],
    [7.78,8.28,15.57,16.35,5.5,6.5],[7.87,8.21,20.78,21.43,5.52,6.51],
    [7.65,8.28,27.56,28.39,5.47,6.52]
  ]}
};

export function prepareWorkshops48(models){
  for(const b of models){
    const s=sections[b.i];
    if(!s||b.c!=='industrial'||b.ho?.length||b.zbgis||b.square)continue;
    const heights=s.points.map(p=>p[1]);
    b.h=Math.min(...heights);
    b.estimate={source:'scan',h:b.h};
    b.calibrated=false;
    b.rf={m:'flat'};
    b.r=b.i===5570?'roofTerra':'roofBitumen';
    b.surveyRidge=Math.max(...heights,...(s.boxes??[]).map(box=>box[5]));
    b.rise=+(b.surveyRidge-b.h).toFixed(2);
    b.workshops48=true;
  }
}

// Omit infill *only* on the measured face. Its openings extend above
// the lowest roof section and so require one wall from ground to fascia.
export function renderWorkshopRoof48(b,builder,yTop,key,rgb){
  if(!b.workshops48)return false;
  const i=b.i===4203?3:b.i===3893?2:-1;
  if(b.i===5570){
    // Retain a metallic cap on the five raised parts of the red roof.
    const capped={addTri(k,a,c,d,...args){
      if(k===key&&a[1]>yTop+1.8)return builder.addTri('roofBitumen',a,c,d,...args);
      builder.addTri(k,a,c,d,...args);
    }};
    return drawSection(b,capped,yTop,key,rgb,sections[b.i]);
  }
  if(i<0)return drawSection(b,builder,yTop,key,rgb,sections[b.i]);
  const {x,z,n}=localFacade47(b,i,builder,yTop);
  const clipped={addTri(k,a,c,d,...args){
    if(k==='plasterClean'&&[a,c,d].every(([X,,Z])=>Math.abs((X-x)*n[0]+(Z-z)*n[2])<1e-5))return;
    builder.addTri(k,a,c,d,...args);
  }};
  return drawSection(b,clipped,yTop,key,rgb,sections[b.i]);
}

const color=h=>new Color('#'+h).toArray();
const plans={
  '4203_3':[
    [.72,6.27,null,3.24,'dark'],
    [6.91,9.77,null,3.31,'blue'],[10.18,12.95,null,3.31,'blue'],[13.33,15.92,null,3.31,'blue'],
    [16.52,18.3,2.22,4.01],[18.75,19.65,null,3.12,'entry'],[18.75,19.65,3.22,4.01],
    [20.14,23.51,null,4.09,'blue'],[23.98,27.28,null,4.09,'blue'],
    [27.64,31.05,null,4.09,'blue'],[31.52,34.79,null,4.09,'blue']
  ],
  '3893_2':[[.93,2.04,2.01,3.47],[2.63,3.55,2.01,3.47],
    [4.07,5.02,null,3.16,'shop'],[5.64,6.56,2.01,3.47],[7.08,8.13,2.01,3.47]],
  // The scanned gable is continuous sheet cladding.
  '3846_9':[]
};

export function renderWorkshop48(b,i,builder,base,dem){
  if(!b.workshops48||(b.f?.[i]&1))return false;
  const plan=plans[b.i+'_'+i];
  if(!plan)return false;
  const f=localFacade47(b,i,builder,base),{x,z,a,c,n,L}=f;
  const shade=color(b.i===3846?'bdc1c5':'d5dbdf');
  const cells=plan.map(([l,r,s,t,kind])=>({l,r,b:s??dem.surfaceAt(...f.at((l+r)/2,0))-base-.04,t,kind}));
  if(b.i===4203){
    const step=sections[b.i].points[1][0];
    const start=Math.min(...b.p.map(([X,Z])=>(X-x)*a+(Z-z)*c));
    const u=step+start;
    // The recess at the far left has no usable colour beyond the
    // opening. Keep this one closed at the footprint with a dark panel.
    perforatedWall(builder,[x,z],[a,c],n,u,base,-3,b.h,cells.filter(s=>s.r<u),shade);
    const right=cells.filter(s=>s.l>u).map(s=>({...s,l:s.l-u,r:s.r-u}));
    perforatedWall(builder,f.at(u,0),[a,c],n,L-u,base,-3,b.surveyRidge,right,shade);
    const edge=color('747780');
    f.box(0,u,3.73,3.86,0,.097,edge);
    f.box(u,L,4.64,4.77,0,.097,edge);
  }else{
    const h=b.i===3893?b.surveyRidge:b.h;
    perforatedWall(builder,[x,z],[a,c],n,L,base,-3,h,cells,shade);
    if(b.i===3893){
      const red=color('b33334');
      f.box(0,L,4.46,5.09,0,.082,red);
      f.face(3.64,4.07,-2,3.42,.012,red);
      f.face(5.02,5.49,-2,3.42,.012,red);
    }
  }
  for(const cell of cells){
    const {l,r,b:s,t,kind}=cell;
    if(!kind||kind==='shop'){inset(f,cell,b.i);continue;}
    const steel=color('546271'),leaf=color(kind==='dark'?'202731':'356694'),mid=(l+r)/2;
    f.side(l,s,t,-.16,0,1,steel);f.side(r,s,t,-.16,0,-1,steel);
    f.slab(l,r,s,-.16,0,[0,1,0],steel);f.slab(l,r,t,-.16,0,[0,-1,0],steel);
    f.face(l,r,s,t,-.16,leaf);
    if(kind==='blue'){
      f.box(mid-.02,mid+.02,s,t,-.16,-.117,steel);
      f.box(mid-.27,mid-.08,s+.98,s+1.045,-.16,-.073,steel);
    }else if(kind==='entry')f.face(l+.055,r-.055,t-.91,t-.054,-.138,undefined,'winGlassModern');
  }
  return true;
}

import {prepareOffice2795} from './office2795.js';
import {prepareWorkshop2800} from './workshop2800.js';
import {postUpperWing,postRoofEquipment} from './postOffice76.js';
import {mill64Plan} from './mill64.js';
import {bartok64Plan} from './bartok64.js';
import {roofBox} from './rimava.js';
import {civicPanels58} from './civicPanels58.js';

// SRF1 cross-sections. Coordinates are in the original building frame,
// heights above yg + .14. Narrow ridge decks follow the observed hip
// ends. A chimney, mast or isolated tree return is not a storey.
// [eave, crest, ridge deck in map coordinates]
const hips={
  // A steep mansard follows the stepped L-plan with a small setback.
  2022:[12.64,16.92,[[-415.764,482.203],[-435.395,470.767],[-443.336,484.594],
    [-433.899,490.039],[-431.701,486.342],[-421.507,492.138]]],
  2522:[8.59,12.42,[[454.113,-12.308],[463.816,-5.046],[463.888,-5.142],[454.185,-12.404]]],
  2538:[7.35,11.67,[[480.827,-22.628],[473.65,-27.909],[473.578,-27.812],[480.755,-22.532]]],
  2607:[8.31,11.46,[[452.616,584.662],[457.661,576.086],[457.557,576.025],[452.512,584.601]]],
  2819:[9.08,13.3,[[217.66,195.138],[218.029,194.615],[217.931,194.546],[217.562,195.069]]],
  3019:[9.59,13.02,[[300.415,59.785],[293.303,54.485],[293.231,54.581],[300.343,59.881]]],
  4648:[9.35,13.17,[[-286.972,-561.787],[-293.748,-549.973],[-293.644,-549.913],[-286.867,-561.728]]],
  4649:[9.33,13.41,[[-276.288,-580.422],[-272.8,-586.548],[-272.904,-586.608],[-276.392,-580.481]]],
  4735:[8.47,12.08,[[-43.604,-299.018],[-52.786,-307.705],[-52.869,-307.618],[-43.687,-298.931]]],
  2605:[7.21,10.05,[[350.613,528.679],[342.928,541.316],[343.031,541.378],[350.715,528.741]]],
  1409:[9.06,12.16,[[-1106.709,800.95],[-1098.924,807.694],[-1098.845,807.603],[-1106.631,800.859]]],
};

// [origin X, origin Z, direction X, direction Z] for each survey frame.
const frames={
  1145:[-1210.91,572.542,.786623,.617433],
  2203:[-524.271,-28.563,0.780869,-0.624695],
  2354:[-496.4,449.7,-0.901637,-0.432493],
  4885:[297.351,-353.578,0.026003,0.999662],
  2198:[-450.385,37.473,0.757634,-0.65268],
  2596:[552.294,153.996,-0.591806,0.80608],
  3118:[-407.415,755.221,-0.429934,0.902861],
  3667:[590.884,-68.717,0.68298,0.730437],
  5560:[633.2,-614.0,-0.093923,-0.99558],
  4053:[-909.628,-214.15,-0.886393,-0.462934],
  1220:[-820.288,-123.894,-0.902623,-0.430432],
  1229:[-1592.053,178.763,0.683941,-0.729537],
  1593:[-802.7,726.3,0.927616,0.373536],
  4926:[215.301,-271.565,0.025573,0.999673],
  2414:[316.109,-122.093,-0.801185,-0.598416],
  1409:[-1113.252,802.241,0.755865,0.654728],
};

// Main flat plate to parapet. The post office, school and hospital
// below keep their original lower plate and separate upper volumes.
const rims={
  2383:8.48,
  2203:18.54,4885:17.65,1593:4.05,4926:10.4,5266:13.12,
  2414:9.78,3665:9.38,4053:7.13,1220:5.34,1229:4.68,
  // v54, airborne scan 2019–2020 on the street base lowered to the ground
  // (roofFixes54 levels: 2.45 m instead of 4.50 m, terrain 1.5–2.8 m):
  // eave of the long wing 7.5–7.6 m above datum = 4.95 m above the base.
  3667:5.37
};

// [left, right, near, far, top, upper window rows, optional bottom].
// The 18 m spacing of the lift heads is visible on the three blocks.
// Jánošíkova's middle two entrances are set back by 1.2 m.
const rooms={
  2203:[9.86,27.78,45.94,63.83,82.04,100.04].map((x,i)=>{
    const z=(i===2||i===3)?13.08:11.92;
    return [x-2.04,x+2.04,z-3.85,z,21.08];
  }),
  2354:[9.88,27.64].map(x=>[x-2.07,x+2.07,2.1,5.96,20.13]),
  4885:[9.65,27.67,45.64].map(x=>[x-2.02,x+2.02,6.99,10.94,20.13]),
  2198:[[-.38,24.63,18.45,37.50,15.72,1],[5.16,13.16,24.62,31.6,18.17,0,14.76]],
  2596:[[26.4,62.63,6.31,20.83,6.95,1],[73.95,92.34,6.33,20.88,6.86,1]],
  3118:[[9.72,14.54,.21,16.08,12.76,1],[38.61,54.44,2.61,14.44,12.96,1],
        [52.01,54.4,14.44,22.49,13.19]],
  // v54: plate 21.5–22.7 m and lift room 28.1–28.2 m above datum in the airborne scan, base 2.59 m.
  3667:[[.21,14.65,.22,17.19,20.14,3],[2.98,9.12,6.75,12.08,25.56,0,20.09]],
  5560:[[7.23,22.09,6.41,15.77,8.65,1]],
  1593:[[3.26,10.78,4.87,6.59,5.06]],
  4926:[[25.61,35.42,.27,12.39,15.45,1],[35.42,42.71,.25,11.44,12.37]],
  2414:[[15.4,18.51,2.69,8.31,12.58]],
  1409:[[6.19,8.29,3.54,5.63,14.83,0,10.34]]
};
const antennas={4885:[[25.7,7.53,23.7],[45.11,6.94,22.15]],1409:[[7.48,4.38,18.05]]};

// Partial roof sections distinct from the main plan. The Billa roof
// changes at the services core. Only the western half has two pitches.
// [span start/end, transverse profile [run, elevation], material, swap axes, tint of the sheet]
const sections={
  1145:[35.92,45.36,[[.74,9.43],[5.66,10.76],[10.78,9.43]],'roofSlate'],
  1220:[.21,30.92,[[.17,5.41],[8.66,7.54]],'roofFlatWhite'],
  1229:[.33,10.48,[[2.54,5.36],[9.54,7.31],[11.03,5.97]],'roofTerra',true],
  4053:[8.54,25.94,[[.56,7.36],[5.39,9.27]],'roofSlate'],
  // v54, airborne scan above datum: middle hall 7.9 / ridge 14.25 / 9.9 m,
  // long wing eaves 7.55 m and ridge 8.6 m; base 2.59 m.
  3667:[[14.65,48.33,[[.29,5.31],[9.47,11.66],[17.04,7.31]],'roofFlatWhite'],
        // 2024 aerial photo: rusty brown sheet (rgb 127,110,100) up to 100 m, pale blue-grey sheet (190,212,216) beyond; tints through roof-albedo.json.
        [48.33,100,[[3.5,5],[9.65,6.01],[15.8,5]],'rs_roofFlatWhite',false,[.209,.155,.135]],
        [100,141.3,[[3.5,5],[9.65,6.01],[15.8,5]],'rs_roofFlatWhite',false,[.507,.656,.728]]]
};

export function prepareReviewedRoofs(models){
  for(const b of models){
    if(b.i===2800&&prepareWorkshop2800(b))continue;
    if(b.i===2795&&prepareOffice2795(b))continue;
    if(mill64Plan(b)){
      b.h=b.reviewedEave=8.83;
      b.estimate={source:'scan',h:b.h};
      b.calibrated=false;
      b.rf={m:'gable',e:[b.p[0],b.p[1],b.p[2],b.p[7]]};
      b.surveyRidge=13.89;
      b.rise=5.06;
      delete b.ringHeights;
      continue;
    }
    if(bartok64Plan(b)){
      b.h=b.reviewedEave=5.82;
      b.estimate={source:'scan',h:b.h};
      b.calibrated=false;
      b.rf={m:'gable',e:b.p};
      b.surveyRidge=9.51;
      b.rise=3.69;
      delete b.ringHeights;
      continue;
    }
    const hip=hips[b.i], rim=rims[b.i];
    if(!hip&&!rim&&!frames[b.i])continue;
    if(b.zbgis||b.square||b.ho?.length)continue;
    if(hip||rim){
      b.h=hip?hip[0]:+(rim-.42).toFixed(2);
      b.estimate={source:'scan',h:b.h};
      b.calibrated=false;
      delete b.ringHeights;
      // roofSurvey multipliers are calibrated to each original b.r.
      if(hip){
        b.surveyRidge=hip[1];
        b.rise=+(hip[1]-b.h).toFixed(2);
        b.rf={m:'mansard',e:b.p,k:[[hip[2],[]]]};
      }else{
        b.rf={m:'flat'};
        delete b.rise;
        delete b.surveyRidge;
      }
    }
    b.reviewedEave=b.h;
  }
}

// Close both gable ends and side returns down to the lower roof.
// The two directions in the survey frame are (dx,dz) and (dz,-dx).
function pitched(builder,frame,base,bottom,[start,end,profile,key,swap,sheet]){
  const {x,z,dx,dz}=frame;
  const point=(along,v,h)=>{
    const u=swap?v:along, w=swap?along:v;
    return [x+u*dx+w*dz,base+h,z+u*dz-w*dx];
  };
  const tint=frame.tint??[.64,.62,.56];
  const wall=(p,q,n)=>{
    const low=v=>[v[0],base+bottom,v[2]];
    const len=Math.hypot(p[0]-q[0],p[2]-q[2])/4;
    builder.addQuad('plasterClean',low(p),low(q),q,p,[0,0],[len,0],
      [len,(q[1]-base-bottom)/4],[0,(p[1]-base-bottom)/4],n,tint);
  };
  for(let i=1;i<profile.length;i++){
    const [u,h]=profile[i-1],[v,t]=profile[i];
    const p=point(start,u,h),q=point(end,u,h),r=point(end,v,t),s=point(start,v,t);
    const w=(end-start)/3.6,d=Math.hypot(v-u,t-h)/3.6;
    builder.addQuad(key,p,q,r,s,[0,0],[w,0],[w,d],[0,d],[0,1,0],sheet,true);
    const ax=swap?dz:dx,az=swap?-dx:dz;
    wall(p,s,[-ax,0,-az]);
    wall(q,r,[ax,0,az]);
    const bx=swap?dx:dz,bz=swap?dz:-dx;
    if(i===1)wall(p,q,[-bx,0,-bz]);
    if(i===profile.length-1)wall(s,r,[bx,0,bz]);
  }
}

export function renderReviewedRoofs(b,builder,base){
  const axes=frames[b.i];
  if(!axes||b.reviewedEave==null)return;
  // Keep the roof attached when the user adjusts the eave in the editor.
  base+=b.h-b.reviewedEave;
  const [x,z,dx,dz]=axes, frame={x,z,dx,dz}, deck=b.reviewedEave+.03;
  const box=(u,v,lo,hi,w,d,key,color)=>
    roofBox(builder,frame,u,-v,base+lo,base+hi,w,d,key,color);
  if(b.i===1145)frame.tint=[.32,.52,.24];
  for(const part of sections[b.i]?(Array.isArray(sections[b.i][0])?sections[b.i]:[sections[b.i]]):[])
    pitched(builder,frame,base,deck,part);
  for(const [l,r,n,f,top,rows=0,lo=deck] of rooms[b.i]||[]){
    if(b.i===2198&&rows){postUpperWing(box,lo,[l,r,n,f,top]);continue;}
    const u=(l+r)/2,v=(n+f)/2,w=r-l,d=f-n;
    box(u,v,lo,top-.12,w,d,'plasterClean',[.74,.71,.67]);
    if(b.i===4926&&rows){
      civicPanels58(box,b.reviewedEave+.08,[l,r,n,f,top]);
    }else{
      box(u,v,top-.13,top,w+.13,d+.13,b.i===4926?'roofFlatWhite':'anthraciteMetal');
    }
    // Keep service and lift enclosures blind. The raised wings use a
    // regular window module where only the outline of each row survived.
    for(let j=0;j<rows;j++){
      const centre=lo+(top-lo)*(j+.5)/rows;
      const half=Math.min(.79,(top-lo)/rows*.28);
      for(const side of [-1,1]){
        for(const cross of [false,true]){
          const len=cross?d:w,count=Math.floor(len/3.08);
          for(let k=0;k<count;k++){
            const along=((k+.5)/count-.5)*len;
            const a=cross?u+side*w/2:u+along, c=cross?v+along:v+side*d/2;
            const pane=(width,depth,mat)=>box(a,c,centre-half,centre+half,
              cross?depth:width,cross?width:depth,mat);
            pane(1.81,.06,'glassCurtain');
            pane(.065,.102,'trimWhite');
          }
        }
      }
    }
  }
  builder.antennaPass?.(true);
  if(b.i===2198)postRoofEquipment(builder,frame,base,box);
  for(const [a,c,h] of antennas[b.i]||[]){
    box(a,c,deck,h,.1,.1,'anthraciteMetal');
    box(a,c,h-1.11,h-1.01,1.08,.1,'anthraciteMetal');
  }
  builder.antennaPass?.(false);
}

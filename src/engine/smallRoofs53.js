import openings50 from '../data/house-openings50.json' with {type:'json'};
import sections from '../data/small-roofs53.json' with {type:'json'};
import {renderHouseSection} from './houseSections.js';
import {roofBox} from './rimava.js';

// Registered SRF1 roof sections, clipped to the original cadastral polygons.
// Pitches facing away from the scanner are estimates constrained by ridges
// in the orthophoto. All heights are measured above the local street datum.
// Coordinates in metres on original wall edges. Use the registered
// street crops for the openings, SRF1 sections for the upper floors.
const fronts={
  2814:{7:[6.2,[
    [3.47,1.65,4.7,3.8],[6.73,1.6,7.96,3.75],[8.71,1.6,9.94,3.75]
  ],2.08,'photo']},
  2816:{
    1:[6.2,[[1.44,1.67,2.56,3.65],[4.07,1.67,5.06,3.65]],null,'photo'],
    3:[6.2,[[.17,1.89,1.08,3.59]],3.12,'photo']
  },
  2804:{1:[6.15,[],2.66,'photo']},
  // Trhové námestie 826/2, runs 16, 20 and 26. One high recess in
  // the return. The smaller dark marks are not consistent across views.
  2813:{4:[8,[[8.22,4.29,8.88,6.74]],null,'SRF1'],5:[8,[
    [1.42,1.97,3.71,3.52],[1.44,4.85,3.73,6.69],[5.87,4.85,7.55,6.69]
  ],null,'photo+SRF1']},
  // The added third course is visible in the full SRF1 elevation.
  868:{1:openings50['868_1']},
};
export function prepareSmallRoofs53(models){
  for(const b of models){
    const s=sections[b.i];
    if(!s || !['house','commercial'].includes(b.c) || b.zbgis || b.square ||
       (b.sectionEave && b.roof53!==s) || b.roof46 || b.roofMesh44 || b.roofMesh45 || b.airborneRoof ||
       b.ringHeights || b.ho?.length ||
       (b.h!==s.previous && !(b.roof53===s && b.h===s.h)) || b.p.length!==s.ring.length ||
       !b.p.every(([x,z],i)=>{
         const [u,v]=s.v[s.ring[i]];
         return Math.hypot(u-x,v-z)<.00001;
       }))continue;
    if(b.h!==s.h || !b.estimate){
      b.h=s.h;
      b.estimate={source:'scan',h:s.h};
      b.calibrated=false;
    }
    if(fronts[b.i])b.sectionWindows={...b.sectionWindows,...fronts[b.i]};
    b.sectionEave=b.h;
    b.rf={m:'hip',e:b.p};
    b.surveyRidge=s.crest;
    b.rise=s.crest-b.h;
    if(s.material)b.r=s.material;
    b.roof53=s;
  }
}

// Both houses have low annexes on the same cadastre ring. Their surveyed
// heads of 3.8 m remain the wall datum. The upper windows sit in the
// taller parts of the infill, not on the low wings.
function upperWindows(b,street,builder){
  const daxnerova=b.i===4705;
  const edge=daxnerova?7:10;
  const [x,z]=b.p[edge],[a,c]=b.p[edge+1],len=Math.hypot(a-x,c-z);
  const f={x,z,dx:(a-x)/len,dz:(c-z)/len};
  const box=(s,v,lo,hi,w,d,k,tint)=>roofBox(builder,f,s,v,street+lo,street+hi,w,d,k,tint);
  const frame=daxnerova?'anthraciteMetal':'trimWhite';
  const window=(s,w,lo,hi)=>{
    box(s,.044,lo-.105,hi+.11,w+.19,.12,'trimWhite');
    box(s,.12,lo-.045,hi+.045,w+.09,.045,frame);
    box(s,.152,lo,hi,w,.042,'winGlassModern');
    box(s,.11,lo-.12,lo-.04,w+.23,.265,'trimWhite');
    if(w>1)box(s,.184,lo,hi,.067,.039,frame);
    if(hi-lo>1.3)box(s,.184,hi-.41,hi-.35,w,.039,frame);
  };
  if(daxnerova){
    // 509/35–37. Two groups of three narrow lights between the single
    // windows. Paired attic openings follow the two projecting gables.
    for(const s of [2.22,17.72])window(s,.78,4.76,6.37);
    for(const s of [6.75,12.95]){
      for(const offset of [-.90,0,.90])window(s+offset,.56,4.70,6.40);
      for(const offset of [-.41,.41])window(s+offset,.51,8.52,9.24);
    }
    for(const lo of [3.69,7.77]){
      box(len/2,.083,lo,lo+.14,len,.196,'trimWhite');
      box(len/2,.11,lo+.13,lo+.20,len,.274,'trimWhite');
    }
    box(9.71,.074,.47,7.77,.102,.127,'anthraciteMetal');
  }else{
    // Novosadská 1369/6 steps down from three storeys to two.
    window(2.70,1.43,5.15,6.43);
    window(7.87,1.42,5.15,6.43);
    window(2.70,1.48,7.84,9.03);
  }
}


// The four neighbouring entrances on Trhové námestie have glazed
// transoms. The larger opening on no. 826/2 has a panelled gate below.
const streetDoors={
  2814:[7,2.08,3.75], 2816:[3,3.12,3.59], 2804:[1,2.66,3.59],
  2822:[1,6.76,3.59], 2813:[5,7.12,3.66],
};
function transom(b,street,builder){
  const [edge,s,top]=streetDoors[b.i];
  const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length],len=Math.hypot(a-x,c-z);
  const f={x,z,dx:(a-x)/len,dz:(c-z)/len};
  const timber=[.107,.046,.033];
  const box=(u,v,lo,hi,w,d,k='plasterClean')=>
    roofBox(builder,f,s+u,v,street+lo,street+hi,w,d,k,k==='plasterClean'?timber:undefined);
  const wide=b.i===2813;
  const bottom=wide?3.13:2.16,width=wide?1.98:1.04;
  if(wide){
    box(0,.044,-.035,bottom,width,.116);
    for(const y of [.65,1.3,1.95,2.6])box(0,.112,y,y+.042,width,.028);
    box(-.23,.113,0,1.99,.052,.03);
    box(.49,.118,1.96,2.01,1.39,.04);
  }
  box(0,.047,bottom,top,width,.118);
  box(0,.117,bottom+.085,top-.084,width-.14,.052,'winGlassModern');
  for(const sign of [-1,1]){
    box(sign*width/6,.155,bottom+.08,top-.081,.045,.04);
    box(sign*width/2,.095,.01,top,.079,.13);
  }
  if(!wide)box(0,.161,top-.41,top-.355,width,.043);
  box(0,.094,top,top+.07,width+.16,.215);
}

// Trhové námestie 826/2. The two shafts sit on opposite slopes. Use
// the measured lateral offset of the side wall before projecting them
// onto the roof. A slender vertical element extends from the lower
// stack. Keep it separate from the structural height. Finish, cap and
// tube diameters are estimates. No change to the original roof planes.
function trhove826(b,base,builder){
  const [x,z]=b.p[4],[a,c]=b.p[5],L=Math.hypot(a-x,c-z);
  const f={x,z,dx:(a-x)/L,dz:(c-z)/L};
  const plaster=[.56,.52,.47],metal=[.22,.23,.24];
  const box=(u,v,l,h,w,d,col=metal,k='anthraciteMetal')=>
    roofBox(builder,f,u,v,base+l,base+h,w,d,k,col);
  for(const [u,v,w,d,t] of [[5.09,-.86,.47,.86,10.02],[10.23,-6.20,.46,.54,11.27]]){
    box(u,v,7.96,t-.11,w,d,plaster,'plasterClean');
    box(u,v,t-.11,t,w+.082,d+.082);
  }
  builder.antennaPass?.(true);
  box(4.94,-.53,9.96,12.58,.087,.087);
  builder.antennaPass?.(false);
  // Raised casing beside the tall opening. The grille itself is not
  // resolved. Keep the face unlabelled.
  box(11.04,.159,5.53,6.24,.78,.344,[.44,.45,.44],'plasterClean');
  for(const u of [10.78,11.31])box(u,.168,5.47,5.53,.054,.36);
  // The atlas frame 2813_5 shows three lights on the broad street bay.
  const [e,g]=b.p[0],W=Math.hypot(e-a,g-c);
  Object.assign(f,{x:a,z:c,dx:(e-a)/W,dz:(g-c)/W});
  for(const [l,s,r,t] of b.sectionWindows[5][1]){
    const count=r-l>2?3:2;
    for(let i=1;i<count;i++)box(l+(r-l)*i/count,-.067,s+.04,t-.04,.075,.174,[.84,.83,.78],'plasterClean');
  }
}

export function renderSmallRoofs53(b,yTop,builder,key,rgb,walls,ironPool){
  if(!b.roof53 || !b.sectionEave)return false;
  if(b.i===2813&&b.roof53.crest===10.9673&&b.h===8&&b.p.length===6&&
     b.p[4][0]===75.5&&b.p[4][1]===185.8&&b.sectionWindows?.[5]?.[3]==='photo+SRF1')
    trhove826(b,yTop-b.sectionEave,builder);
  if(streetDoors[b.i])transom(b,yTop-b.sectionEave,builder);
  if(b.i===4705 || b.i===1368)upperWindows(b,yTop-b.sectionEave,builder);
  return renderHouseSection({...b,c:'house',roof46:b.roof53},yTop,builder,key,rgb,walls,ironPool);
}

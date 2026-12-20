import {Color} from 'three';
import {localFacade47,inset} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Registered view 2734_9-1, cross-checked against the vertical SRF1
// section. Do not copy the two upper left lights into the hedged area.
const trzna=[6.41,[
  [4.47,1.66,5.75,2.95],[7.43,1.66,8.71,2.95],
  [10.14,2.47,10.66,2.98],[11.68,1.92,12.42,2.98],
  [1.19,4.92,1.69,5.97],[2.65,5.47,3.09,5.95],
  [4.47,4.65,5.75,5.94],[7.43,4.65,8.71,5.94],
  [10.14,5.44,10.66,5.95],[11.78,4.82,12.52,5.95],
],null,'photo+SRF1'];
const paint=hex=>new Color('#'+hex).toArray();
const pale=paint('e2dfd8'),steel=paint('46454a'),grey=paint('938b98');

function edgeMatches(b,i,coords){
  if(!b.p[i] || (b.f?.[i]&1) || b.zbgis || b.square || b.west)return false;
  return [...b.p[i],...b.p[(i+1)%b.p.length]].every((x,j)=>Math.abs(x-coords[j])<.001);
}

export function prepareCentreFronts55(models){
  for(const b of models){
    if(b.i===2734 && b.c==='house' && b.h===trzna[0] && !b.sectionWindows?.[9] &&
       edgeMatches(b,9,[272.4,434.6,266,446.1]))(b.sectionWindows??={})[9]=trzna;
    if(b.i!==2786 || b.c!=='commercial' || b.rf?.m!=='flat' || b.airborneRoof ||
       b.h!==9.23 || b.ho?.length || b.p.length!==12 ||
       !edgeMatches(b,0,[264,406.3,269.1,397.2]) ||
       !edgeMatches(b,1,[269.1,397.2,265.8,395.2]) ||
       !edgeMatches(b,10,[260.9,398.9,258.5,403.3]))continue;
    // Edges 0 and 1 both terminate at 5.6 m including the 42 cm parapet.
    // The returns at 11.2 m are the isolated stack on the opposite corner.
    b.h=5.18;
    b.estimate={source:'scan',h:b.h};
    b.calibrated=false;
    b.workshop55=true;
  }
}

// Service reception in 1776946596.514031, 1776946594.215461 and
// 1776946592.716394. SRF1 places both short projections on the same
// wall as their neighbours. Keep the 12 cadastral vertices on b.p.
export function workshopShell55(b){
  if(b.i!==2786||!b.workshop55||b.h!==5.18||b.p.length!==12||
      !edgeMatches(b,0,[264,406.3,269.1,397.2])||
      !edgeMatches(b,10,[260.9,398.9,258.5,403.3]))return b;
  return {...b,p:[b.p[0],[269.296397,396.876682],[263.606099,393.592567],b.p[11]],
    f:[b.f[0],b.f[1],b.f[6],b.f[11]],serviceShell:true};
}

export function renderWorkshop55(b,i,builder,base,dem){
  if(b.i!==2786||!b.workshop55||b.h!==5.18||i<0||i>2||(b.f?.[i]&1))return false;
  b=workshopShell55(b);
  if(!b.serviceShell)return false;
  const f=localFacade47(b,i,builder,base);
  if(i===2){
    // No direct photograph of this return. The scan confirms a single
    // wall, but the low returns are insufficient to divide into panes.
    f.face(0,f.L,-3,b.h,0,pale);
    return true;
  }
  const sill=u=>dem.surfaceAt(...f.at(u,0))-base-.04;
  // 1776946602.610239 and 1776946599.811977, three windows on the street.
  const bays=i===0?[3.14,5.29,8.59].map((u,j)=>({l:u-.81,r:u+.81,b:1.85,t:2.68,
    kind:'window',revealDepth:[.23,.20,.16][j]})):[
    {l:.52,r:2.67,b:sill(1.59),t:2.61,kind:'door',revealDepth:.30},
    {l:4.04,r:5.11,b:sill(4.58),t:2.61,kind:'door',revealDepth:.35}
  ];
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,b.h,bays,paint('d5d0ca'));
  for(const q of bays){
    inset(f,q,b.i);
    const mid=(q.l+q.r)/2,d=-q.revealDepth;
    if(!i){
      f.box(mid-.031,mid+.031,q.b,q.t,d+.023,d+.061,steel);
      f.box(q.l-.07,q.r+.07,q.b-.06,q.b,d+.04,.08,steel);
    }else{
      const leaves=q.r-q.l>1.5?[[q.l+.09,mid-.05],[mid+.05,q.r-.09]]:[[q.l+.09,q.r-.09]];
      for(const [a,c] of leaves)f.face(a,c,q.b+.23,q.t-.13,d+.012,undefined,'winGlassModern');
    }
  }
  if(!i){
    f.box(.38,1.41,5.18,11.05,-6.14,-3.99,paint('675e65'));
    f.box(.29,1.5,11.05,11.20,-6.23,-3.9,steel);
    f.face(0,f.L,-1.7,.49,.01,grey);
  }else{
    f.box(.03,f.L-.03,3.54,3.62,.001,1.04,steel);
    f.box(.03,f.L-.03,3.45,3.56,1.015,1.06,steel);
    for(const [l,r] of [[0,.52],[2.67,4.04],[5.11,f.L]])f.face(l,r,-1.7,.49,.01,grey);
  }
  return true;
}

export function renderCentreDetails55(b,i,builder,base,bays){
  if(b.i===2734 && i===9 && b.h===trzna[0] && b.sectionWindows?.[i]?.[3]===trzna[3] &&
     bays.length===trzna[1].length && edgeMatches(b,i,[272.4,434.6,266,446.1])){
    const {box}=localFacade47(b,i,builder,base);
    box(6.39,6.47,.16,6.4,.01,.1,steel);
    for(const q of bays){
      if(q.r-q.l<1)continue;
      const mid=(q.l+q.r)/2;
      box(mid-.027,mid+.027,q.b+.02,q.t-.02,-.13,.025,pale);
    }
  }
  // 2843_5-1. The fitted roof already contains the raised central gable.
  // Its three-pane attic opening is above the rectangular wall planner.
  if(b.i!==2843 || i!==5 || b.sectionEave!==4.21 || b.h!==4.21 || b.surveyRidge!==7.9195 ||
     !edgeMatches(b,i,[115.1,627.7,108.3,620.3]) || bays.length!==2)return;
  const {box,face}=localFacade47(b,i,builder,base);
  box(4.39,6.1,4.48,5.56,.002,.058,pale);
  face(4.46,6.03,4.56,5.49,.062,undefined,'winGlassModern');
  for(const u of [4.98,5.51])box(u-.025,u+.025,4.54,5.5,.058,.094,pale);
  box(4.32,6.17,4.4,4.48,.002,.18,pale);
  for(const q of bays){
    const u=(q.l+q.r)/2;
    box(u-.03,u+.03,q.b+.03,q.t-.03,-.13,.025,pale);
    box(q.l+.02,q.r-.02,q.t-.36,q.t-.30,-.13,.025,pale);
  }
}

import {Color} from 'three';
import {perforatedWall} from './facadePlan.js';
import {localFacade47} from './retail47.js';

// Mlynská, súp. č. 2043. U runs towards the loading canopy, V from
// the parking lot towards the neighbouring three-storey building.
// See scripts/workshop2800_runs.py for the two independent roof fits.
const cadastral=[[93.7,331.8],[54.8,398.3],[61.1,402.1],[65.5,394.8],
  [72.5,399.1],[73.3,399.5],[108.2,340.3],[95.7,332.9]];
const same=(p,ring)=>p?.length===ring.length&&ring.every(([x,z],i)=>p[i][0]===x&&p[i][1]===z);
const L=Math.hypot(34.9,59.2),a=34.9/L,c=-59.2/L;
const at=(u,v)=>[108.2-a*u+c*v,340.3-c*u-a*v];
const front=1.28,back=14.52,ridge=7.9,rear=65.35,extension=77.12;
const plan=[[0,16.78],[extension,16.6],[extension,9.5],[68.84,9.5],
  [rear,9.5],[rear,front],[0,front],[0,back]].map(([u,v])=>at(u,v));

export function prepareWorkshop2800(b){
  if(b.i!==2800||b.zbgis||b.square||b.airborneRoof||b.ho?.length)return false;
  if(same(b.p,cadastral)&&b.use==='industrial')b.source2043=b.p;
  else if(!same(b.source2043,cadastral)||!same(b.p,plan))return false;
  b.p=plan.map(p=>[...p]);
  b.c=b.use='industrial';
  b.h=b.reviewedEave=4.4;
  b.surveyRidge=6.57;
  b.rise=2.17;
  b.rf={m:'gable',e:[at(0,front),at(0,back),at(rear,back),at(rear,front)]};
  b.calibrated=false;
  b.estimate={source:'scan',h:b.h};
  delete b.series;
  delete b.ringHeights;
  delete b.blockHeight;
  return true;
}

const paint=hex=>new Color('#'+hex).toArray();
const red=paint('df3844'),yellow=paint('f3b261'),metal=paint('37393e'),light=paint('e6e1d7');
const pearl=paint('bbb7ae'),grey=paint('787778'),peach=paint('cf9982'),sill=paint('baa495');
const up=[0,1,0];
function wall(f,base,top,holes,tint){
  const cells=holes.map(([x,w,b,t])=>({l:x-w/2,r:x+w/2,b,t}));
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-1.7,top,cells,tint);
  for(const [i,{l,r,b,t}] of cells.entries()){
    const [,,,,d,kind]=holes[i];
    f.side(l,b,t,-d,0,1,sill);
    f.side(r,b,t,-d,0,-1,sill);
    f.slab(l,r,b,-d,0,up,sill);
    f.slab(l,r,t,-d,0,[0,-1,0],pearl);
    if(kind==='gate'){
      f.face(l,r,b,t,-d,paint('70272b'));
      for(const x of [l,r])f.box(x-.06,x+.06,b,t,0,.03,grey);
      f.box(l-.06,r+.06,t,t+.1,0,.03,grey);
      continue;
    }
    const door=kind==='door',grille=kind==='grille';
    f.face(l,r,b,t,-d,undefined,'sashPane');
    const bar=(x,y,s,h)=>f.box(x,y,s,h,-d+.002,-d+.04,light);
    for(const x of [l,r-.069])bar(x,x+.069,b,t);
    for(const y of [b,t-.069])bar(l,r,y,y+.069);
    if(door){
      bar(l,r,2.44,2.53);
      bar(l+.47,l+.56,b,2.44);
      f.face(l+.069,l+.47,b+.069,1.21,-d+.024,light);
    }
    if(grille){
      bar((l+r)/2-.044,(l+r)/2+.044,b,t);
      for(let x=l+.07;x<r;x+=.19)f.box(x-.012,x+.012,b,t,.022,.042,metal);
      for(let j=1;j<=3;j++)f.box(l,r,b+(t-b)*j/4,b+(t-b)*j/4+.018,.025,.045,metal);
    }
    if(kind!=='rear'){
      for(const x of [l-.11,r])f.box(x,x+.11,b,t,0,.084,yellow);
      f.box(l-.11,r+.11,t,t+.11,0,.084,yellow);
      if(!door)f.box(l-.11,r+.11,b-.086,b,0,.095,yellow);
    }
  }
}

export function renderWorkshop2800(b,builder,base,key,rgb,grid){
  if(b.i!==2800||b.c!=='industrial'||!same(b.source2043,cadastral)||!same(b.p,plan)||
    b.h!==4.4||b.surveyRidge!==6.57||b.rf?.m!=='gable')return false;
  const f=i=>localFacade47(b,i,builder,base);
  const F=f(6),S=f(5),end=f(2),Y=b.h;
  // 2800_6, 1778491068.498934 and 1778491071.597008. Glazed entrance,
  // fanlight, three small inset lights and the projecting blade signs.
  wall(F,base,Y,[[2.96,.79,2.23,2.99,.16],[5.64,1.44,.27,3.16,.19,'door'],
    [7.4,.79,2.23,2.99,.16],[9.77,.79,2.23,2.99,.16]],red);
  F.face(0,4.92,-1.65,.59,.007,sill);
  F.face(6.36,F.L,-1.65,.59,.007,sill);
  F.box(4.57,6.69,3.38,3.44,0,.59,metal);
  F.box(0,F.L,3.37,3.4,.003,.026,grey);
  for(const [x,col] of [[7.4,yellow],[9.75,red]]){
    F.box(x-.035,x+.035,3.36,3.99,.01,.84,metal);
    F.box(x-.049,x+.049,3.4,3.96,.07,.8,col);
  }
  // 1778490665.849461, 1778490669.047472 and 1778490671.346041.
  // Stop the red paint where the wall disappears behind the low wing.
  const stations=[5.88,9.2,12.52,15.84];
  wall(S,base,Y,stations.map((u,j)=>[rear-u,1.56,1.45,2.99,[.19,.2,.24,.16][j],'grille']),pearl);
  let from=0;
  for(const u of stations){
    S.face(rear-u+.78,rear-from,-1.65,Y,.004,red);
    S.face(rear-u-.78,rear-u+.78,-1.65,1.45,.004,red);
    S.face(rear-u-.78,rear-u+.78,2.99,Y,.004,yellow);
    from=u+.78;
  }
  S.face(rear-20.65,rear-from,-1.65,Y,.004,red);
  for(const u of [0,20.65])S.face(rear-u-.93,rear-u,-1.65,Y,.009,yellow);
  // 1778490765.787268 and 1778490768.885340 show the return behind the
  // canopy. Preserve the offset gate and the single grille above the yard.
  wall(end,base,4.61,[[2.81,2.53,-.23,2.11,.1,'gate'],[6.1,1.76,2.23,3.75,.15,'rear']],peach);
  for(let x=5.28;x<6.97;x+=.19)end.box(x-.012,x+.012,2.23,3.75,.004,.03,metal);
  const R=f(4);
  R.face(0,R.L,-1.7,Y,0,pearl);
  const shed=f(3);
  shed.face(0,shed.L,-1.7,4.61,0,peach);
  f(1).face(0,f(1).L,-1.7,4.61,0,pearl);
  const far=f(0);
  far.face(0,far.L,-1.7,3.83,0,grey);
  far.face(far.L-11.78,far.L,3.83,4.61,0,pearl);
  const gate=f(7);
  gate.face(0,gate.L,-1.7,3.51,0,grey);
  gate.box(0,gate.L,3.51,3.83,0,.047,metal);
  gate.box(gate.L/2-.022,gate.L/2+.022,.2,3.51,0,.035,metal);

  const pt=(u,v,y)=>{const [x,z]=at(u,v);return [x,base+y,z];};
  const limit=u=>16.78-.18*u/extension;
  const sheet=(l,r,s,t,y,h,sloping=false)=>{
    const A=pt(l,s,y),B=pt(r,s,y),C=pt(r,sloping?t:limit(r),h),D=pt(l,sloping?t:limit(l),h);
    const width=Math.hypot(h-y,t-s),slope=(h-y)/width;
    const n=sloping?[-c*slope,(t-s)/width,a*slope]:up;
    builder.addQuad(key,A,B,C,D,[0,0],[(r-l)/4,0],[(r-l)/4,width/4],[0,width/4],n,rgb,true);
  };
  sheet(-.17,rear+.1,front-.32,ridge,4.295,6.57,true);
  sheet(-.17,rear+.1,ridge,back+.32,6.57,4.295,true);
  sheet(0,rear,back,16.78,3.83,3.83);
  sheet(rear,extension,9.5,16.6,4.61,4.61);
  const gable=(u,n,tint)=>builder.addTri('plasterClean',pt(u,front,Y),pt(u,back,Y),
    pt(u,ridge,6.57),[0,0],[3.3,0],[1.65,.54],n,tint);
  gable(0,F.n,red);
  gable(rear,R.n,pearl);
  F.side(F.L,3.83,Y,-rear,0,1,pearl);
  R.face(9.5-limit(rear),0,3.83,4.61,-.006,pearl);
  for(const v of [2.35,3.56,4.79,5.86,6.96,8.08]){
    const x=9.5-v;
    R.box(x-.043,x+.043,-.66,3.74,3.44,3.53,metal);
    grid?.addPolygon?.([R.at(x-.043,3.44),R.at(x-.043,3.53),R.at(x+.043,3.53),R.at(x+.043,3.44)]);
  }

  // The mapped rear projection is open below a 3.72 m soffit.
  R.box(0,R.L,3.72,3.84,0,3.5,grey);
  grid?.addCeiling?.([R.at(0,0),R.at(R.L,0),R.at(R.L,3.5),R.at(0,3.5)],base+3.72);
  // Editable face rs_2800_6 sits in this metal gantry above the gable.
  builder.antennaPass?.(true);
  for(const x of [3.58,5.61,7.63,9.66])F.box(x-.023,x+.023,4.13,6.83,-.01,.086,metal);
  for(const y of [4.51,6.07])F.box(3.55,9.69,y,y+.04,.031,.083,metal);
  F.box(3.48,9.76,6.83,6.91,-.02,.52,metal);
  builder.antennaPass?.(false);
  return true;
}

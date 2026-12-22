import {prepareSedliacka151,paintSedliacka151,sedliackaEntry151} from './sedliacka151.js';
import {paintNovomeskeho150,novomeskehoEntry150} from './novomeskeho150.js';
import {prepareKraskova149,paintKraskova149,entry149} from './kraskova149.js';
import {preparePair148,paintPair148,entry148,rear148} from './paired148.js';
import {localFacade47} from './retail47.js';

// Družstevná 841/16–18. Register the two ends of the long wall before
// placing the entrances. In SRF1 the corners on 2482_3 run from 1.66 to
// 37.88 m, on 2482_1 from −0.30 to 35.86 m. Three residential rows and
// a low cellar are distinct, including in the recesses behind the plaster.
const street=[[1.84,1.44],[5.60,1.52],[11.52,1.49],[15.22,1.46],[18.75,2.13],
  [22.19,1.47],[25.83,1.50],[32.12,1.53],[35.74,1.44]];
const court=[[2.49,2.10],[6.43,1.56],[10.61,1.54],[14.67,2.09],
  [22.72,2.08],[26.83,1.55],[31.07,1.51],[35.19,2.08]];
const piers=[8.61,28.87];
const warm=[.777,.624,.472],grey=[.454,.45,.438],stone=[.353,.353,.35],
  cream=[.766,.737,.69],frame=[.909,.899,.866],metal=[.242,.234,.226];

export function prepareApproaches147(models){
  for(const b of models){
    if(b.i===945){prepareSedliacka151(b);continue;}
    if(b.i===4863){prepareKraskova149(b);continue;}
    if(b.i===4798||b.i===4799){preparePair148(b);continue;}
    if(b.i!==2482||b.c!=='cinziak'||b.p.length!==4||b.h<10.62||b.h>14)continue;
    b.h=11.55;b.blockHeight=11.55;b.calibrated=false;
    b.series={...b.series,approach147:true,floors:3,pitch:2.98,sill:2.85,
      family:'Družstevná 841',entrances:piers.map(x=>({edge:3,x,confirmed:true})),
      edges:{...b.series?.edges,1:{windows:court,balconies:[]},
        3:{windows:street,balconies:[],surveyKey:'2482_3'}}};
  }
}

export function paintApproach147(b,i,source,L,H,stripe){
  if(b.sedliacka151)return paintSedliacka151(b,i,L,H,stripe);
  if(b.novomeskeho150)return paintNovomeskeho150(i,L,H,stripe);
  if(b.kraskova149)return paintKraskova149(i,L,H,stripe);
  if(b.pair148)return paintPair148(b,i,source,L,H,stripe);
  if(b.i!==2482)return;
  stripe(0,L,0,1.73,grey);
  stripe(0,L,1.73,1.89,stone);
  stripe(0,L,H-.49,H-.33,cream);
  const bays=source.map(c=>({...c,t:c.b+1.39,skol60:true,panes:c.r-c.l>1.82?3:2}));
  // Street view 2482_3 includes two pairs of small cellar lights.
  // Leave the tree-covered end and low areas behind the benches alone.
  const low=i===3?[[1.83,.91],[5.18,.43],[5.99,.43],[15.20,.95],
    [18.75,.95],[22.19,.95],[31.74,.44],[32.55,.44],[35.72,.92]]:[];
  for(const [j,[x,w]] of low.entries()){
    bays.push({axis:-1-j,row:-1,kind:'window',source:'survey',cellar:true,
      l:x-w/2,r:x+w/2,b:.69,t:1.13,balcony:false,deck:0,skol60:true,panes:1});
  }
  return {paint:warm,bays};
}

function light(f,x,w,b,t,d){
  const l=x-w/2,r=x+w/2;
  f.face(l,r,b,t,d+.015,frame);
  f.face(l+.064,r-.064,b+.064,t-.064,d+.024,undefined,'winGlassModern');
  f.box(x-.028,x+.028,b,t,d+.025,d+.066,frame);
  f.box(l-.046,r+.046,b-.044,b,d,d+.115,metal);
}

export function entry147(b,i,x,builder,base,dem,grid,addDoor){
  if(b.sedliacka151)return sedliackaEntry151(b,i,x,builder,base,dem,grid,addDoor);
  if(b.novomeskeho150)return novomeskehoEntry150(b,i,x,builder,base,dem,grid,addDoor);
  if(b.kraskova149)return entry149(b,i,x,builder,base,dem,grid,addDoor);
  if(b.pair148)return entry148(b,i,x,builder,base,dem,grid,addDoor);
  if(b.i!==2482||i!==3)return false;
  const f=localFacade47(b,i,builder,base);
  const ground=dem.surfaceAt(...f.at(x,.83))-base;
  // One short threshold. Pavement and threshold in the same pass
  // lie at +0.37 and +0.53. The trim widths are approximations.
  const step=ground+.16;
  f.box(x-1.08,x+1.08,ground-.29,step,-.015,.49,grey);
  grid.addPolygon([f.at(x-1.08,0),f.at(x-1.08,.49),f.at(x+1.08,.49),f.at(x+1.08,0)]);
  const [X,Z]=f.at(x,0);
  addDoor(X,base+step,Z,f.n[0],f.n[2],f.a,f.c,Math.atan2(-f.c,f.a),1.49,2.25);
  f.box(x-.033,x+.033,step+.07,step+2.25,.084,.144,frame);
  const cap=b.h+.32,d=.245;
  // The landing bays continue up to the parapet. The lower opaque
  // panel and projecting hood stand ahead of the two recessed lights.
  f.box(x-1.57,x+1.57,2.86,cap,-.04,d,cream);
  f.box(x-1.63,x+1.63,cap,cap+.07,-.04,d+.07,metal);
  f.box(x-1.24,x+1.24,2.92,3.98,d,.95,grey);
  f.box(x-1.26,x+1.26,4.99,5.13,d,1.08,cream);
  for(const side of [-1,1]){
    const u=x+side*1.19;
    f.box(u-.059,u+.059,3.98,4.99,d,.94,cream);
  }
  light(f,x,1.41,4.01,4.98,d);
  light(f,x,1.39,6.32,7.53,d);
  light(f,x,1.39,8.52,9.73,d);
  return true;
}

export function rear147(b,builder,base,grid){
  if(b.pair148)return rear148(b,builder,base);
  if(b.i!==2482)return;
  // Rear centre: the projecting bay is clear in SRF1. Its surface
  // material behind the two outer bands is not resolved.
  const f=localFacade47(b,1,builder,base),l=16.48,r=20.58,d=.61;
  f.box(l,r,-1,b.h+.31,-.025,d,cream);
  f.box(l-.05,r+.05,b.h+.31,b.h+.38,-.025,d+.08,metal);
  grid.addPolygon([f.at(l,0),f.at(l,d),f.at(r,d),f.at(r,0)]);
  for(const h of [4.23,7.16]){
    f.box(l+.09,r-.09,h,h+.14,d,1.28,cream);
    f.box(l+.14,r-.14,h+.14,h+1.13,1.15,1.23,grey);
  }
}

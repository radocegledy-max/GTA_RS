import earcut from 'earcut';
import {Color} from 'three';
import {perforatedWall} from './facadePlan.js';
import {localFacade47} from './retail47.js';
import {housePitch62} from './houseSections.js';

// BU references are retained on both entities. The plans below are
// independent render and collision meshes measured in registered SRF1.
// Matched front views 5759_2 and 5718_3, checked against GKÚ/NLC HRES.
// The flat-roofed detached outbuilding has a wide and narrow red door.
// 5718 is a registered individual residence: model the front garage
// at its own 3.92 m level. The rear wing is concealed from the street.
// Its original BU height is retained, not a measured facade height.
const models={
  5759:{ref:'3FE9B6FC-3A2F-4F41-94F7-6F6A017FFABC',h:2.515,
    ring:[[-661.9107,404.2709],[-655.1315,409.1795],[-650.992,403.4306],[-657.7712,398.522]],
    front:[[-650.32103276,403.15187807],[-658.33958851,397.66957957],
           [-662.53114386,403.81655211],[-654.510231,409.27854414]]},
  5718:{ref:'271911F4-814B-4F2C-AE00-CDEBEBEE2876',h:5.549,
    ring:[[-804.603,604.4558],[-797.0868,607.0905],[-796.1635,604.4339],[-787.3583,607.5288],
          [-785.2638,601.5479],[-797.0557,597.3978],[-801.5854,595.8183]],
    front:[[-787.46779781,607.47985861],[-785.20912316,601.90296794],
           [-791.00725921,599.52282119],[-793.02176038,605.27528241]]}
};
const paint=h=>new Color('#'+h).toArray();
const peach=paint('f3d4b8'),white=paint('e4dfe2'),steel=paint('737e92'),maroon=paint('a02631'),
  shadow=paint('70232a'),frame=paint('564c49'),cap=paint('6c6d73'),pane=paint('5f6670'),edge=paint('b9bac1');
function matches(b,m){
  return m&&b.zbgis===m.ref&&b.rf?.m==='flat'&&!b.ho?.length&&!b.west&&!b.airborneRoof&&
    b.p?.length===m.ring.length&&m.ring.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z);
}
export function prepareWestDoors86(list){
  for(const b of list){
    const m=models[b.i];
    if(!matches(b,m)||b.c!=='house'||b.h!==m.h||b.sectionEave||b.roof46||b.surveyWings)continue;
    b.westDoors86=true;
    if(b.i===5759){
      b.c='garage';
      b.w='plasterClean';
      b.h=3.03;
      b.surveyRidge=3.45;
      b.garageEntry=2;
      b.x='#f3d4b8';
      b.r='roofBitumen';
      b.estimate={source:'scan',h:b.h};
      b.calibrated=false;
    }
  }
}
function leaf(f,{l,r,b:s,t},red,large){
  const {box}=f;
  const col=red?shadow:edge;
  f.side(l,s,t,-.112,0,1,col);
  f.side(r,s,t,-.112,0,-1,col);
  f.slab(l,r,t,-.112,0,[0,-1,0],col);
  f.slab(l,r,s,-.112,.033,[0,1,0],cap);
  box(l-.02,r+.02,s,t,-.14,-.111,col);
  if(red){
    for(const u of [l,r])box(u-.032,u+.032,s,t,-.105,.036,shadow);
    box(l-.03,r+.03,t-.026,t+.046,-.104,.031,shadow);
    box(l+.024,r-.024,s+.041,t-.024,-.1,-.027,maroon);
    const mid=large?(l+r)/2:r-.185;
    if(large)box(mid-.012,mid+.012,s+.04,t-.029,-.028,-.013,shadow);
    box(mid-.13,mid-.023,s+.95,s+.989,-.026,.018,frame);
  }else{
    for(let n=0;n<6;n++){
      const lo=s+.032+(2.67-s)*n/6;
      box(l+.04,r-.04,lo,lo+(2.67-s)/6-.017,-.108,-.052,steel);
    }
    for(const y of [2.735,3.265]){
      f.face(l+.052,r-.052,y,y+.419,-.105,pane);
      for(let n=0;n<8;n++){
        const u=l+.052+(r-l-.104)*n/8;
        box(u,u+.02,y,y+.418,-.105,-.069,cap);
      }
    }
    for(const y of [2.678,3.159,3.689])box(l+.035,r-.035,y,y+.048,-.104,-.041,steel);
    for(const u of [l,r])box(u-.027,u+.027,s,t,-.08,.026,edge);
  }
}
// Join the measured threshold to the lower game ground. Blend to
// grade before the road, over the bright driveway on the street scan.
function apron(f,{l,r,b},red){
  const stops=red?[[.032,b],[.94,-.09]]:[[.032,b],[.77,.346],[1.94,-.08]];
  const tint=red?paint('968b7e'):paint('cbbeaf');
  const quad=(a,c,d,e,n)=>f.builder.addQuad('plasterClean',a,c,d,e,[0,0],[1,0],[1,1],[0,1],n,tint);
  for(let i=1;i<stops.length;i++){
    const [u,h]=stops[i-1],[v,t]=stops[i];
    const p=f.p(l-.09,h,u),q=f.p(r+.09,h,u),a=f.p(l-.09,t,v),c=f.p(r+.09,t,v);
    const k=(h-t)/(v-u),m=Math.hypot(1,k);
    quad(p,q,c,a,[-f.c*k/m,1/m,f.a*k/m]);
    for(const [x,y,sign] of [[p,a,-1],[q,c,1]]){
      const floor=([X,,Z])=>[X,f.base-.26,Z];
      quad(x,y,floor(y),floor(x),[sign*f.a,0,sign*f.c]);
    }
  }
}
function deck(p,y,builder,key){
  const idx=earcut(p.flat());
  const points=p.map(([x,z])=>[x,y,z]);
  for(let n=0;n<idx.length;n+=3)housePitch62(builder,key,undefined,points[idx[n]],points[idx[n+1]],points[idx[n+2]]);
}
export function renderWestDoors86(b,builder,grid){
  const m=models[b.i],red=b.i===5759;
  if(!b.westDoors86||!matches(b,m)||b.c!==(red?'garage':'house'))return false;
  const p=m.front.map(a=>a.slice());
  grid.addPolygon(p);
  const base=b.yg+.14+b.h-(red?3.03:m.h);
  const h=red?3.45:3.92,plaster=red?peach:white;
  const cuts=red?[{l:1.60,r:4.20,b:.11,t:2.41},{l:7.91,r:8.97,b:.11,t:2.24}]:
    [{l:1.684,r:4.231,b:.43,t:3.741}];
  for(let j=0;j<4;j++){
    if(!red&&j===2)continue;
    const f=localFacade47({p},j,builder,base);
    perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,h,j?[]:cuts,plaster);
    f.box(0,f.L,h-.072,h,-.048,.052,cap);
    if(j===0){
      f.base=base;
      for(const q of cuts){leaf(f,q,red,q.r-q.l>2);apron(f,q,red);}
      if(!red){
        f.box(.018,.087,.11,h-.08,0,.089,cap);
        f.box(f.L-.111,f.L-.036,.11,h-.08,0,.089,cap);
      }
    }
  }
  deck(p,base+h,builder,red?'roofBitumen':'roofFlatWhite');
  if(!red){
    const rear=[p[3],p[2],b.p[5],b.p[6],b.p[0],b.p[1],b.p[2]].map(a=>a.slice());
    grid.addPolygon(rear);
    const hi=m.h+.42;
    for(let j=0;j<rear.length;j++){
      const f=localFacade47({p:rear},j,builder,base);
      f.face(0,f.L,j?-3:h,hi,0,white);
      f.box(0,f.L,hi-.07,hi,-.022,.03,cap);
    }
    deck(rear,base+hi,builder,b.r);
  }
  return true;
}

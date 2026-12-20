import {Color} from 'three';
import records from '../data/okruzna121.json' with {type:'json'};
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

const [home,shed]=records;
const main=[[-1074.9,922.7],[-1084.5,917.8],[-1086.9,922.6],[-1076.6,928]];
const same=(p,ring)=>p.length===ring.length&&p.every(([x,z],i)=>Math.hypot(x-ring[i][0],z-ring[i][1])<.00001);
const copy=p=>p.map(q=>q.slice());

// Tomášová C 38/2 and 38/3: one BU, one continuous gable on the
// GKÚ/NLC orthophoto. Keep the original survey datum for SRF1. This
// is also called for the raw inventory in the cloud roof tests.
export function prepareOkruzna121(models){
  const b=models.find(q=>q.i===home.i);
  if(!b||b.c!=='house'||b.zbgis||b.square||b.west||b.ho?.length||
      b.roof46||b.sectionEave||b.h!==3.8||!same(b.p,home.old))return;
  const p=copy(home.p);
  Object.assign(b,{p,buFootprint:b.p,zbgis:home.ref,h:3.59,
    rf:{m:'hip',e:p},okruzna121:true,x:'#edcfc9'});
}

// C 36/2 has two BU records. Retain the house at 1478/98. Clip
// the ancillary footprint at its existing walls rather than
// placing two colliders on the same 4.38 square metres.
export function addOkruzna121(models,raw,dem){
  prepareOkruzna121(models);
  const old=models.find(q=>q.i===home.i);
  if(old?.okruzna121&&raw[home.i]&&same(old.p,home.p)){
    raw[home.i]={...raw[home.i],p:old.p,h:home.height,zbgis:home.ref};
  }
  const b=models.find(q=>q.i===1694);
  if(!b||!same(b.p,main)||b.c!=='house'||b.zbgis||b.ho?.length||
     raw.length!==shed.i||!raw[shed.i-1]||models.some(q=>q.i===shed.i||q.zbgis===shed.ref))return;
  const p=copy(shed.p),s=shed.section;
  const y0=Math.min(...p.map(a=>dem.heightAt(...a)));
  models.push({i:shed.i,p,c:'ancillary',f:[0,0,0,1,1,0,0],l:0,
    h:s.h,y0,yg:b.yg,sectionEave:s.h,roof46:s,rf:{m:'hip',e:p},
    w:'svHouse',x:'#ded1bd',r:'roofBrownTile',zbgis:shed.ref,
    use:shed.use,buFootprint:copy(shed.original),estimate:{h:s.h,source:'scan'},
    surveyRidge:s.crest,rise:s.crest-s.h,okruzna121:true});
  b.okruznaNeighbor121=true;
  raw[shed.i]={p,n:'',h:shed.height,t:shed.use,zbgis:shed.ref};
}

const paint=hex=>new Color('#'+hex).toArray();
const pale=paint('e1d6cb'),metal=paint('6c6d71'),frame=paint('ece8e6'),
  shadow=paint('9a8683'),pink=paint('edcfc9'),plinth=paint('938f92');

// The pink gable and side pair on 1690 are in scan-atlases 1690_1,
// 1690_2. The smaller second return is seen in run 49. No windows
// inferred across the hidden rear wall or on the party wall.
const openings={
  '1690_1':[[2.35,1.58,4.07,2.88,.43]],
  '1690_2':[[6.01,1.71,7.53,2.89,.34],[10.01,1.92,11.06,2.88,.14]],
  '1694_0':[[5.08,1.29,6.65,2.98,.49]]
};

function glazing(f,q){
  const {l,r,b,t,d}=q;
  f.side(l,b,t,-d,0,1,shadow);
  f.side(r,b,t,-d,0,-1,shadow);
  f.slab(l,r,t,-d,0,[0,-1,0],shadow);
  f.slab(l,r,b,-d,.048,[0,1,0],frame);
  f.face(l,r,b,t,-d-.014,frame);
  f.face(l+.052,r-.052,b+.064,t-.064,-d,undefined,'winGlassModern');
  const centre=(l+r)/2;
  f.box(centre-.036,centre+.036,b,t,-d,-d+.049,frame);
  f.box(l-.061,r+.061,b-.047,b,-.034,.083,plinth);
}

export function okruznaWall121(b,i,builder,base,walls){
  if(!walls||b.sectionEave!==b.h)return false;
  const neighbour=b.i===1694&&b.okruznaNeighbor121&&b.h===3.15&&same(b.p,main);
  if(neighbour&&i===3){
    // Compact unit to the right of the front window in 1694_3.
    // The existing surround and timber mullion still render below.
    const f=localFacade47(b,i,builder,base);
    f.box(4.43,5.19,2.34,2.88,0,.26,frame);
    for(let n=0;n<8;n++)f.box(4.49,4.91,2.39+n*.052,2.415+n*.052,.26,.273,metal);
    return false;
  }
  if(neighbour){
    if(i>1)return false;
  }else if(!b.okruzna121||!(b.i===home.i ? b.cloudRoof90&&same(b.p,home.p) :
            b.i===shed.i&&b.roof46?.crest===shed.section.crest&&same(b.p,shed.p)))return false;
  const f=localFacade47(b,i,builder,base);
  const cells=(openings[b.i+'_'+i]??[]).map(([l,b,r,t,d])=>({l,b,r,t,d}));
  const tint=b.i===home.i?pink:pale;
  walls[i]={tint,street:false,exposed:!neighbour&&!(b.f[i]&1)};
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,b.h,cells,tint);
  cells.forEach(q=>glazing(f,q));
  if(!(b.f[i]&1))f.face(0,f.L,-3,.41,.007,plinth);
  if(b.i===shed.i&&i===0){
    // One small dark panel in the registered colour cloud. Its depth
    // is unresolved, so keep it flush with the plaster.
    f.face(1.34,2.57,1.85,3.01,.009,metal);
    f.face(1.92,1.99,1.85,3.01,.018,frame);
  }
  return true;
}

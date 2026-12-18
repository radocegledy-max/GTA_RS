import records from '../data/houses-bu60.json' with {type:'json'};
import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// GKÚ Bratislava, ZBGIS/INSPIRE Buildings (CC BY 4.0), projected to city XZ.
// Preserve all vertices and source IDs. The source features, parcel outlines
// and parcel-linked owner records remain untouched. Refit the two pitched
// roofs with their registered SRF1 returns in the original street datum.
const matches=(p,q)=>p.length===q.length&&p.every(([x,z],i)=>Math.hypot(x-q[i][0],z-q[i][1])<.001);
export function prepareHousesBu60(models,raw,dem){
  for(const b of models){
    const r=records[b.i];
    if(!r||b.c!=='house'||b.zbgis||b.ho?.length||b.sectionEave||b.roof46||
       b.square||b.west||!matches(b.p,r.old))continue;
    const p=r.p.map(a=>a.slice());
    const levels=p.map(([x,z])=>dem.heightAt(x,z));
    const section=r.section;
    const yg=section?r.datum-.14:levels.reduce((a,t)=>a+t,0)/levels.length;
    const y0=Math.min(...levels);
    // 1946 is an ancillary building under tree cover. Only the BU envelope
    // and 3 m height can be resolved. The flat cap is an approximation.
    const h=section?r.h:r.h-(yg-y0);
    Object.assign(b,{p,f:r.f.slice(),yg,y0,h,buFootprint:b.p,zbgis:r.key,
      rf:{m:section?'hip':'flat',e:p},estimate:{source:section?'scan':'bu',h,ref:r.key},
      calibrated:!section,surveyRidge:section?.crest??h+.08,housesBu60:true});
    if(section){
      b.roof46=section;
      b.sectionEave=h;
      b.rise=section.crest-h;
    }else{
      b.r='roofFlatWhite';
      b.use='ancillary';
      delete b.rise;
    }
    if(b.i===4272)b.sectionWindows={3:[h,openings,null,'photo+SRF1',[...p[3],...p[4]]]};
    if(raw[b.i])raw[b.i]={...raw[b.i],p,h,zbgis:r.key,buFootprint:raw[b.i].buFootprint??raw[b.i].p};
  }
}

// Cukrovarská 86/38. Retain the three measured openings, cellar vent and
// separate wicket of 4272_3. Origin of the BU edge moved 2.615 m along
// the former frontage. The side gate stands outside the house perimeter.
const openings=[[2.925,1.78,3.965,3.46],[4.815,1.78,5.765,3.69],[6.705,1.78,7.715,3.46]];
const paint=c=>new Color('#'+c).toArray();
const pale=paint('ece8db'),stone=paint('c8b7a4'),steel=paint('a39b92'),shadow=paint('695b54');
export function renderBuFront60(b,i,builder,base,walls,grid){
  if(!b.housesBu60||b.i!==4272||i!==3||!walls||b.h!==records[4272].h||
     (b.f?.[i]&1)||!matches(b.p,records[4272].p))return false;
  const f=localFacade47(b,i,builder,base),{box,L}=f;
  const plaster=paint('dcc4aa');
  const cuts=openings.map(([l,b,r,t])=>({l,b,r,t}));
  perforatedWall(builder,f.at(0,0),[f.a,f.c],f.n,L,base,-3,b.h,cuts,plaster);
  walls[i]={exposed:true,street:false,tint:plaster};
  for(const {l,r,b,t} of cuts){
    f.side(l,b,t,-.16,0,1,stone);
    f.side(r,b,t,-.16,0,-1,stone);
    f.slab(l,r,t,-.16,0,[0,-1,0],stone);
    box(l,r,b,t,-.18,-.16,pale);
    f.face(l+.052,r-.052,b+.052,t-.052,-.155,undefined,'winGlassModern');
    box(l-.19,r+.19,b-.115,b,-.16,.14,stone);
    box(l-.136,l,b,t,.002,.044,stone);
    box(r,r+.136,b,t,.002,.044,stone);
    box(l-.136,r+.136,t,t+.119,.002,.058,stone);
    box(l+.02,r-.02,t-.55,t-.49,-.148,.01,shadow);
    box(l-.21,r+.21,t+.121,t+.207,.01,.123,pale);
  }
  box(1.42,L-.015,1.61,1.71,.002,.081,stone);
  box(7.05,7.34,.55,.87,.001,.031,shadow);
  for(const u of [7.09,7.16,7.23,7.30])box(u,u+.02,.55,.87,.032,.066,steel);
  box(-2.54,.795,.12,2.54,.008,.075,steel);
  box(.795,1.375,.12,2.54,.008,.077,shadow);
  for(let j=0;j<30;j++)box(-2.515+j*.11,-2.487+j*.11,.15,2.53,.075,.089,pale);
  for(const u of [-2.525,-1.435,-.335,.795,1.355])box(u-.024,u+.024,-.23,2.56,.021,.111,shadow);
  grid.addPolygon([f.at(-2.55,.12),f.at(1.38,.12),f.at(1.38,0),f.at(-2.55,0)]);
  return true;
}

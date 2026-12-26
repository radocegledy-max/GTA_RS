import {Color} from 'three';
import {drawSection} from './industrialRoofs.js';
import {inset,localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';
import {depotFaces63,depotTint63,depotPanels63} from './depot63.js';
import {depotCoat74,depotEaves74,depotFaces74,depotPale74,depotWindow74} from './houses74.js';

// C-KN Rimavská Sobota 2830/15. The parcel includes the two BU end
// pieces 5798 and 5809. The third, FF5E9FA8..., lacks a height in BU.
// Use the six cadastral corners as the outer perimeter. The position
// of the internal splits is approximate, projected from the BU returns.
// The source polygons remain available separately for comparison.
const id=6535,ref='FF5E9FA8-3A47-4F4A-9270-6FDF24964AA7';
const outline=[[-1799.05,-569.77],[-1828.72,-544.31],[-1860.65,-581.74],
  [-1834.03,-604.59],[-1826.11,-595.31],[-1823.07,-597.91]];
const mix=(p,q,t)=>p.map((x,i)=>x+t*(q[i]-x));
const height=y=>Math.round(y*1000)/1000;

export function addYardDepot50(models,raw,dem){
  if(raw.length<id||raw[id]&&raw[id].zbgis!==ref)return;
  const left=models.find(b=>b.i===5798),right=models.find(b=>b.i===5809);
  if(!left||!right||models.some(b=>b.i===id))return;
  const [a,b,c,d,e,f]=outline;
  const g=mix(a,b,3.90/39.096),h=mix(g,e,7.2/37),j=mix(a,f,7.2/37);
  const k=mix(g,e,31.25/37),l=mix(a,f,31.25/37);
  const hall={i:id,l:0,c:'industrial',w:'industrialWall',x:'#cacace'};
  for(const [model,p,flags] of [
    [left,[h,g,a,j],[1,0,0,1]],
    [right,[e,k,l,f],[1,1,0,0]],
    [hall,[g,h,j,l,k,e,d,c,b],[1,1,0,1,1,0,0,0,0]]
  ]){
    const y=p.map(([x,z])=>dem.heightAt(x,z));
    const yg=height(y.reduce((a,b)=>a+b)/y.length);
    // Keep absolute roof levels equal across the two return walls,
    // despite the metre of fall across the yard.
    const bottom=model===hall?6.03:6.37,peak=model===hall?8.23:6.37;
    const h=height(bottom-yg-.14),surveyRidge=height(peak-yg-.14);
    if(model.p)model.buFootprint??=model.p;
    Object.assign(model,{p,f:flags,yg,y0:Math.min(...y),h,rf:{m:'flat'},r:'roofFlatWhite',
      calibrated:false,surveyRidge,rise:height(peak-bottom),estimate:{source:'scan',h},yardDepot50:true});
    raw[model.i]={...raw[model.i],p,...(model===hall?{t:'industrial',h,n:'',zbgis:ref}:{
      buFootprint:raw[model.i].buFootprint??raw[model.i].p})};
  }
  models.push(hall);
}

// SRF1 returns along the north gable, absolute y=6.37, 8.23, 6.03.
// The long ridge axis, offset from the middle, also appears on the
// GKÚ/NLC orthophoto. The two small footprints have a level metal cap.
export function renderDepotRoof50(b,builder,top,key,rgb){
  if(!b.yardDepot50)return false;
  const points=b.i===id?[[0,6.37],[3.98,6.37],[22.87,8.23],[39.16,6.03]]:[[0,6.37],[4,6.37]];
  return drawSection(b,builder,top,key,rgb,{angle:139.3669,points});
}

const row=(xs,w,b,t)=>xs.map(x=>[x-w/2,x+w/2,b,t]);
const light=new Color('#cac8c1').toArray(),dark=new Color('#686873').toArray();
const steel=new Color('#666b74').toArray();
// Window rows measured in the laser pass. No added branding or painted
// windows on the obscured flanks. The large bay is modeled closed since
// the scan shows no interior circulation or clear path through the hall.
const faces={
  '6535_6':[
    ...row([7.24,8.32,9.44,10.45,11.55,12.62,13.69,14.74],.87,4.19,5.58),
    ...row([19.75,20.78,21.85,22.94],.86,3.22,4.55),
    ...row([25.72,26.86,27.98],.86,3.12,4.41),
    [9.58,15.38,null,3.53,'gate']],
  '6535_5':row([1.62,2.63,3.65,7.59,8.58,9.56],.86,3.77,4.69),
  '5798_2':row([1.94,4.52],2.08,4.14,5.24),
  '5809_2':row([1.31,4.03],2.04,4.14,5.24)
};
export function renderDepot50(b,i,builder,base,dem){
  if(!b.yardDepot50)return false;
  if(b.f[i]&1)return true;
  const f=localFacade47(b,i,builder,base),{x,z,a,c,n,L}=f;
  const key=b.i+'_'+i;
  const openings=(depotFaces74(key)??depotFaces63(key)??faces[key]??[]).map(([l,r,bottom,t,kind,lights])=>({
    l,r,b:(bottom??dem.surfaceAt(...f.at((l+r)*.5,0))-.03)-base,t:t-base,kind,lights
  }));
  perforatedWall(builder,[x,z],[a,c],n,L,base,-3,b.h,openings,depotTint63(key)??light);
  depotCoat74(f,key,openings,-3,b.h);
  depotEaves74(f,key,base);
  for(const q of [...depotPanels63(key),...depotPale74(key)])f.face(q.l,Math.min(q.r,L),q.b-base,Math.min(q.t-base,b.h),.03,q.rgb);
  for(const s of openings){
    if(s.kind==='strip74'){depotWindow74(f,s);continue;}
    inset(f,s,b.i);
    if(s.kind==='gate'){
      f.face(s.l,s.r,s.b,s.t,-.107,steel);
      for(let y=s.b+.44;y<s.t-.03;y+=.44)f.face(s.l,s.r,y,y+.018,-.095,dark);
    }
  }
  return true;
}

import {walkPlan150} from './sobotkaWalk150.js';
import {courtPlan141} from './sobotkaCourt141.js';
import {drivePlan138} from './sobotkaDrive138.js';
import {manorPlan} from './sobotkaManor.js';
import west from '../data/sobotka.json' with {type:'json'};
import {OROL_ID,orolRaw} from './ciernyOrol.js';
import {prepareSobotkaHomes} from './sobotkaHomes.js';

// Preserve IDs shared by photos, parcels, editor overrides, Blender and the
// audit. Build on the same terrain field as cars and pedestrians. Heights
// where available are applied later in useMeasuredHeights from rs-bu.
export function addSobotka(models,raw,dem){
  if(!dem.west)return;
  if(raw.length===OROL_ID)raw.push(orolRaw);
  const known=new Set(models.map(b=>b.i));
  for(const source of west){
    const plan=walkPlan150(courtPlan141(drivePlan138(manorPlan(source))));
    const {i,c,p,f,ho,levels,deck}=plan;
    const house=c==='house',garage=c==='garage';
    const grade=p.map(q=>dem.heightAt(...q));
    const y0=Math.min(...grade);
    const entry=plan.garageEntry;
    let yg=grade.reduce((a,b)=>a+b)/grade.length;
    if(Number.isInteger(entry)) {
      const a=p[entry],b=p[(entry+1)%p.length];
      yg=dem.heightAt((a[0]+b[0])/2,(a[1]+b[1])/2);
    }
    // SRF1 measures absolute roof elevation. The flat garage cap is 8 cm
    // above the eave, and the street mesh is 14 cm above the DEM.
    const surveyed=garage && Number.isFinite(plan.roofY);
    // A traced roof can establish the footprint without providing a
    // measured elevation. Keep such models uncalibrated in the audit.
    const proxy=Number.isFinite(plan.proxyEave);
    const h=surveyed?plan.roofY-yg-.14-.08:proxy?plan.proxyEave:
      garage?2.55:levels?levels*2.88+.48:house?3.68:c==='industrial'?5.4:4.1;
    raw[i]??={p,t:c,h,n:plan.n??'',...((i===6242||i===6285||i===6141)&&plan.buFootprint?{buFootprint:plan.buFootprint}:{})};
    if(known.has(i))continue;
    const rf=house ? deck ? {m:'mansard',e:p,d:1.16,k:deck.map(ring=>[ring,[]])}
      : {m:'hip',e:p} : {m:'flat'};
    models.push({i,c,p,f,ho,y0,yg,h,l:levels||0,rf,w:house?'svHouse':proxy?'industrialWall':'plasterClean',
      ...(plan.buFootprint?{buFootprint:plan.buFootprint}:{}),
      ...(surveyed?{garageEntry:entry,estimate:{source:'scan',h}}:{}),
      ...(Number.isInteger(plan.inferredGate)?{garageEntry:plan.inferredGate,gateCounts:{[plan.inferredGate]:1}}:{}),
      ...(plan.gateCounts?{garageEntries:Object.keys(plan.gateCounts).map(Number),gateCounts:plan.gateCounts}:{}),
      r:house||proxy?plan.r:'roofBitumen',x:house?'#eadfcf':'#cccac3',west:plan.ref});
  }
  prepareSobotkaHomes(models,dem);
}

// v54: plans that sit beside the building seen by the state airborne scan
// (DMP 1.0 / DMR 5.0, ÚGKK SR) and by the 2024 orthophoto. Each entry of
// footprint-shifts54.json was measured on that one building: both sources
// had to agree, the building had to stand alone and the shift had to be at
// least 1.5 m. The whole plan is translated; its shape, the order of the
// corners and therefore every edge index stay as they were, so everything
// keyed by building id and edge (walls, openings, roofs, aprons) follows.
// Must run on the raw plans, before anything is derived from them.
import data from '../data/footprint-shifts54.json' with {type:'json'};

export const footprintShifts54=data.shifts;

const cm=v=>Math.round(v*100)/100;
function moved(v,dx,dz){
  if(!Array.isArray(v))return v;
  if(v.length===2&&typeof v[0]==='number'&&typeof v[1]==='number')return [cm(v[0]+dx),cm(v[1]+dz)];
  return v.map(e=>moved(e,dx,dz));
}

export function applyFootprintShifts54(models,dem){
  let n=0;
  for(const b of models){
    const s=data.shifts[b.i];
    if(!s||!b.p?.length||b.footprintShift54)continue;
    const [dx,dz]=s.d,old=b.p;
    b.p=moved(old,dx,dz);
    // Eave and inner rings of the stored roof are absolute as well.
    if(b.rf?.e||b.rf?.k){
      b.rf={...b.rf};
      if(b.rf.e)b.rf.e=moved(b.rf.e,dx,dz);
      if(b.rf.k)b.rf.k=moved(b.rf.k,dx,dz);
    }
    // Ground levels were read under the old plan.
    if(dem&&Number.isFinite(b.yg)&&Number.isFinite(b.y0)){
      const was=old.map(([x,z])=>dem.heightAt(x,z)),now=b.p.map(([x,z])=>dem.heightAt(x,z));
      b.yg+=now.reduce((t,h,i)=>t+h-was[i],0)/now.length;
      b.y0=Math.min(b.y0+Math.min(...now)-Math.min(...was),b.yg);
    }
    b.footprintShift54=[dx,dz];
    n++;
  }
  return n;
}

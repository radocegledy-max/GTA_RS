// v63: the depot by the bridge on Cukrovarská (6535 with the end pieces
// 5798 and 5809). depot63.json holds what the 2026 ground scan and the
// wall cut-outs show on these very walls: the anthracite cladding, the
// true places of the openings of the north-west gable and its pale panel.
// Nothing here changes the plan or the heights of yardDepot50.js.
import {Color} from 'three';
import data from '../data/depot63.json' with {type:'json'};

const rgb=hex=>new Color(hex).toArray();
const wall=rgb(data.wall.hex),dark=new Set(data.wall.edges);

export const depotTint63=key=>dark.has(key)?wall:null;

// Same rows as `faces` of yardDepot50.js: [left,right,bottom,top,kind],
// absolute heights, a gate standing on the ground.
export function depotFaces63(key){
  const q=data.faces[key];
  if(!q)return null;
  return [
    ...q.rows.flatMap(({xs,w,b,t})=>xs.map(x=>[x-w/2,x+w/2,b,t])),
    ...q.gates.map(([l,r,t])=>[l,r,null,t,'gate'])
  ];
}

export const depotPanels63=key=>(data.panels[key]??[]).map(q=>({...q,rgb:rgb(q.hex)}));

// Wall crowns and ridge back at the absolute levels the building was
// modelled with and the 2026 scan confirms. Run after the ground and roof
// corrections: those keep heights above the street, so the lowered ground
// had lowered the roof, and the pre-rebuild airborne scan had cut 5798 down.
export function useDepot63(models){
  let count=0;
  for(const b of models){
    const q=b.yardDepot50&&data.levels?.[b.i];
    if(!q||!Number.isFinite(b.yg))continue;
    const round=y=>Math.round(y*1000)/1000;
    b.h=round(q.eave-b.yg-.14);
    b.surveyRidge=round(q.ridge-b.yg-.14);
    b.rise=round(q.ridge-q.eave);
    b.estimate={source:'scan',h:b.h};
    count++;
  }
  return count;
}

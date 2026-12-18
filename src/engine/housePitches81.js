import sections from '../data/house-pitches81.json' with {type:'json'};
import {roofBox} from './rimava.js';

// Registered SRF1 returns, run 31, checked against GKÚ/NLC Ortofoto HRES.
// Kubányho 346/1 and adjoining wing. One continuous hip and crossing
// ridges clipped separately at the cadastral line. From [-105.2,-599.5]
// at 31°, the east pitch is 13.84-.71u, south 11.12-.71v and north
// 10.40+.71v. Datum 6.47, 8 cm above the second model's local ground.
// West pitch and the hidden portions of the cross-ridges are estimates.
//
// Behind K. Mikszátha 47. At the footprint vertex mean and 48°, the
// exposed valley follows max(.1u+.601v+8.824,-.663u+.216v+14.123).
// 8.49 m is the upper visible edge. Return slopes across the unscanned
// part are approximate. No extrapolation above that edge.
function matches(b,s){
  return s&&b.c==='house'&&!b.zbgis&&!b.square&&!b.west&&!b.ho?.length&&!b.airborneRoof&&
    b.p?.length===s.edges&&b.p.every(([x,z],i)=>s.ring[i][0]===x&&s.ring[i][1]===z);
}
export function prepareHousePitches81(models){
  for(const b of models){
    const s=sections[b.i];
    if(!matches(b,s)||b.h!==s.previous||b.sectionEave||b.roof46||b.ringHeights||
       b.roofMesh44||b.roofMesh45||b.rf?.m!=='mansard')continue;
    // The survey polygons were rounded separately to 10 cm. A single
    // vertex overlaps 5002 by 4.59 cm. Project its model copy onto the
    // shared edge so the two roof skins cannot fight for the same depth.
    if(s.edge)b.p=b.p.map((p,j)=>j===1?s.edge.slice():p);
    b.h=s.h;
    b.calibrated=false;
    b.estimate={source:'scan',h:b.h};
    b.sectionEave=s.h;
    b.rf={m:'hip',e:b.p};
    b.surveyRidge=s.crest;
    b.rise=s.crest-s.h;
    b.roof46=s;
    if(b.i===4440)b.r='roofSlate';
  }
}

// Two raised fittings on the Kubányho ridge. 15 and 28 returns from
// run 31. The cap gauges, shaft section and colours are approximate.
export function kubanyhoStacks81(b,builder,top){
  if(b.i!==5002||!matches(b,sections[5002])||b.roof46!==sections[5002]||b.sectionEave!==sections[5002].h)return;
  const frame={x:-105.2,z:-599.5,dx:Math.cos(31*Math.PI/180),dz:Math.sin(31*Math.PI/180)};
  const box=(u,v,w,d,h,k,col,key='anthraciteMetal')=>
    roofBox(builder,frame,u,v,top+h-b.sectionEave,top+k-b.sectionEave,w,d,key,col);
  const slate=[.19,.20,.21],zinc=[.44,.45,.46],stone=[.35,.31,.29];
  box(-.34,1.19,.58,.41,9.78,11.10,stone,'plasterClean');
  box(-.34,1.19,.69,.54,11.10,11.21,slate);
  box(2.51,.39,.86,.61,9.99,12.29,stone,'plasterClean');
  box(2.51,.39,1.02,.76,12.29,12.43,slate);
  box(2.51,.39,.224,.16,12.415,13.29,zinc);
}

// v54: stožiare verejného osvetlenia overené leteckým lidarom a ortofotom 2024
// (src/data/street-lamps54.json, položka na stožiar s meraním). Kde overený
// stožiar je, nahrádza pravidlové lampy v okruhu replaceRadius; inde ostáva
// pôvodné pravidlo pozdĺž obrubníkov.
import data from '../data/street-lamps54.json' with {type:'json'};

const RULE_HEIGHT=7.6;

// rule: [[x, z, rot], ...] z uniqueLamps(); vracia [[x, z, rot, výška], ...]
export function streetLamps54(rule,survey=data){
  const r2=survey.replaceRadius**2,out=[];
  for(const lamp of rule){
    const [x,z]=lamp;
    if(survey.lamps.some(d=>(d.x-x)**2+(d.z-z)**2<r2))continue;
    if(survey.ruleDrop.some(d=>(d[0]-x)**2+(d[1]-z)**2<2.25))continue;
    out.push([x,z,lamp[2],RULE_HEIGHT]);
  }
  for(const d of survey.lamps)out.push([d.x,d.z,d.r,d.h]);
  return out;
}
export const lampHeight54=RULE_HEIGHT;

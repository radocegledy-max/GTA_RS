import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Sobôtka 4846. The survey includes two vertically and laterally displaced
// passes. Their four window recesses match after aligning each to the
// corner and eave. Both passes have uninterrupted cladding near u=17.4.
// The gable has one tall opening, two thin vertical returns and a smaller
// opening on the right. Neither a passage nor the material can be proven.
const paint=x=>new Color('#'+x).toArray();
const pale=paint('b9b4bb'),trim=paint('666779'),metal=paint('767685');
const ring=[[-2170.04,-731.29],[-2160.79,-739.12],[-2176.98,-758.35],[-2186.23,-750.52]];

export function sobotka4846(b,i,builder,base,dem){
  if(b.i!==6092||b.c!=='industrial'||!b.sobotkaWork||b.h!==6.2||b.rise!==1.98||
     (i!==1&&i!==2)||b.p.length!==4||!ring.every(([x,z],k)=>x===b.p[k][0]&&z===b.p[k][1]))return false;
  const f=localFacade47(b,i,builder,base),{box,face}=f;
  const bays=i===1 ? [[2.03,3.83,.27],[6.88,8.56,.26],[11.68,13.43,.255],[21.28,23.01,.245]]
    .map(([l,r,d])=>({l,r,b:3.91,t:4.78,d})) : [
    {l:1.69,r:5.86,b:dem.surfaceAt(...f.at(3.77,0))-base-.06,t:4.64,d:.23,gate:true},
    {l:7.96,r:9.43,b:4.14,t:5.24,d:.19}
  ];
  perforatedWall(builder,f.at(0,0),[f.a,f.c],f.n,f.L,base,-2,b.h,bays,pale);
  for(const {l,r,b:s,t,d,gate} of bays){
    f.side(l,s,t,-d,0,1,pale);
    f.side(r,s,t,-d,0,-1,pale);
    f.slab(l,r,s,-d,0,[0,1,0],trim);
    f.slab(l,r,t,-d,0,[0,-1,0],pale);
    face(l,r,s,t,-d,trim);
    face(l+.065,r-.065,s+.065,t-.065,.008-d,undefined,'winGlassModern');
    if(gate){
      // Each post has a vertical run of returns spanning at least 2.2 m.
      // Keep the bottom closed behind them, retaining the original collider.
      for(const post of [2.96,4.37])box(post-.057,post+.057,s,t,.012-d,.073-d,metal);
    }
  }
  return true;
}

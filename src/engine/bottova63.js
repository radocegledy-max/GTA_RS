import {Color} from 'three';
import sections from '../data/house-sections.json' with {type:'json'};
import bottova from '../data/bottova63.json' with {type:'json'};
import bakulinyho from '../data/bakulinyho67.json' with {type:'json'};
import {localFacade47} from './retail47.js';

// Bottova 816/2. Keep the original survey product intact. Runs 15 and
// 16 show the same three-sided clerestory at different road datums.
// The pavement at the door was +.38 / −.74, the game surface is −.06.
// Bring both sections to a common street plane before fitting the roof.
// XGRIDS 1778490524.737317, 1778490548.522504, 1776946896.527303.
export const houseSections63={...sections,2141:bottova,3023:bakulinyho};
const colour=x=>new Color('#'+x).toArray();
const orange=colour('e7a65a'),cream=colour('f0ebe1'),iron=colour('623b34');
const brown=colour('844a38'),grey=colour('46434b');

function clerestory(f,centre,width){
  const {face,box,L}=f;
  const l=centre-width/2,r=centre+width/2,s=6.82,t=7.49;
  face(0,l,6.66,7.72,0,orange);
  face(r,L,6.66,7.72,0,orange);
  face(l,r,6.66,s,0,orange);
  face(l,r,t,7.72,0,orange);
  // Window returns meet the glass itself. No image sits in the reveal.
  f.side(l,s,t,-.081,0,1,cream);
  f.side(r,s,t,-.081,0,-1,cream);
  f.slab(l,r,s,-.081,0,[0,1,0],cream);
  f.slab(l,r,t,-.081,0,[0,-1,0],cream);
  box(l-.03,r+.03,s-.01,t+.01,-.106,-.08,cream);
  face(l+.065,r-.065,s+.064,t-.064,-.077,undefined,'winGlassModern');
  box(centre-.034,centre+.034,s+.026,t-.026,-.074,.015,cream);
  box(l-.056,r+.056,s-.044,s+.008,-.055,.084,cream);
  box(0,L,6.63,6.688,0,.074,brown);
  box(0,L,7.624,7.72,0,.093,iron);
}

export function bottovaDetails63(b,builder,base,v,walls){
  if(b.i!==2141||b.c!=='house'||b.h!==5.35||b.surveyRidge!==9.98||
    b.p.length!==9||b.zbgis||b.ho?.length||b.p.some(([x,z],i)=>
      Math.hypot(x-v[i][0],z-v[i][2])>.001))return;
  for(const i of [2,3,4])if(walls?.[i])walls[i].tint=orange;
  const plan=v.slice(11,15).map(([x,,z])=>[x,z]);
  const parts=[[1.66,1.22],[1.14,1.27],[2.12,1.34]];
  for(let i=0;i<3;i++)clerestory(localFacade47({p:plan},i,builder,base),...parts[i]);
  // The upper walls taper into the adjacent main roof at either end.
  for(const [a,d,c] of [[9,11,15],[10,14,18]]){
    const dx=v[d][0]-v[a][0],dz=v[d][2]-v[a][2],L=Math.hypot(dx,dz);
    const sign=a===9?-1:1;
    builder.addTri('plasterClean',v[a],v[d],v[c],[0,0],[1,0],[1,1],
      [-sign*dz/L,0,sign*dx/L],orange);
  }
  // 56 points above 10.22 m locate the chimney. The small metal terminal
  // is present in both frames from the south. The cap thickness is inferred.
  const f=localFacade47(b,4,builder,base);
  f.box(2.12,2.77,9.12,10.38,-6.27,-5.80,cream);
  f.box(2.07,2.82,10.38,10.45,-6.32,-5.75,grey);
  f.box(2.29,2.46,10.45,10.82,-6.15,-5.99,brown);
  f.box(4.136,4.244,5.34,5.43,0,.129,iron);
}

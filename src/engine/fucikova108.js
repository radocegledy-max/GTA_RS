import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';
import {roofBox} from './rimava.js';

// Fučíkova 790/5 and 793/11. Keep the existing aperture survey. The
// lower lights and colour breaks can be read in the rectified street
// photographs. The upper panes on 793/11 are above the photo crops.
// Each reveal there is measured against plaster just below its sill.
// Rail sections and colours in shadow are estimates.
const colour=hex=>new Color('#'+hex).toArray();
const white=colour('ede9e8'),pink=colour('f9b9ba'),red=colour('e36f65'),
  wall=colour('ddcfd2'),reveal=colour('a69799'),stone=colour('ada3a2'),
  iron=colour('514e68'),rim=colour('d9d4cf');
const rows={
  // Recess in metres and number of lights, ordered as in sectionWindows.
  '2920_0':[[.21,1],[.21,1],[.19,2],[.25,2]],
  '2920_10':[[.28,2]],
  '2946_6':[[.42,2],[.32,3]],
  '2946_8':[[.54,2],[.35,2]],
  '2946_10':[[.47,2],[.35,3]],
};
function light(f,{l,b,r,t},[depth,count]){
  const d=-depth;
  f.side(l,b,t,d,0,1,reveal);
  f.side(r,b,t,d,0,-1,reveal);
  f.slab(l,r,t,d,0,[0,-1,0],reveal);
  f.slab(l,r,b,d,0,[0,1,0],white);
  f.face(l,r,b,t,d-.015,white);
  for(let col=0;col<count;col++){
    const a=l+(r-l)*col/count,c=l+(r-l)*(col+1)/count;
    f.face(a+.045,c-.045,b+.057,t-.057,d,undefined,'winGlassModern');
    if(col)f.box(a-.043,a+.043,b,t,d-.01,d+.055,white);
  }
  f.box(l-.036,r+.036,b-.049,b,-.035,.069,stone);
}
function bands(f,cells,edge){
  const {face,L}=f;
  if(edge===10){
    face(.42,1.81,1.6,2.13,.006,pink);
    return;
  }
  // Red plinth runs past both basement openings. Three pink panels
  // stop under the pale upper band. The two window axes stay white.
  const [a,c]=cells;
  face(0,L,-3,a.b,.006,red);
  face(0,L,a.t,1.454,.006,red);
  for(const [l,r] of [[0,a.l],[a.r,c.l],[c.r,L]])face(l,r,a.b,a.t,.006,red);
  for(const [l,r] of [[0,1.52],[3.93,5.63],[8.10,L]]){
    face(l,r,1.60,2.24,.006,pink);
    face(l,r,2.44,4.14,.006,pink);
  }
}
function frontRim(builder,base){
  // Continuous front edge above the two set-backs, from the 37 degree
  // local frame in run 44. There are no separate gutters on the jogs.
  const a=37*Math.PI/180,frame={x:159.7,z:125.30833,dx:Math.cos(a),dz:Math.sin(a)};
  roofBox(builder,frame,4.83,-2.36,base+8.37,base+8.597,1.32,15.82,'plasterClean',rim);
  roofBox(builder,frame,5.48,-2.36,base+8.34,base+8.39,.075,15.84,'anthraciteMetal',iron);
}
export function fucikova108(b,i,builder,base,walls){
  const plan=rows[b.i+'_'+i],spec=b.sectionWindows?.[i];
  const no5=b.i===2920,h=no5?5.21:8.29;
  if(!plan||!spec||spec[0]!==h||spec[1].length!==plan.length||spec[2]!=null||
     b.c!=='house'||b.zbgis||b.square||b.west||b.ho?.length||b.airborneRoof||
     !walls||b.h!==h||b.sectionEave!==h||b.rf?.m!=='hip'||
     b.roof46?.crest!==(no5?9.3476:8.5989)||b.p.length!==12||
     b.p[0][0] !== (no5?134.4:161.9)||(b.f?.[i]&1)||
     !b.p.every(([x,z])=>b.roof46.v.some(([u,v])=>Math.hypot(u-x,v-z)<.00001)))return false;
  const f=localFacade47(b,i,builder,base);
  const cells=spec[1].map(([l,b,r,t])=>({l,b,r,t}));
  if(cells.some(c=>c.l<0||c.r>f.L||c.t>=h))return false;
  const tint=no5?white:wall;
  walls[i]={tint,street:false,exposed:no5};
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,h,cells,tint);
  cells.forEach((c,j)=>light(f,c,plan[j]));
  if(no5)bands(f,cells,i);
  else{
    f.face(0,f.L,-3,.34,.007,stone);
    if(i===8){
      // Narrow dark strip to the right of the lower light. The photo
      // and the colour cloud only show it up to the ground floor head.
      f.box(5.465,5.575,.06,3.43,.004,.098,iron);
      f.box(5.365,5.67,3.27,3.47,.003,.13,iron);
      frontRim(builder,base);
    }
  }
  return true;
}

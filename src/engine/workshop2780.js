import {Color} from 'three';
import {drawSection} from './industrialRoofs.js';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// XGRIDS 1776946590.617701, 1776946592.716394 and 1776946594.215461.
// The gate row continues the lower wing of #2792. SRF1 places the
// rear wall at v=-18.88 and Ortofotomozaika SR (GKÚ Bratislava, NLC)
// shows the two internal corners. Leave the cadastral ring untouched.
const L=Math.hypot(26.3,15.1),ux=-26.3/L,uz=-15.1/L;
const u=([x,z])=>(x-241)*ux+(z-393.2)*uz;
const at=(s,d)=>[241+ux*s-uz*d,393.2+uz*s+ux*d];
const cut=(p,q,t)=>p.map((x,i)=>x+(q[i]-x)*(t-u(p))/(u(q)-u(p)));
function outline({p}){
  return [p[0],p[1],p[2],p[3],cut(p[3],p[4],16.2),at(16.2,-18.88),at(3.86,-18.88),
    cut(p[5],p[6],3.86),p[6],p[7],p[8]];
}
export const section2780={angle:Math.atan2(-ux,uz)*180/Math.PI,
  points:[[0,4.68],[9.4,6.26],[9.4,7.04],[9.63,7.04],[18.88,5.22]]};
export function roofWorkshop2780(b,builder,base,key,rgb){
  return drawSection({...b,p:outline(b)},builder,base+b.h,key,rgb,section2780);
}
const colour=hex=>new Color('#'+hex).toArray();
const wall=colour('d8d6d3'),grey=colour('968e92'),metal=colour('49484d'),dark=colour('27272c');
function front(b,builder,base){
  const f=localFacade47(b,0,builder,base);
  const gates=[[4.89,7.98,.70],[9.17,12.30,.71],[13.39,16.49,.72],[18.06,20.98,.71],[22.46,25.39,.70]]
    .map(([l,r,d])=>({l,r,d,b:-.6,t:3.71}));
  const doors=[{l:2.31,r:3.45,d:.16,b:-.6,t:3.27},{l:3.86,r:4.71,d:.18,b:-.6,t:3.27}];
  // A parked vehicle masks the bottom of the last opening. Only put
  // its visible, dark upper part into the model, with no guessed door.
  const cells=[...gates,...doors,{l:27.78,r:29.44,d:.17,b:2.85,t:4.23}];
  perforatedWall(builder,[f.x,f.z],[ux,uz],f.n,f.L,base,-3,b.h,cells,wall);
  for(const {l,r,b,t,d} of cells){
    f.side(l,b,t,-d,0,1,grey);f.side(r,b,t,-d,0,-1,grey);
    f.slab(l,r,b,-d,0,[0,1,0],grey);f.slab(l,r,t,-d,0,[0,-1,0],grey);
    f.face(l,r,b,t,-d,dark);
    f.box(l-.03,l+.025,b,t,.003,.054,grey);
    f.box(r-.025,r+.03,b,t,.003,.054,grey);
    f.box(l-.03,r+.03,t,t+.06,.003,.055,grey);
  }
  f.box(0,f.L,4.72,5.29,-.15,.39,wall);
  f.box(0,f.L,4.62,4.72,.002,.41,metal);
  f.box(12.86,13.01,-.36,4.68,.005,.14,metal);
}
export function workshop2780(b,builder,grid){
  if(b.i!==2780||!b.commercial45||b.h!==4.68||b.p.length!==9||
      b.p[0][0]!==241||b.p[0][1]!==393.2||b.p[1][0]!==214.7||b.p[1][1]!==378.1)return false;
  const p=outline(b),base=b.yg+.14;
  grid.addPolygon(p);
  front(b,builder,base);
  for(let i=1;i<p.length;i++){
    const f=localFacade47({p},i,builder,base);
    f.face(0,f.L,-3,b.h,0,wall);
  }
  return roofWorkshop2780(b,builder,base,b.r);
}

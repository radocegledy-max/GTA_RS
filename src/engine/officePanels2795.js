import {PlaneGeometry} from 'three';
import {officeDepths2795} from './photoGeometry.js';

// Pixel bounds on 2795_3.jpg. The wide property banner rises slightly
// to the right. Keep the signs on individual panes independently editable.
// [label, left, right, top left, bottom left, top right, bottom right].
const bounds=[
  ['Minibike',492,640,281,345,281,346],
  ['Honda',641,789,283,346,283,346],
  ['Stihl',791,882,290,343,289,342],
  ['Záhradná technika',888,1244,288,348,288,348],
  ['Štvorkolky',1252,1398,281,344,281,344],
  ['Výklad vľavo',1105,1178,399,440,398,439],
  ['Tipos',1209,1289,383,442,383,442],
  ['Autoškola',1432,1757,92,292,94,293],
  ['Nad oknami v strede',2113,2255,152,211,151,211],
  ['Halo reality',2297,2714,62,442,48,438],
  ['Prepíšeme.sk',2991,3349,154,206,153,206],
  ['Hutný sklad',3471,3616,38,235,38,233],
  ['Lidl',3644,3793,38,235,38,233],
  ['Prízemie vpravo',3477,3584,336,377,335,375]
];
const length=Math.hypot(92.3,51.7),tx=-92.3/length,tz=-51.7/length;
const knots=[0,...officeDepths2795.map((_,i)=>5+10*i),length];
const depths=[officeDepths2795[0],...officeDepths2795,officeDepths2795.at(-1)];
const depth=u=>{
  const j=knots.findIndex(x=>x>=u);
  if(j<0)return depths.at(-1);
  if(!j)return depths[0];
  return depths[j-1]+(depths[j]-depths[j-1])*(u-knots[j-1])/(knots[j]-knots[j-1]);
};
const centre=([,l,r])=>(l+r)*length/(2*3809);
// b.yg + .14 minus DemField.heightAt at each panel.
const baseOffsets=[-.092153,-.088478,-.085967,-.082503,-.047201,-.081716,-.064418,
  .010824,.121664,.174948,.404454,.443035,.45408,.441876];
const normalGap=.016;
export const officePanels2795=bounds.map((q,i)=>{
  const [label,l,r,t,b,s,a]=q,u=centre(q),v=depth(u)+normalGap;
  const x=92.1+tx*u-tz*v,z=330.2+tz*u+tx*v;
  return {id:'rs_2795_3_'+(i+1),label:'Mlynská pri Bille · '+label,
    x,z,yOff:baseOffsets[i]+13.02-(t+b+s+a)*.0255/4,rotY:Math.atan2(-tz,tx),
    w:(r-l)*length/3809,h:(b+a-t-s)*.0255/2,viewX:x-tz*17,viewZ:z+tx*17,
    gable:true,builtin:true,enabled:true,mode:'text',title:'',subtitle:'',bg:'#f3ede9',
    fg:'#151515',glow:false,imageData:'',url:''};
});
const areas=new Map(officePanels2795.map((s,i)=>[s.id,bounds[i]]));
export const officePanel=id=>areas.has(id);

// Keep each artwork flush to both sides of a change in measured wall
// depth. Split at every fitted edge the panel crosses, with continuous UV.
export function officeArtwork(id,w,h){
  const q=areas.get(id),[,,,top,bottom,rightTop,rightBottom]=q;
  const mid=centre(q),left=mid-w/2,right=mid+w/2;
  const intervals=[left,...knots.filter(u=>u>left&&u<right),right];
  const geometry=new PlaneGeometry(w,h,intervals.length-1,1);
  const {position,uv}=geometry.attributes;
  const avg=(top+bottom+rightTop+rightBottom)/4;
  const sy=2*h/(bottom+rightBottom-top-rightTop);
  for(let i=0;i<intervals.length;i++){
    const u=intervals[i],frac=(u-left)/w;
    for(const j of [0,1]){
      const row=j?bottom+(rightBottom-bottom)*frac:top+(rightTop-top)*frac;
      const k=i+j*intervals.length;
      position.setXYZ(k,u-mid,(avg-row)*sy,depth(u)-depth(mid));
      uv.setXY(k,frac,1-j);
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

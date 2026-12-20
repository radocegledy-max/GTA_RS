import {Color} from 'three';
import {perforatedWall} from './facadePlan.js';
import {localFacade47} from './retail47.js';

// Extents read from individual camera projections, in the unscaled original
// atlas frame. The edges are not interchangeable. Do not copy gates or
// strip lights around the corner or to the opposite face of a building.
const pane=(l,r,b,t,cols=2,rows=1,trim='deded7')=>({l,r,b,t,cols,rows,trim});
const door=(l,r,t,paint,roller=false)=>({l,r,t,paint,roller});
const grille=(l,r,b,t)=>pane(l,r,b,t,6,4,'414447');
const paint=h=>new Color('#'+h).toArray();
const faces={
 '1043_0':['e4cdc1',pane(.63,1.10,.61,2.01,1,3)],
 '1043_1':['e8d0c3',pane(.47,2.44,1.31,2.52,2,1,'864b3a')],
 '1043_2':['e6cdc0',pane(3.13,4.89,1.29,2.53)],
 '1122_13':['e2bb8a',...[4.18,5.08,5.96].map(l=>pane(l,l+.68,4.56,5.51,1,1,'784831'))],
 '2024_0':['a9a09a',pane(.08,1.34,.81,3.47,1),pane(2.05,5.62,.01,3.48,5,3,'4d3935'),
   pane(7.14,9.42,.78,3.3,6,5,'49433c'),pane(11.71,14.01,.78,3.3,6,5,'49433c')],
 '2803_1':['e3d1ba',grille(1.34,2.96,1.21,3.5),grille(4.65,5.44,1.21,3.49),
   grille(5.79,6.65,2.04,3.49),door(5.79,6.65,2.01,'736766'),grille(8.47,10.02,1.21,3.5)],
 // 1776945887.955116. Three high openings around one taller grille.
 '2803_8':['d9c08d',pane(.96,2.03,2.47,2.99,1,1,'522b27'),grille(4.58,6.03,1.03,2.92),
   pane(9.33,10.4,2.46,2.97,1,1,'522b27'),pane(13.29,14.35,2.47,2.99,1,1,'522b27')],
 '2803_13':['c2b197',...[1.54,4.62,7.68].map(l=>grille(l,l+1.93,1.49,2.66))],
 '4096_5':['b4c6a5',pane(.22,4.92,3.0,4.86,4)],
 '4102_1':['c7c4c0',...[1.05,4.34,7.58].map(l=>pane(l,l+2.09,1.4,3.3,8,2,'464953'))],
 '4188_5':['bcc9d5',grille(1.06,2.23,2.76,3.57),grille(5.08,6.23,2.76,3.57),
   door(4.34,6.99,2.45,'9d2026')],
 '4196_5':['b6cadd',pane(.08,17.74,2.51,4.27,20,3,'818889')],
 '4196_9':['dae1e2',pane(.08,4.92,2.53,4.23,6,3,'818889')],
 '4197_11':['f1eee8',...[5.89,7.01,8.06,9.08,10.12,11.06].map(l=>pane(l,l+.55,2.61,3.17,1)),
   ...[12.95,17.25].map(l=>pane(l,l+2.1,1.65,3.15)),
   ...[6.28,9.56,12.95,17.25].map(l=>pane(l,l+2.1,4.83,6.31))],
 '4212_3':['45464b',door(6.71,9.44,3.1,'9e9c94',true),pane(11.64,13.23,1.65,3.19,2,2),
   door(20.37,24.22,3.19,'a8abb1',true)],
 '4263_3':['466584',door(4.13,8.39,3.75,'622b28')],
 '4638_1':['e4e0e0',pane(1.71,2.78,1.86,2.18,1,1,'67544a'),door(1.71,2.78,1.82,'62574e'),
   pane(5.2,6.31,.91,2.25,1),...[1.7,5.15].map(l=>pane(l,l+1.11,4.56,5.64,1,3,'4d4e52'))],
 '4638_9':['dfdbda',pane(.51,2.25,.84,2.69,2),pane(3.31,4.55,.84,2.69,1)],
 '5026_3':['ccc2ae',door(6.84,7.69,2.71,'5c7883'),pane(.58,1.18,1.46,3.03,1)],
 '5070_5':['a7a5a2',door(.07,3.11,4.42,'68696b',true)],
 '5070_6':['ded6c9',grille(2.14,3.63,2.61,3.95)],
 '5577_0':['ededeb',pane(1.32,2.48,1.31,2.32,2),pane(2.8,3.51,.05,2.15,1),
   pane(3.69,5.1,.04,2.34,2,1,'3e4649')],
 '5583_3':['d6dadb',door(4.31,7.39,3.01,'938f88',true),door(9.4,12.42,3.01,'a9a8a2',true),
   pane(13.95,14.96,1.41,3.01,2,5,'424748')],
 '5593_10':['eeede7',...[1.95,7.97,13.99,26.10,32.13,38.17].map(l=>pane(l,l+3.75,2.79,5.23,3,1,'4e4746')),
   pane(19.65,21.21,2.79,5.23,1,4),pane(22.36,24.25,2.79,5.23,1,4)]
};
export const workshopKeys47=Object.keys(faces);
export function renderWorkshop47(b,i,builder,base,dem){
  if(b.c!=='industrial'||b.f?.[i]&1)return false;
  const key=b.i+'_'+i,plan=faces[key];
  if(!plan)return false;
  const f=localFacade47(b,i,builder,base),{x,z,a,c,n,L}=f;
  const cells=plan.slice(1).map(s=>{
    const ground=dem.surfaceAt(...f.at((s.l+s.r)/2,0))-base;
    return {...s,b:s.b??ground-.04,t:Math.min(b.h-.045,s.t),r:Math.min(s.r,L-.035)};
  }).filter(s=>s.t>s.b+.05&&s.r>s.l+.1);
  perforatedWall(builder,[x,z],[a,c],n,L,base,-3,b.h,cells,paint(plan[0]));
  const reveal=paint('656666'),edge=paint('343b3c'),metal=paint('a39c90');
  for(const s of cells){
    const {l,r,b:y,t,cols,rows}=s,d=-.164;
    f.side(l,y,t,d,0,1,reveal);f.side(r,y,t,d,0,-1,reveal);
    f.slab(l,r,y,d,0,[0,1,0],metal);f.slab(l,r,t,d,0,[0,-1,0],reveal);
    if(s.paint){
      const tint=paint(s.paint);
      f.face(l,r,y,t,d,tint);
      if(s.roller){
        const step=(t-y)/Math.max(3,Math.round((t-y)/.38));
        for(let v=y+step;v<t-.03;v+=step)f.face(l,r,v,v+.025,d+.014,reveal);
      }else{
        const mid=(l+r)/2;
        if(r-l>1.3)f.box(mid-.019,mid+.019,y,t,d,d+.041,edge);
        f.box(mid+.068,mid+.23,y+.93,y+.982,d,d+.124,metal);
      }
    }else{
      const trim=paint(s.trim),g=cols>5?.016:.031;
      f.face(l,r,y,t,d,paint('3b4b55'),'sashPane');
      for(let j=0;j<=cols;j++){
        const u=l+g+j*(r-l-2*g)/cols;
        f.box(u-g,u+g,y,t,d,d+.044,trim);
      }
      for(let j=0;j<=rows;j++){
        const u=y+g+j*(t-y-2*g)/rows;
        f.box(l,r,u-g,u+g,d+.036,d+.051,trim);
      }
    }
  }
  if(key==='4188_5')f.box(2.94,3.51,1.13,1.91,0,.094,paint('a62d31'));
  if(key==='4196_5'||key==='4196_9')f.box(0,L,2.41,2.5,0,.093,metal);
  if(key==='5583_3')f.box(0,L,3.73,3.99,0,.08,paint('295087'));
  return true;
}

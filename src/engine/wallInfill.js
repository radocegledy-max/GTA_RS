// Windows for walls that no survey reached and that were left bare.
// Each wall repeats the rows, sizes and spacing found on the measured
// walls of the same building; `scripts/wall_infill.py` writes the list.
import {owns76} from './facades76.js';
import infill from '../data/wall-infill.json' with {type:'json'};
import {noInfill53} from './facades53.js';
import {noInfill60} from './gymnasium60.js';
import {fit68} from './windowFits68.js';

export const hasInfill=b=>infill[b.i]!=null;

export function wallInfill(b,dem,glass,frame,sill,wide=false) {
  const walls=infill[b.i];
  if(!walls)return 0;
  let made=0;
  for(const [wi,[x0,z0,tx,tz,nx,nz,cells]] of walls.entries()){
    // v53: this wall is pictured without windows (facades53.json).
    if(noInfill53(b.i,x0,z0)||noInfill60(b,x0,z0))continue;
    const rot=Math.atan2(nx,nz);
    for(const [ci,[u,y,w,h]] of cells.entries()){
      // v68: onto the wall as it is drawn today, or left out where there is none.
      const fit=fit68('infill',b.i,wi,ci);
      if(fit===null)continue;
      const x=x0+tx*u+nx*(fit??0),z=z0+tz*u+nz*(fit??0),cy=b.yg+y;
      if(owns76(b,x,z))continue;
      // A window never sinks into a bank and stays under the eaves.
      if(cy-h/2<dem.surfaceAt(x+nx*.4,z+nz*.4)+.35||y+h/2>b.h-.2)continue;
      const at=(pool,du,dv,out,sx,sy,sz)=>pool.pushBox(x+tx*du+nx*out,cy+dv,z+tz*du+nz*out,sx,sy,sz,rot);
      const fw=Math.min(wide?.1:.06,w*.09,h*.09);
      at(typeof glass==='function'?glass(y):glass,0,0,.022,w-.02,h-.02,.03);
      for(const s of [-1,1]){
        at(frame,s*(w-fw)/2,0,.03,fw,h,.07);
        at(frame,0,s*(h-fw)/2,.03,w,fw,.07);
      }
      if(w>1.2)at(frame,0,0,.03,.045,h-.02,.06);
      at(sill,0,-h/2-.03,.05,w+.12,.05,.14);
      made++;
    }
  }
  return made;
}

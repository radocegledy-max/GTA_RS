// v55: windows and doors for walls that earlier rounds left bare.
// wall-openings55.json holds one entry per wall, never a rule for a whole
// class of buildings. `src` says where the entry comes from:
//   "zamerané"  – read from a ground photograph or the ground scan of
//                 this very wall (the note names the picture),
//   "odvodené"  – rows, sizes and spacing of the measured walls of the
//                 same building, repeated on a wall no survey reached.
// A wall is found by its first corner and length, so an entry for a plan
// that has moved since is skipped instead of floating in the air.
import {owns76} from './facades76.js';
import data from '../data/wall-openings55.json' with {type:'json'};
import {fit68} from './windowFits68.js';

export const openings55=id=>data.walls[id]??null;

function locate(p,w){
  const n=p.length,[ax,az]=w.a;
  for(let i=0;i<n;i++){
    const [x0,z0]=p[i],[x1,z1]=p[(i+1)%n];
    if(Math.hypot(x0-ax,z0-az)>.25)continue;
    const L=Math.hypot(x1-x0,z1-z0);
    if(Math.abs(L-w.L)>.4)continue;
    let area=0;
    for(let j=0;j<n;j++)area+=p[j][0]*p[(j+1)%n][1]-p[(j+1)%n][0]*p[j][1];
    const s=area>0?1:-1,tx=(x1-x0)/L,tz=(z1-z0)/L;
    return {x0,z0,tx,tz,nx:s*tz,nz:-s*tx,L};
  }
  return null;
}

export function wallOpenings55(b,dem,glass,frame,sill,addDoor){
  const walls=data.walls[b.i];
  if(!walls||!b.p||b.yg==null||!(b.h>0))return 0;
  let made=0;
  for(const [wi,w] of walls.entries()){
    const f=locate(b.p,w);
    if(!f)continue;
    const {x0,z0,tx,tz,nx,nz}=f,rot=Math.atan2(nx,nz);
    for(const [ci,[u,y,ww,h]] of (w.win??[]).entries()){
      // v68: onto the wall as it is drawn today, or left out where there is none.
      const fit=fit68('openings55',b.i,wi,ci);
      if(fit===null)continue;
      const x=x0+tx*u+nx*(fit??0),z=z0+tz*u+nz*(fit??0),cy=b.yg+y;
      if(owns76(b,x,z))continue;
      // Never below the ground in front of the wall or above the eaves.
      if(cy-h/2<dem.surfaceAt(x+nx*.4,z+nz*.4)+.3||y+h/2>b.h-.15)continue;
      const at=(pool,du,dv,out,sx,sy,sz)=>pool.pushBox(x+tx*du+nx*out,cy+dv,z+tz*du+nz*out,sx,sy,sz,rot);
      const fw=Math.min(.06,ww*.09,h*.09);
      at(glass,0,0,.022,ww-.02,h-.02,.03);
      for(const s of [-1,1]){
        at(frame,s*(ww-fw)/2,0,.03,fw,h,.07);
        at(frame,0,s*(h-fw)/2,.03,ww,fw,.07);
      }
      if(ww>1.2)at(frame,0,0,.03,.045,h-.02,.06);
      at(sill,0,-h/2-.03,.05,ww+.12,.05,.14);
      made++;
    }
    for(const [u,dw,dh] of w.door??[]){
      const x=x0+tx*u,z=z0+tz*u;
      if(owns76(b,x,z))continue;
      const ground=dem.surfaceAt(x+nx*.5,z+nz*.5);
      if(b.yg+b.h-ground<dh+.2)continue;
      // The leaf faces out of the wall; its long side runs along it.
      addDoor(x,ground,z,nx,nz,-nz,nx,rot,dw,dh);
      made++;
    }
  }
  return made;
}

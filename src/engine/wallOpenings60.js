// v60: windows and doors read from the detailed wall cut-outs of the ground
// panoramas (48–64 px/m). wall-openings60.json holds one entry per wall and
// nothing in it is a rule for a class of buildings: every rectangle was
// measured on the picture of that very wall and checked by eye.
//   win  [u, v, width, height]            centre, metres from corner `a` and above `y0`
//   door [u, width, height, sill, kind]   kind: '' | 'steps' | 'landing' | 'canopy' | 'recess' | 'gate'
//        'steps' draws the flight seen on the picture; 'landing' is a raised door
//        whose porch and stairs the game already has.
// Entries with only `nodoor` / `blind` record walls that were looked at and
// have no door / no opening at all; they draw nothing.
// A wall is found by its two corners lying on one edge of the plan, so an
// entry for a plan that has moved since is skipped instead of floating in the air.
import {owns76} from './facades76.js';
import data from '../data/wall-openings60.json' with {type:'json'};

export const openings60=id=>data.walls[id]??null;

// Walls of a part cut from a house (index 1e6+house*100+k) are also offered
// to the whole house: where the game draws the house in one piece the part's
// wall is a stretch of one of its edges.
const ofHouse=new Map();
for(const [id,list] of Object.entries(data.walls))if(+id>=1e6){
  const h=Math.floor((+id-1e6)/100);
  ofHouse.set(h,[...(ofHouse.get(h)??[]),...list]);
}

const off=(px,pz,x0,z0,x1,z1)=>{
  const dx=x1-x0,dz=z1-z0,t=Math.max(0,Math.min(1,((px-x0)*dx+(pz-z0)*dz)/(dx*dx+dz*dz)));
  return Math.hypot(px-x0-t*dx,pz-z0-t*dz);
};

// The edge of the plan that carries the wall a→b: both corners lie on it.
export function locate60(p,w){
  const n=p.length,[ax,az]=w.a,[bx,bz]=w.b;
  let area=0;
  for(let j=0;j<n;j++)area+=p[j][0]*p[(j+1)%n][1]-p[(j+1)%n][0]*p[j][1];
  const s=area>0?1:-1;
  for(let i=0;i<n;i++){
    const [x0,z0]=p[i],[x1,z1]=p[(i+1)%n],L=Math.hypot(x1-x0,z1-z0);
    if(L<.5||off(ax,az,x0,z0,x1,z1)>.3||off(bx,bz,x0,z0,x1,z1)>.3)continue;
    const ex=(x1-x0)/L,ez=(z1-z0)/L;
    return {x0:ax,z0:az,tx:(bx-ax)/w.L,tz:(bz-az)/w.L,nx:s*ez,nz:-s*ex,L:w.L};
  }
  return null;
}

export function wallOpenings60(b,dem,glass,frame,sill,trim,gate,addDoor){
  const walls=data.walls[b.i]??(b.i<1e6?ofHouse.get(b.i):null);
  if(!walls||!b.p||b.yg==null||!(b.h>0))return 0;
  let made=0;
  for(const w of walls){
    if(!w.win&&!w.door)continue;
    const f=locate60(b.p,w);
    if(!f)continue;
    const {x0,z0,tx,tz,nx,nz}=f,rot=Math.atan2(nx,nz),top=b.yg+b.h;
    for(const [u,v,ww,h] of w.win??[]){
      const x=x0+tx*u,z=z0+tz*u,cy=w.y0+v;
      if(owns76(b,x,z))continue;
      // Never below the ground in front of the wall or above the eaves.
      if(cy-h/2<dem.surfaceAt(x+nx*.4,z+nz*.4)+.25||cy+h/2>top-.1)continue;
      const at=(pool,du,dv,out,sx,sy,sz)=>pool.pushBox(x+tx*du+nx*out,cy+dv,z+tz*du+nz*out,sx,sy,sz,rot);
      const fw=Math.min(.06,ww*.09,h*.09);
      at(glass,0,0,.022,ww-.02,h-.02,.03);
      for(const s of [-1,1]){
        at(frame,s*(ww-fw)/2,0,.03,fw,h,.07);
        at(frame,0,s*(h-fw)/2,.03,ww,fw,.07);
      }
      // One mullion per ~1.1 m of width, as far as the picture shows panes.
      const panes=Math.max(1,Math.round(ww/1.1));
      for(let i=1;i<panes;i++)at(frame,-ww/2+ww*i/panes,0,.03,.045,h-.02,.06);
      at(sill,0,-h/2-.03,.05,ww+.12,.05,.14);
      made++;
    }
    for(const [u,dw,dh,sillH,kind] of w.door??[]){
      const x=x0+tx*u,z=z0+tz*u;
      if(owns76(b,x,z))continue;
      const ground=dem.surfaceAt(x+nx*.6,z+nz*.6);
      const raised=sillH>.25,base=raised?Math.max(w.y0+sillH,ground+.2):ground;
      if(top-base<dh+.15)continue;
      if(kind==='gate')gate.pushBox(x+nx*.045,base+dh/2,z+nz*.045,dw,dh,.10,rot);
      else addDoor(x,base,z,nx,nz,-nz,nx,rot,dw,dh);
      if(raised&&kind==='steps'){
        // Landing and one flight straight out of the wall down to the ground.
        const rise=base-ground,n=Math.max(1,Math.round(rise/.17)),run=.28,sw=dw+.5;
        trim.pushBox(x+nx*.45,base-.06,z+nz*.45,sw,.12,.9,rot);
        for(let i=1;i<n;i++){
          const y=base-rise*i/n,d=.9+run*(i-.5);
          trim.pushBox(x+nx*d,(y+ground)/2,z+nz*d,sw,Math.max(.05,y-ground),run,rot);
        }
      }
      if(kind==='canopy')trim.pushBox(x+nx*.5,base+dh+.32,z+nz*.5,dw+.7,.1,1.0,rot);
      made++;
    }
  }
  return made;
}

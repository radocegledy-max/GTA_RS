// Orthogonal sections of the T-shaped station roofs and wash bays. In the
// survey frame U follows the pump rows, V goes from the shop to the street.
// Support columns are inside the slab, not at the perimeter vertices.
import {roofBox} from './rimava.js';

const stations = {
  4225:{angle:122.528, width:23.29, join:14.25, end:23.2, deck:5.48, crest:7.45,
    axes:[5.14,12.1,19.1], posts:[16.84,20.54], left:8.1,right:15.86, trim:[.56,.032,.031]},
  // There is no ground return under 5433. Relative heights follow the
  // matching 4234 canopy, not the 2–3 m offset of this scan pass.
  5433:{angle:-67.56155, width:26.76, join:5.94, end:17.65, deck:6.42, crest:7.21,
    axes:[7.94,15.14,22.26], posts:[9.61,13.4], left:9.4,right:25.6, trim:[.92,.59,.041]},
  4230:{angle:-86.43847,width:24.14,end:6.68,deck:4.71,crest:4.71,
    walls:[[.23,.18],[5.58,.18],[12.16,3.14],[18.74,.18],[23.79,.18]]},
  4236:{angle:19.20397, width:18.78,end:6.79,deck:4.71,crest:4.71,
    walls:[[.25,.18],[5.19,.18],[11.68,3.2],[18.26,.18]]},
  4234:{angle:95.641, width:24.41, join:6.14, end:17.65, deck:6.42, crest:7.21,
    axes:[2.87,13.21,20.6], posts:[9.61,12.8], left:12.18,right:22.49, trim:[.92,.59,.041]}
};

export function prepareStations(models){
  for(const b of models){
    const s=stations[b.i];
    if(!s||b.c!=='canopy')continue;
    b.h=s.deck;
    b.surveyRidge=s.crest;
    b.rise=s.crest-s.deck;
    b.estimate={source:b.i===5433?'model':'scan',h:s.deck};
  }
}

export function renderStation(b,builder,dem,grid){
  const s=stations[b.i];
  if(!s||b.c!=='canopy'||!b.surveyRidge)return false;
  const a=s.angle*Math.PI/180,dx=Math.cos(a),dz=Math.sin(a);
  const x0=Math.min(...b.p.map(([x,z])=>x*dx+z*dz));
  const z0=Math.min(...b.p.map(([x,z])=>x*dz-z*dx));
  const f={x:x0*dx+z0*dz,z:x0*dz-z0*dx,dx,dz};
  const base=b.y0+b.h-s.deck;
  const point=(u,v,h)=>[f.x+dx*u+dz*v,base+h,f.z+dz*u-dx*v];
  function box(u,v,lo,hi,w,d,key,colour){
    roofBox(builder,f,u,-v,base+lo,base+hi,w,d,key,colour);
  }
  function collider(u,v,w,d) {
    grid.addPolygon([[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{
      const [x,,z]=point(u+i*w/2,v+j*d/2,0);
      return [x,z];
    }));
  }
  if(s.walls){
    // Full-height vertical returns separate the wash lanes. The
    // narrower closed interval at the centre houses equipment.
    const v=s.end/2;
    box(s.width/2,v,4.02,4.51,s.width,s.end,'anthraciteMetal');
    box(s.width/2,v,4.51,4.71,s.width+.06,s.end+.06,'roofFlatWhite');
    for(const [u,w] of s.walls){
      const [x,,z]=point(u,v,0), floor=dem.heightAt(x,z)-base-.25;
      box(u,v,floor,4.03,w,5.46,'plasterClean',[.66,.68,.67]);
      box(u,v,3.89,4.04,w+.03,5.52,'anthraciteMetal');
      for(const end of [-1,1])box(u,v+end*2.7,floor,4.03,w+.04,.14,'anthraciteMetal');
      collider(u,v,w+.04,5.54);
    }
    return true;
  }
  const thick=b.i===4225 ? .53 : .91;
  const centre=(s.join+s.end)/2,depth=s.end-s.join;
  box(s.width/2,centre,s.deck-thick,s.deck-.15,s.width,depth,'plasterClean',[.82,.81,.76]);
  box(s.width/2,centre,s.deck-.16,s.deck-.045,s.width+.06,depth+.06,'plasterClean',s.trim);
  box(s.width/2,centre,s.deck-.045,s.deck,s.width+.08,depth+.08,'roofFlatWhite');
  for(const u of s.axes)for(const v of b.i===5433 && u===s.axes[0]?[11.3]:s.posts){
    const [x,,z]=point(u,v,0), ground=dem.heightAt(x,z)-base-.13;
    box(u,v,ground,s.deck-thick+.02,.43,.48,'plasterClean',[.62,.65,.68]);
    box(u,v,ground,ground+.34,.53,.58,'anthraciteMetal');
    box(u,v,s.deck-thick-.23,s.deck-thick+.01,.69,.78,'plasterClean',s.trim);
    collider(u,v,.53,.58);
  }
  // The shop link rises towards the pumps at 4225. At 4234
  // and 5433 it is a barrel vault, steep at either end.
  const profile=b.i===4225?[[0,6.12],[s.join,7.45]]:
    Array.from({length:15},(_,j)=>{
      const t=j*Math.PI/14;
      return [(1-Math.cos(t))*s.join/2,6.12+1.09*Math.sin(t)];
    });
  const {left:l,right:r}=s, thickness=.4;
  function quad(key,p,q,r,t,n,c){
    const width=Math.hypot(...p.map((a,i)=>a-q[i]))/4, height=Math.hypot(...p.map((a,i)=>a-t[i]))/4;
    builder.addQuad(key,p,q,r,t,[0,0],[width,0],[width,height],[0,height],n,c);
  }
  for(let i=1;i<profile.length;i++){
    const [v,a]=profile[i-1],[w,h]=profile[i],len=Math.hypot(w-v,h-a);
    const n=[-dz*(h-a)/len,(w-v)/len,dx*(h-a)/len];
    const face=(k,d,N)=>quad(k,point(l,v,a-d),point(r,v,a-d),point(r,w,h-d),point(l,w,h-d),N);
    face('roofFlatWhite',0,n);
    face('roofSoffit',thickness,n.map(k=>-k));
    for(const [u,sign] of [[l,-1],[r,1]]){
      quad('plasterClean',point(u,v,a),point(u,w,h),point(u,w,h-thickness),point(u,v,a-thickness),[sign*dx,0,sign*dz],s.trim);
    }
  }
  for(const [sign,[v,h]] of [[-1,profile[0]],[1,profile.at(-1)]]){
    quad('plasterClean',point(l,v,h),point(r,v,h),point(r,v,h-thickness),point(l,v,h-thickness),[sign*dz,0,-sign*dx],s.trim);
  }
  return true;
}

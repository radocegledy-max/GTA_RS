// Orthogonal sections of the T-shaped station roofs and wash bays. In the
// survey frame U follows the pump rows, V goes from the shop to the street.
// Support columns are inside the slab, not at the perimeter vertices.
import {Color} from 'three';
import {roofBox} from './rimava.js';
import wash60 from '../data/carwash60.json' with {type:'json'};
import {carwash61,washWall61,washPost61,washKiosk61,washDetails61} from './carwash61.js';

const carbaxYellow=new Color('#e59f0d').toArray();
const carbaxVacuum=new Color('#4b473e').toArray();
const carbaxKiosk=new Color('#6e6a70').toArray();

const stations = {
  4225:{angle:122.528, width:23.29, join:14.25, end:23.2, deck:5.48, crest:7.45,
    axes:[5.14,12.1,19.1], posts:[16.84,20.54], left:8.1,right:15.86, trim:[.56,.032,.031]},
  // Fallback for standalone models without the local DMR. Full city
  // loads fit the 5433 deck and arch to their own SRF1 profiles.
  5433:{angle:-67.56155, width:26.76, join:5.94, end:17.65, deck:6.42, crest:7.21,
    axes:[7.94,15.14,22.26], posts:[9.61,13.4], left:9.4,right:25.6, trim:[.92,.59,.041], sheet:[.72,.84,.88]},
  4230:{angle:-86.43847,width:24.14,end:6.68,deck:4.71,crest:4.71,
    walls:[[.23,.18],[5.58,.18],[12.16,3.14],[18.74,.18],[23.79,.18]]},
  4236:{angle:19.20397, width:18.78,end:6.79,deck:4.71,crest:4.71,
    walls:[[.25,.18],[5.19,.18],[11.68,3.2],[18.26,.18]]},
  4234:{angle:95.641, width:24.41, join:6.14, end:17.65, deck:6.42, crest:7.21,
    axes:[2.87,13.21,20.6], posts:[9.61,12.8], left:12.18,right:22.49, trim:[.92,.59,.041], sheet:[.67,.78,.80]},
  // #4270 CarBax self-service car wash (Cukrovarská 6179/1J, 42,632 SRF1 pts):
  // open drive-through yellow-fascia wash bays on the east side + parallel
  // yellow vacuum canopy on the west side with an open asphalt driveway between.
  4270:{carbax:true, deck:4.18, crest:4.18}
};

export function prepareStations(models){
  for(const b of models){
    const s=stations[b.i];
    if(!s)continue;
    if(s.carbax)b.c='canopy';
    if(b.c!=='canopy')continue;
    b.h=s.deck;
    b.surveyRidge=s.crest;
    b.rise=s.crest-s.deck;
    b.estimate={source:b.i===5433?'model':'scan',h:s.deck};
  }
}

function renderCarBax4270(b,builder,dem,grid){
  // Local SRF1 survey frame anchored at SW parcel corner (-1546.1, -554.0):
  // +u runs east along Cukrovarská parcel south edge (31.55 m), +v runs north (40.5 m).
  const ox=-1546.1, oz=-554.0;
  const ex=-1514.6-ox, ez=-552.2-oz, eLen=Math.hypot(ex,ez);
  const dx=ex/eLen, dz=ez/eLen;
  // roofBox uses (u, -v) with local axes (dx, dz) and (dz, -dx); +v points north (dz, -dx).
  const f={x:ox, z:oz, dx, dz};
  const cx=-1530.0, cz=-573.0;
  const base=dem.heightAt(cx,cz);
  const point=(u,v,h)=>[ox+dx*u+dz*v, base+h, oz+dz*u-dx*v];
  const box=(u,v,lo,hi,w,d,key,colour)=>roofBox(builder,f,u,-v,base+lo,base+hi,w,d,key,colour);
  const collider=(u,v,w,d)=>grid.addPolygon([[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{
    const [x,,z]=point(u+i*w/2,v+j*d/2,0);
    return [x,z];
  }));
  const ceiling=(u0,u1,v0,v1,y)=>grid.addCeiling?.([[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(([u,v])=>{
    const [x,,z]=point(u,v,0);
    return [x,z];
  }), base+y);
  const floorAt=(u,v)=>{
    const [x,,z]=point(u,v,0);
    return dem.heightAt(x,z)-base-.22;
  };

  // 1. East main self-service wash bay canopy (SRF1 U=22.35..29.30, V=3.90..36.85, H=3.28..4.18)
  // v60: the fascias end at V=32.75 in the 2026 scan (carwash60.json), not 36.85.
  const [ev0,ev1]=wash60.east.v;
  const eu=25.825, ew=6.95, ev=(ev0+ev1)/2, el=ev1-ev0;
  box(eu,ev,3.28,4.18,ew,el,'plasterClean',carbaxYellow);
  box(eu,ev,4.18,4.24,ew+.08,el+.08,'roofFlatWhite');
  box(eu,ev,3.20,3.28,ew-.06,el-.06,'anthraciteMetal');
  ceiling(22.35,29.30,ev0,ev1,3.20);

  // Five wash-bay partition walls (V=4.25, 9.25, 14.25, 27.25, 32.25) with yellow steel posts
  for(const v of [4.25,9.25,14.25,27.25,32.25]){
    const fl=floorAt(eu,v);
    // v61: yellow walls to 2.8 m between grey steel posts (carwash61.json).
    const wt=carwash61.east.partitions.top;
    box(eu,v,fl,wt,6.15,.22,'plasterClean',washWall61);
    box(eu,v,wt,wt+.1,6.20,.26,'anthraciteMetal');
    for(const pu of [22.75,28.90])box(pu,v,fl,3.22,.26,.28,'plasterClean',washPost61);
    collider(eu,v,6.28,.34);
  }
  // v60: no roof beyond the last partition. A steel mast stands 4 m north
  // of it and carries an arm back to the canopy (carwash60.json, mast).
  {
    const m=wash60.mast,a=m.arm,grey=q=>new Color().setRGB(...q.rgb.map(c=>c/255),'srgb').toArray();
    const mu=(m.u[0]+m.u[1])/2,mv=(m.v[0]+m.v[1])/2;
    box(mu,mv,floorAt(mu,mv),m.h,m.u[1]-m.u[0],m.v[1]-m.v[0],'plasterClean',grey(m));
    box((a.u[0]+a.u[1])/2,(a.v[0]+a.v[1])/2,a.h[0],a.h[1],a.u[1]-a.u[0],a.v[1]-a.v[0],'plasterClean',grey(a));
    collider(mu,mv,m.u[1]-m.u[0]+.06,m.v[1]-m.v[0]+.06);
  }
  // Central closed technical container (SRF1 U=22.70..28.95, V=19.25..22.25)
  {
    const fl=floorAt(eu,20.75);
    box(eu,20.75,fl,3.22,6.25,3.00,'plasterClean',washKiosk61);
    box(eu,20.75,3.04,3.22,6.32,3.08,'anthraciteMetal');
    for(const pu of [22.75,28.90])for(const pv of [19.25,22.25])box(pu,pv,fl,3.22,.26,.28,'plasterClean',washPost61);
    washDetails61(builder,{point,box,floorAt});
    collider(eu,20.75,6.32,3.08);
  }

  // 2. West parallel vacuum & care canopy (SRF1 U=9.20..14.25, V=9.70..41.15, H=3.08..3.74)
  const wu=11.725, ww=5.05, wv=25.425, wl=31.45;
  box(wu,wv,3.08,3.74,ww,wl,'plasterClean',carbaxYellow);
  box(wu,wv,3.74,3.80,ww+.08,wl+.08,'roofFlatWhite');
  box(wu,wv,3.00,3.08,ww-.06,wl-.06,'anthraciteMetal');
  ceiling(9.20,14.25,9.70,41.15,3.00);
  // v60: the rear fascia is grey in the scan, only the drive side is yellow.
  box(9.19,wv,3.08,3.74,.03,wl,'plasterClean',new Color().setRGB(...wash60.west.back.map(c=>c/255),'srgb').toArray());

  // v61: the scan has a row of columns at the back and only three low
  // screens; the six full dividers of the former model are not in it.
  for(const v of carwash61.west.columns.v){
    const pu=carwash61.west.columns.u,fl=floorAt(pu,v);
    box(pu,v,fl,3.02,.22,.24,'plasterClean',washPost61);
    collider(pu,v,.3,.3);
  }
  for(const {v,u:[a,c]} of carwash61.west.screens){
    const fl=floorAt((a+c)/2,v);
    box((a+c)/2,v,fl,carwash61.west.screenTop,c-a,.18,'plasterClean',carbaxVacuum);
    collider((a+c)/2,v,c-a+.1,.28);
  }
  // North utility kiosk under west canopy (SRF1 U=9.30..14.60, V=38.65..41.25)
  {
    const fl=floorAt(11.95,39.95);
    box(11.95,39.95,fl,3.02,5.30,2.60,'plasterClean',carbaxKiosk);
    box(11.95,39.95,2.88,3.02,5.36,2.66,'anthraciteMetal');
    collider(11.95,39.95,5.36,2.66);
  }
  return true;
}

export function renderStation(b,builder,dem,grid){
  const s=stations[b.i];
  if(!s||b.c!=='canopy'||!b.surveyRidge)return false;
  if(s.carbax)return renderCarBax4270(b,builder,dem,grid);
  const a=s.angle*Math.PI/180,dx=Math.cos(a),dz=Math.sin(a);
  const x0=Math.min(...b.p.map(([x,z])=>x*dx+z*dz));
  const z0=Math.min(...b.p.map(([x,z])=>x*dz-z*dx));
  const f={x:x0*dx+z0*dz,z:x0*dz-z0*dx,dx,dz};
  const measured=b.i===5433 && b.pumpDeck===b.h && b.pumpGrade;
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
  const thick=measured ? 1.28 : b.i===4225 ? .53 : .91;
  const centre=(s.join+s.end)/2,depth=s.end-s.join;
  box(s.width/2,centre,s.deck-thick,s.deck-.15,s.width,depth,'plasterClean',[.82,.81,.76]);
  box(s.width/2,centre,s.deck-.16,s.deck-.045,s.width+.06,depth+.06,'plasterClean',s.trim);
  if(s.sheet){
    // v54: modrosivý trapézový plech podľa ortofota 2024 (farba = medián plochy strechy), rebrá pozdĺž dlhšej osi.
    box(s.width/2,centre,s.deck-.045,s.deck,s.width+.08,depth+.08,'plasterClean',s.sheet);
    for(let v=s.join+.5;v<s.end-.2;v+=1)box(s.width/2,v,s.deck,s.deck+.035,s.width+.08,.16,'plasterClean',s.sheet.map(k=>k*.9));
  }else box(s.width/2,centre,s.deck-.045,s.deck,s.width+.08,depth+.08,'roofFlatWhite');
  for(const u of s.axes)for(const v of b.i===5433 && u===s.axes[0]?[11.3]:s.posts){
    const [x,,z]=point(u,v,0), ground=dem.heightAt(x,z)-base-.13;
    box(u,v,ground,s.deck-thick+.02,.43,.48,'plasterClean',[.62,.65,.68]);
    box(u,v,ground,ground+.34,.53,.58,'anthraciteMetal');
    box(u,v,s.deck-thick-.23,s.deck-thick+.01,.69,.78,'plasterClean',s.trim);
    collider(u,v,.53,.58);
  }
  // The shop link rises towards the pumps at 4225. At 4234
  // and 5433 it is a barrel vault, steep at either end.
  const profile=measured ?
    [[0,29.84],[.45,30.32],[.7,30.48],[1.17,30.88],[1.77,31.25],
     [2.4,31.44],[3.3,31.6],[3.97,31.44],[4.63,31.28],[5.3,31.12],
     [5.67,30.8],[s.join,30.64]].map(([v,h])=>[v,h-base]) :
    b.i===4225?[[0,6.12],[s.join,7.45]]:
    Array.from({length:15},(_,j)=>{
      const t=j*Math.PI/14;
      return [(1-Math.cos(t))*s.join/2,6.12+1.09*Math.sin(t)];
    });
  const {left:l,right:r}=s, thickness=.4;
  if(measured){
    const ceiling=(l,r,s,t,h)=>grid.addCeiling?.([[l,s],[r,s],[r,t],[l,t]].map(([u,v])=>{
      const [x,,z]=point(u,v,0);return [x,z];
    }),h);
    ceiling(0,s.width,s.join,s.end,base+s.deck-thick);
    for(let i=1;i<profile.length;i++){
      const [v,a]=profile[i-1],[w,h]=profile[i];
      ceiling(l,r,v,w,base+Math.min(a,h)-thickness);
    }
  }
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

// The shop of the petrol station by OBI (2007). It was built after the
// airborne scan of 2020, so the model kept a small booth of the old map.
// Plan: GKÚ/NLC orthophoto 2024. Height 4.2 m, red band, windows, door and
// glazed entrance: read off the owner's street view of 2026, proportional to
// the width of the plan, so good to about 20 cm. The two rear walls were
// not photographed; the band is carried on round them.
import {tint74} from './houses74.js';

export const ring84=[[-202.3,799.4],[-205.5,806.3],[-202.4,813.4],[-196.3,816.3],[-191,805.2]];
const height=4.2;
// Edge: [from, to, sill, head] measured from the first corner of the edge.
const openings={
  1:[[.75,6.15,0,2.9]],
  2:[[2.85,3.45,1.5,2.45]],
  3:[[5.13,5.48,1.5,2.5],[6.93,7.28,1.5,2.5],[8.43,8.78,1.5,2.5],[9.66,10.01,1.5,2.5],[10.15,10.95,.05,2.15]],
};

export function useKiosk84(models){
  const b=models.find(b=>b.i===2007&&b.outbuilding);
  if(!b)return 0;
  b.p=ring84.map(p=>p.slice());b.f=b.p.map(()=>0);
  b.h=height;b.estimate={source:'photo',h:height};
  b.wall78='efedea';b.kiosk84=true;
  return 1;
}

export function drawKiosk84(models,builder,{glass,frame}){
  let n=0;
  for(const b of models){
    if(!b.kiosk84)continue;
    const y0=b.yg+.14,red=tint74('#cf2744');
    b.p.forEach(([x0,z0],e)=>{
      const [x1,z1]=b.p[(e+1)%b.p.length],L=Math.hypot(x1-x0,z1-z0),t=[(x1-x0)/L,(z1-z0)/L],o=[-t[1],t[0]],rot=Math.atan2(o[0],o[1]);
      const at=(s,d,y)=>[x0+t[0]*s+o[0]*d,y0+y,z0+t[1]*s+o[1]*d];
      builder.addQuad('plaster79',at(.25,.015,3.42),at(L-.25,.015,3.42),at(L-.25,.015,3.7),at(.25,.015,3.7),[0,0],[L/4.2,0],[L/4.2,.07],[0,.07],[o[0],0,o[1]],red);
      for(const [a,c,lo,hi] of openings[e]??[]){
        const put=(pool,s,d,y,w,h)=>{const [x,yy,z]=at(s,d,y);pool?.pushBox(x,yy,z,w,h,.05,rot);};
        put(glass,(a+c)/2,.0,(lo+hi)/2,c-a,hi-lo);
        const bars=c-a>2?6:1;
        for(let k=0;k<=bars;k++)put(frame,a+(c-a)*k/bars,.02,(lo+hi)/2,.05,hi-lo+.05);
        put(frame,(a+c)/2,.02,hi,c-a+.05,.05);
      }
      n++;
    });
  }
  return n;
}

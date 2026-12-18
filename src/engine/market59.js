import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {driveBaySupports} from './passage.js';

const tint=h=>new Color('#'+h).toArray();
const chalk=tint('e0e3e3'),silver=tint('b3bfca'),steel=tint('677582'),lead=tint('434d56');
const glazing=tint('afc4ce'),silverBlue=tint('8797ab'),red=tint('994c54');

function frame(b,i,builder,base,u,v){
  const g=localFacade47(b,i,builder,base);
  return localFacade47({p:[g.at(-u,-v),g.at(1-u,-v)]},0,builder,base);
}
function quad(builder,key,a,b,c,d,normal,col){
  const span=(p,q)=>Math.hypot(...p.map((x,i)=>x-q[i]))/3;
  const w=span(a,b),h=span(b,c);
  builder.addQuad(key,a,b,c,d,[0,0],[w,0],[w,h],[0,h],normal,col,true);
}

// U follows edge 4. At U=13.94 the SRF1 returns sweep from Y=10.14
// to Y=11.02, and back. The two shorter arms terminate at V=21.1.
// They and the main arc are visible in the GKÚ/NLC orthophoto.
function atrium(f){
  const l=13.94,r=37.91,front=27.06,end=37.85,low=8.39;
  const height=t=>11.02-1.23*(2*t-1)**2;
  for(const x of [l,r-6.42]){
    f.box(x,x+6.42,low,9.79,21.13,front,silver);
    f.slab(x+.05,x+6.37,9.803,21.2,front,[0,1,0],glazing);
    for(let i=1;i<4;i++)f.box(x+1.605*i-.03,x+1.605*i+.03,9.8,9.85,21.18,front,steel);
  }
  const span=14;
  for(let i=0;i<span;i++){
    const t=i/span,s=(i+1)/span,y=height(t),h=height(s),v=front+(end-front)*t,w=front+(end-front)*s;
    const strip=(a,b,q,col)=>quad(f.builder,'plasterClean',f.p(a,y+q,v),f.p(b,y+q,v),
      f.p(b,h+q,w),f.p(a,h+q,w),[0,1,0],col);
    strip(l,r,0,glazing);
    for(let j=0;j<=12;j++){
      const x=l+(r-l)*j/12;
      strip(x-.034,x+.034,.02,steel);
    }
    for(const x of [l,r]){
      const dir=x===l?-1:1;
      quad(f.builder,'plasterClean',f.p(x,low,v),f.p(x,low,w),f.p(x,h,w),f.p(x,y,v),
        [dir*f.a,0,dir*f.c],silver);
    }
  }
  f.face(l,r,low,height(1),end,silver);
  quad(f.builder,'plasterClean',f.p(l+6.42,low,front),f.p(r-6.42,low,front),
    f.p(r-6.42,height(0),front),f.p(l+6.42,height(0),front),f.n.map(a=>-a),silver);
}

function tesco(f){
  // Two matching centre units on the service strip. The first is
  // sampled from the north side near (42.9,26.2) at Y=10.29–10.51.
  for(const v of [26.47,56.94]){
    f.box(40.61,45.66,8.35,8.71,v-1.64,v+1.64,steel);
    f.box(41.45,45.3,8.7,10.36,v-1.21,v+1.21,silver);
    f.box(41.39,45.36,10.35,10.48,v-1.27,v+1.27,chalk);
    for(const x of [41.77,44.08])f.slab(x,x+.95,10.493,v-.93,v+.93,[0,1,0],lead);
  }
  // Twenty-seven square roof units. The secondary grid at V≈55 m
  // also contains two intermediate units between the first three.
  for(const v of [7.03,22.26,38.56,55.3,71.72]){
    for(const u of v===55.3?[10.07,16.47,21.22,27.23,32.4,48.43,59.15]:[10.07,21.22,32.4,48.43,59.15]){
      f.box(u-.89,u+.89,8.37,8.61,v-.89,v+.89,silver);
      f.slab(u-.8,u+.8,8.636,v-.8,v+.8,[0,1,0],glazing);
    }
  }
  // Service bank in the south-east corner of the orthophoto.
  for(const v of [69.78,72.96,76.09,79.18]){
    f.box(80.17,83.17,8.36,10.16,v-1.4,v+1.4,chalk);
    for(const u of [80.39,81.89]){
      for(const d of [v-1.15,v+.15])f.slab(u,u+.96,10.18,d,d+.96,[0,1,0],steel);
    }
  }
}
export function renderMarketRoof59(b,builder,base){
  if(b.zbgis||b.ho?.length||b.airborneRoof||!b.p?.length)return;
  const [x,z]=b.p[0];
  if(b.i===934&&b.c==='commercial'&&x===-1629.1&&z===91.1&&b.p.length===24)
    atrium(frame(b,4,builder,base+b.h-8.37,1.83,50.14));
  if(b.i===4077&&b.c==='retail'&&x===-1361.2&&z===-402.7&&b.p.length===35)
    tesco(frame(b,7,builder,base+b.h-8.36,3.81,81.15));
}

// Canopy in the parking area. Edge 2 shows the lower, continuous arc.
// A second sweep duplicates the roof line about 1.3 m higher on edge 0.
// Keep the two existing parallel drive lanes and their support positions.
export function renderMarketBay59(b,builder,grid){
  if(b.i!==4266||b.c!=='canopy'||b.p?.length!==4||b.p[0][0]!==-1506.1||b.p[0][1]!==-429.6||b.h<4.8)return false;
  const top=b.y0+b.h,soffit=top-.87;
  grid.addCeiling?.(b.p,soffit);
  driveBaySupports(b,builder,grid,soffit);
  const pts=b.p.map(([x,z])=>[x,soffit,z]);
  const [a,c,d,e]=pts;
  quad(builder,'roofSoffit',a,c,d,e,[0,-1,0]);
  const point=([x,,z],[u,,v],s,h)=>[x+s*(u-x),h,z+s*(v-z)];
  const h=t=>top-.69*(2*t-1)**2;
  const front=localFacade47(b,2,builder,0),rear=localFacade47(b,0,builder,0);
  for(let i=0;i<20;i++){
    const t=i/20,s=(i+1)/20;
    const l=point(d,e,t,h(t)),r=point(d,e,s,h(s)),u=point(c,a,t,h(t)),v=point(c,a,s,h(s));
    quad(builder,'roofFlatWhite',l,r,v,u,[0,1,0]);
    quad(builder,'plasterClean',point(d,e,t,soffit),point(d,e,s,soffit),r,l,front.n,red);
    quad(builder,'plasterClean',point(c,a,s,soffit),point(c,a,t,soffit),u,v,rear.n,red);
  }
  for(const i of [1,3]){
    const f=localFacade47(b,i,builder,b.y0);
    f.face(0,f.L,b.h-.87,b.h-.69,0,silver);
    // 4266_3 shows the vertical seams and low service grille. Put
    // these on the actual inner support line, not at a floating offset.
    const corners=i===3?[[14.01,8.97],[5.14,8.97]]:[[5,-8.01],[13.97,-8.01]];
    const wall=localFacade47({p:corners.map(([u,v])=>[-1501.1+.553435*u-.832892*v,
      -420.3-.832892*u-.553435*v])},0,builder,b.y0);
    wall.face(.01,wall.L-.01,-.2,b.h-.87,.014,i===3?silverBlue:silver);
    for(let j=1;j<30;j++){
      const u=j*wall.L/30;
      wall.face(u-.013,u+.013,.01,b.h-.89,.022,steel);
    }
    if(i===3){
      wall.face(5.43,6.38,.29,.82,.039,lead);
      for(let j=0;j<5;j++)wall.face(5.43,6.38,.31+.1*j,.35+.1*j,.05,steel);
    }
  }
  return true;
}

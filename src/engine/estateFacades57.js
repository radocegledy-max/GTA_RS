import {localFacade47} from './retail47.js';
import {roofBox} from './rimava.js';

// Registered wall photos and SRF1 returns. Coordinates follow the current
// contour, in metres from p[edge]. Retain all other observed axes.
const doors=(...positions)=>positions.map(([edge,x])=>({edge,x,confirmed:true}));
const wall=(windows,surveyKey)=>({windows,balconies:[],surveyKey});
export function prepareEstateFacades57(models){
  for(const b of models){
    if(b.c!=='cinziak')continue;
    const series=b.series??{},n=b.p?.length;
    if(b.i===2819&&n===4){
      // Bottova 813/9. Two occupied rows above a tall base. The smaller
      // central lights are on the landings, not a third occupied row.
      b.series={...series,floors:2,raisedPlinth:1.55,sill:2.28,pitch:3.64,
        entrances:doors([3,6.61]),edges:{...series.edges,
          // Unpacked side-wall SRF1 returns. No photo atlas cuts on 0 or 2.
          0:wall([[3.26,1.9],[9.1,1.94]]),
          2:wall([[4.26,1.94]]),
          3:wall([[2.68,2.1],[10.61,2.1]],'2819_3')
        }};
    }
    if(b.i===4529&&n===38&&series.edges?.[4]){
      // Škultétyho 350. Four recessed rows above a commercial ground
      // level. SRF1 4529_0 ends cleanly at 17.30 m (b.h = 16.88 m).
      b.h=16.88;b.blockHeight=16.88;b.calibrated=false;b.estimate={source:'scan',h:16.88};
      b.series={...series,floors:5,pitch:3.24,sill:1.83,
        entrances:doors([4,9.44],[0,5.55],[30,5.75],[15,10.65]),edges:{...series.edges,4:{...series.edges[4],entryAxes:[3]}}};
    }
    if(b.i===853&&n===37){
      // Kirejevská 361. Photos 853_28 and _32. A tree masks part of the
      // third porch on _23. Its centre is estimated from the SRF1 recess.
      b.series={...series,entrances:doors([23,4.2],[28,5.88],[32,2.1])};
    }
    if(b.i===930&&n===77){
      // L. Svobodu 1751. Photos 930_6, _14 and _73 plus SRF1 on _22.
      b.series={...series,entrances:doors([6,5.74],[14,5.43],[22,6.62],[73,2.44]),
        edges:{...series.edges,73:wall([[2.37,1.64]],'930_73')}};
    }
  }
}

const ivory=[.86,.79,.69],apricot=[.79,.52,.33],wine=[.245,.061,.064];
const rose=[.61,.326,.277],stone=[.55,.492,.426];
const shops={
  0:[[3.5,2.64],[7.28,2.64],[11.2,2.64]],
  2:[[1.62,2.21]],
  4:[[1.89,2.65],[5.14,1],[6.59,1],[10.67,1]],
  22:[[1.94,2.46],[5.7,2.46],[8.86,1.5]],
  30:[[.57,.74],[3.63,2.66]],
  34:[[2.24,3.58]]
};
function light(x,w,b,t,row,axis){
  return {l:x-w/2,r:x+w/2,b,t,axis,row,kind:'window',source:'survey',balcony:false,deck:0};
}

// Shared with the two upper bays over the road. The original ground
// aperture and its collider are supplied by passage.js.
export function loggias57(bays){
  return bays.filter(q=>q.row>0).map(q=>{
    if(!q.balcony)return q;
    const y=4.04+(q.row-1)*3.24;
    return {...q,b:y,t:y+2.52,balcony:false,deck:0,inset57:true};
  });
}

export function paintEstateFacades57(b,i,bays,L,H,stripe,quad){
  if(b.i===2819&&b.series?.raisedPlinth===1.55&&H>=9.05){
    stripe(0,L,0,1.26,stone);
    stripe(0,L,7.99,8.12,apricot);
    if(i===3){
      for(const x of [4.74,7.99])stripe(x,x+.44,3.4,7.98,apricot);
      stripe(4.74,8.43,7.63,7.98,apricot);
      for(const q of bays){
        for(const x of [q.l+.7,q.r-.7])quad(x-.03,x+.03,q.b,q.t,-.045,ivory);
      }
      bays=[...bays,light(6.61,1.4,4.49,5.99,0,2),light(6.61,1.36,8.37,8.87,1,2)];
      for(const x of [5.89,7.33])quad(x-.04,x+.04,4.46,6.02,.022,wine);
      quad(5.85,7.37,5.96,6.03,.022,wine);
    }
    return {paint:[.925,.829,.792],bays};
  }
  if(b.i!==4529||!shops[i]||b.series?.floors!==5||H<16.5)return;
  // Do not touch the passage walls. All shop windows get simple glazing,
  // no invented signs or repeated interior prints.
  const upper=loggias57(bays);
  const displays=shops[i].map(([x,w],j)=>light(x,w,1.05,2.96,0,j));
  stripe(0,L,0,.68,stone);
  stripe(0,L,.68,3.54,[.55,.264,.216]);
  quad(0,L,3.51,3.68,.041,ivory);
  if(i===0)stripe(0,1.96,3.68,H,ivory);
  if(i===22)stripe(7.46,L,3.68,H,ivory);
  if(i===34)stripe(0,3.44,3.68,H,ivory);
  return {paint:rose,bays:[...displays,...upper]};
}

// Back wall at 1.12 m from the plaster, with glazed doors behind the
// guard. Keep glazing at rail level even on open storeys. Upper infills
// are restricted to the enclosed bays visible in 4529_0.
export function renderEstateLoggia57(b,i,c,builder,base,box,trim,iron,glass){
  if(!c.inset57)return false;
  const f=localFacade47(b,i,builder,base);
  const {l,r,b:y,t}=c,x=(l+r)/2,w=r-l,d=-1.12;
  f.face(l,r,y,t,d,rose);
  f.side(l,y,t,d,0,1,rose);
  f.side(r,y,t,0,d,-1,rose);
  f.slab(l,r,y,0,d,[0,1,0],stone);
  f.slab(l,r,t,d,0,[0,-1,0],ivory);
  for(let j=0;j<2;j++){
    const u=x+(j-.5)*w*.395,s=y+(j ? .79 : .08),h=t-.22-s,a=w*.395;
    box(glass,u,s+h/2,-1.077,a-.07,h,.023);
    for(const sign of [-1,1]){
      box(trim,u+sign*(a-.04)/2,s+h/2,-1.048,.04,h,.046);
      box(trim,u,s+h/2+sign*(h-.05)/2,-1.048,a-.08,.05,.046);
    }
  }
  const enclosed=i===0&&(c.row===1||c.row===2&&c.axis>=2||c.row===3&&c.axis===3);
  const rail=y+1.02;
  for(let j=0;j<4;j++){
    const u=l+w*j/3;
    f.box(u-.021,u+.021,y,enclosed?t:rail,-.103,-.026,wine);
    if(j===3)continue;
    f.face(u+.021,u+w/3-.021,y+.08,rail-.06,-.063,[.565,.65,.715]);
    if(enclosed)box(glass,u+w/6,(rail+t)/2,-.073,w/3-.043,t-rail,.024);
  }
  for(const h of [y+.065,rail-.04])f.box(l,r,h,h+.055,-.118,-.014,wine);
  if(enclosed)box(trim,x,rail+(t-rail)*.68,-.032,w,.05,.048);
  return true;
}

export function renderEstateCanopy57(b,edge,u,ground,builder){
  if(!b.series?.entrances?.some(d=>d.edge===edge&&Math.abs(d.x-u)<.02))return false;
  if(b.i===4529&&edge===4)return true;
  if(b.i!==2819&&b.i!==853&&b.i!==930)return false;
  const f=localFacade47(b,edge,builder,ground);
  if(b.i===2819){
    for(const x of [u-1.42,u+1.42])f.box(x-.19,x+.19,-.24,3.24,.015,.64,ivory);
    f.box(u-2.06,u+2.06,3.24,3.43,0,.83,stone);
    f.box(u-2.09,u+2.09,3.43,3.49,0,.86,wine);
    f.face(u-1.21,u+1.21,2.18,3.24,.01,wine);
  }else{
    const w=1.63,d=b.i===930?1.32:.98;
    for(const sign of [-1,1]){
      const x=u+sign*1.35;
      f.box(x-.17,x+.17,-.28,2.43,.004,d*.66,wine);
      f.face(Math.min(x,u+sign*.55),Math.max(x,u+sign*.55),-.29,2.43,.012,wine);
    }
    f.box(u-w,u+w,2.43,2.56,.002,d,wine);
    f.box(u-w-.06,u+w+.06,2.56,2.62,0,d+.04,stone);
  }
  return true;
}

export function renderEstateRoof57(b,builder,base){
  if(b.i!==4707||b.p?.length!==13)return;
  // K. Mikszátha 259. GKÚ/NLC orthophoto (2024) shows a central
  // roof box in addition to the six vents. Its height is approximate.
  const room={x:-329.71,z:-410.57,dx:.541826,dz:-.840491};
  const y=base+b.h;
  roofBox(builder,room,19.52,8.15,y-.1,y+1.02,2.9,1.76,'plasterClean',stone);
  roofBox(builder,room,19.52,8.15,y+1.02,y+1.1,3.03,1.9,'anthraciteMetal');
  // SRF1: mast u=28.6–29.2, v=8.2–8.8. Use the measured 2.72 m
  // difference from the coping, not the offset absolute scan height.
  builder.antennaPass?.(true);
  roofBox(builder,room,28.82,8.45,y-.1,y+3.14,.093,.093,'anthraciteMetal');
  roofBox(builder,room,28.82,8.45,y+2.67,y+2.73,1.1,.063,'anthraciteMetal');
  builder.antennaPass?.(false);
}

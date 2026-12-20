import {Color} from 'three';
import {localFacade47} from './retail47.js';

// Front elevations in the registered XGRIDS frames. X is measured in the
// original plan, heights use the local threshold, not the pose's raw Bpv.
// The photo plane is offset from the old footprint, which stays selectable.
// ID: [source type, original corner, edge, L, R, head, reveal, finish,
//      gate colour, optional wall height below flat coping].
const records={
  2891:['garage',[381.4,829.3],2,.105,2.44,2.08,.042,'d2cdc0','76212a'],
  2083:['garage',[160.7,592.9],3,.86,3.32,1.98,.126,'bdb6b4','535762'],
  2831:['garage',[87.2,621.5],3,.99,3.43,1.93,.074,'a55959','332832'],
  2649:['garage',[291,549.6],3,.82,3.02,2.00,.067,'dbd2c8','5b3226'],
  2697:['house',[364.6,760.5],1,2.03,5.90,2.06,.105,'dab17e','683921',2.57],
  3167:['house',[152,609.3],1,1.00,3.48,1.89,.216,'968f8c','656265',2.63],
};

const paint=hex=>new Color('#'+hex).toArray();
export function prepareYard104(models){
  for(const b of models){
    const row=records[b.i];
    if(!row||b.west||b.zbgis||b.ho?.length||b.garageEntries||b.garageSlope)continue;
    const [type,[x,z],edge,l,r,,,finish,,wall]=row;
    if((b.c!==type&&!b.yard104)||b.p?.[edge]?.[0]!==x||b.p[edge][1]!==z||b.f[edge]&1)continue;
    const [u,v]=b.p[(edge+1)%b.p.length];
    if(Math.hypot(u-x,v-z)<r+.08||l<.08)continue;
    // The two low buildings have a continuous overhead door and a level
    // grey roof on HRES. This is a visual type, not a change of legal use.
    if(wall){
      Object.assign(b,{c:'garage',h:wall,w:'garageWall',rf:{m:'flat'},r:'roofBitumen',
        estimate:{source:'scan',h:wall},calibrated:false});
      delete b.rise;
      delete b.surveyRidge;
    }
    b.yard104=true;
    b.garageEntry=edge;
    b.x='#'+finish;
  }
}

// Opaque recessed panels close the wall. No duplicate instanced door,
// procedural hinges or plinth across the threshold.
export function yardFront104(b,i,builder,base,dem){
  if(!b.yard104||b.c!=='garage'||i!==b.garageEntry)return false;
  const [,,edge,l,r,top,depth,finish,gate]=records[b.i];
  if(i!==edge||b.h<top+.18)return false;
  const f=localFacade47(b,i,builder,base),width=r-l;
  const [x,,z]=f.p((l+r)*.5,0,.03);
  const t=dem.surfaceAt(x,z)-base+top;
  const low=Math.min(b.y0-base,-.26)-.36;
  const wall=paint(finish),panel=paint(gate),shade=paint('403a38'),back=-depth;
  f.face(0,l,low,b.h,0,wall);
  f.face(l,r,t,b.h,0,wall);
  f.side(l,low,t,back,0,1,wall);
  f.side(r,low,t,back,0,-1,wall);
  f.slab(l,r,t,back,0,[0,-1,0],wall);
  f.face(l,r,low,t,back,panel);
  if(b.i===2649){
    // Visible window beside the door. The fence hides the sill.
    const a=3.67,c=4.75,s=.75,h=1.89,d=-.132;
    f.face(r,a,low,b.h,0,wall);f.face(c,f.L,low,b.h,0,wall);
    f.face(a,c,low,s,0,wall);f.face(a,c,h,b.h,0,wall);
    f.side(a,s,h,d,0,1,wall);f.side(c,s,h,d,0,-1,wall);
    f.slab(a,c,h,d,0,[0,-1,0],wall);
    f.slab(a,c,s,d,.047,[0,1,0],shade);
    f.face(a,c,s,h,d,shade);
    f.face(a+.04,c-.04,s+.04,h-.04,d+.01,undefined,'winGlassModern');
  }else f.face(r,f.L,low,b.h,0,wall);
  if(b.i===3167){
    for(let j=1;j<8;j++){
      const y=t-j*top/8;
      f.face(l,r,y-.006,y+.006,back+.006,shade);
    }
    f.box(0,f.L,b.h-.46,b.h,0,.077,paint('88817e'));
  }
  if(b.i===2083){
    for(let j=1;j<24;j++){
      const u=l+width*j/24;
      f.face(u-.009,u+.009,low,t,back+.006,shade);
    }
    f.face(0,l,low,.245,.01,shade);
    f.face(r,f.L,low,.245,.01,shade);
    f.box(0,f.L,2.22,2.26,0,.115,wall);
    // Short tiled skirt below the flat roof. The rear pitches cannot be
    // resolved from this image, so they are not extrapolated.
    const e=3.03;
    f.box(0,f.L,e-.05,e+.04,0,.29,shade);
    builder.addQuad('roofTerra',f.p(0,e,.30),f.p(f.L,e,.30),f.p(f.L,e+.40,.01),
      f.p(0,e+.40,.01),[0,0],[f.L/3,0],[f.L/3,.17],[0,.17],
      [f.n[0]*.81,.586,f.n[2]*.81]);
  }
  if(b.i===2831||b.i===2891){
    const a=b.i===2831?.59:.16;
    f.box(a,a+.19,t-.19,t-.08,.007,.035,paint('cbc2af'));
  }
  if(b.i===2697||b.i===2831)f.box(0,f.L,b.h-.105,b.h,.003,.12,paint('573529'));
  return true;
}

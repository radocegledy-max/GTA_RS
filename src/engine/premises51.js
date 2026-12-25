import {daxnerRecess86} from './daxnerova86.js';
import {Color} from 'three';
import {localFacade47,inset} from './retail47.js';
import {perforatedWall} from './facadePlan.js';
import {retailLayout,retailDoor} from './retailSurvey.js';

const tint=h=>new Color('#'+h).toArray();
const steel=tint('545a5e'),grey=tint('939695'),cream=tint('deded6'),dark=tint('45484b');

// The cadastral plan 3782/20.C includes the green strip at the rear.
// Keep that reference while using the covered part in the game and audit.
// The roof outline is also visible in the GKÚ/NLC orthophoto. The seven
// posts and the recessed screen are distinct in SRF1, edge 5 of the source.
export function preparePremises51(models,raw,dem){
  for(const b of models){
    if(b.i===3849&&b.c==='industrial'&&b.p.length===8){
      const p=b.p.slice(4),ys=p.map(q=>dem.heightAt(...q));
      const yg=ys.reduce((a,b)=>a+b)/4;
      const h=+(b.yg+4.39-yg).toFixed(3);
      Object.assign(b,{p,buFootprint:b.p,f:[2,2,2,0],c:'canopy',yg,y0:Math.min(...ys),
        h,r:'roofBitumen',rf:{m:'flat'},surveyRidge:h,estimate:{source:'scan',h},
        openShelter51:true,calibrated:false});
      if(raw[b.i])raw[b.i]={...raw[b.i],p,buFootprint:raw[b.i].buFootprint??raw[b.i].p};
    }
    if(b.i===3836&&b.c==='commercial'&&b.p.length===4&&!b.loading51){
      // A continuous eave at 5.6 m along u=17…41.6; ground returns
      // between .7 and 1 m above the reference, gate lintel at 3.8.
      const h=4.62;
      Object.assign(b,{h,loading51:true,calibrated:false,estimate:{source:'scan',h},
        r:'roofBitumen',rf:{m:'flat'},surveyRidge:5.04,rise:.42});
    }
  }
}

export function renderShelter51(b,builder,dem,grid){
  if(!b.openShelter51)return false;
  const f=localFacade47(b,1,builder,b.yg+.14),t=b.h;
  const solid=(l,r,s,h,d,e,col)=>{
    f.box(l,r,s,h,d,e,col);
    grid.addPolygon([f.at(l,e),f.at(r,e),f.at(r,d),f.at(l,d)]);
  };
  // The rear row follows the same pitch, at the measured second line.
  for(const u of [.22,3.28,6.27,9.3,12.31,15.31,18.3]){
    for(const z of [-.21,-8.96])solid(u-.14,u+.14,-1,t-.37,z-.14,z+.14,cream);
    f.box(u-.12,u+.12,t-.46,t-.19,-9.21,0,steel);
  }
  solid(1.03,14.88,-1,3.43,-3.69,-3.48,grey);
  for(const z of [-.21,-8.96])f.box(.01,18.44,t-.46,t-.24,z-.16,z+.16,steel);
  for(let i=0;i<4;i++){
    const wall=localFacade47(b,i,builder,b.yg+.14);
    wall.face(0,wall.L,t-.24,t,0,steel);
  }
  const cap=h=>b.p.map(([x,z])=>[x,b.yg+.14+h,z]);
  const uv=b.p.map(([x,z])=>[x/4,z/4]);
  builder.addQuad('roofBitumen',...cap(t),...uv,[0,1,0]);
  builder.addQuad('roofSoffit',...cap(t-.24).reverse(),...uv.slice().reverse(),[0,-1,0]);
  grid.addCeiling?.(b.p,b.yg+.14+t-.46);
  return true;
}

const row=(xs,w,b,t)=>xs.map(x=>[x-w*.5,x+w*.5,b,t]);
const band=(l,r,n,b,t)=>Array.from({length:n},(_,i)=>[l+(r-l)*i/n+.04,l+(r-l)*(i+1)/n-.04,b,t]);
const pair=(xs,w,...levels)=>levels.flatMap(([b,t])=>row(xs,w,b,t));
// Individual photographic projections and SRF1 returns in local metres.
// Keep high service strips separate from the ground-level storefronts.
const plans={
  '1608_2':['d5a28a',[[.83,4.27,null,2.98,'gate'],[6.91,8.35,2.05,3.07]]],
  '2115_0':['ac9991',[]],
  // Lidl, P. Hostinského. A second scan vertically displaced by 5.12 m
  // duplicates even the posters. Trace the lower pass only.
  '3208_0':['d0d5d9',band(.39,28.52,15,.41,5.08)],
  '3208_1':['b5bbc1',[[.18,1.52,.38,4.04],[1.68,4.26,null,3.36,'door'],[4.41,5.72,.38,4.04]]],
  '3208_2':['e1e3e3',[[.14,3.48,.33,4.01],[19.63,21.98,1.28,2.43],[34.78,36.03,null,2.44,'door']]],
  '3668_1':['d9d9db',[[5.15,6.39,.38,2.55,'door'],[4.94,6.42,4.86,6.68]]],
  '3668_7':['dcdad4',[[7.48,8.47,5.94,6.92]]],
  '3836_1':['d1cfca',[[24.71,29.24,null,3.07,'gate']]],
  '4322_1':['cacac4',[]],
  '4502_2':['d5d6d5',[]],
  // Daxnerova 470/2. Facade photos 11 and 20, registered SRF1 pass 31.
  // The upper return on 20 is above the photo. The large bays projected
  // onto the left of the atlas are actually on a separate courtyard plane.
  '4731_11':['c58246',band(4.73,12.12,5,2.18,5.075)],
  '4731_20':['c7c3ca',[[2.68,3.36,2.77,3.65],[5.01,5.63,2.77,3.65],
    [5.83,6.45,2.77,3.65],[6.94,7.53,2.77,3.65],[7.68,8.29,2.77,3.65],[2.83,3.46,7.53,8.54]]],
  '4911_2':['d8d6cf',[...band(1.28,21.58,13,4.84,6.49),...band(1.31,8.62,5,1.59,2.84)]],
  '5069_0':['c0aaa4',[[2.17,4.28,1.67,3.82],...pair([9.34],2.08,[1.67,3.82],[6.42,7.92],[9.81,11.22])]],
  '5071_1':['b6aea4',[...pair([13.37,22.64,27.09],1.95,[1.65,2.95],[4.83,6.21]),
    [17.12,19.09,5.59,6.97],[17.31,18.88,null,2.49,'door']]]
};

// Súpisné 1803. Photos 934_18, _22 and _23 show an unbroken shadow
// under the projecting storey. The SRF1 pass 7 section separates the two
// wall planes and the slot. The two lighter lengths in _23 have no visible
// mullions. Preserve their colour without assigning a shop or glazing.
const loadingWalls={
  18:{end:9.78,over:.245,depth:.15,upper:.25,joints:[5.75]},
  22:{end:9.73,over:.25,depth:.20,upper:.195,joints:[2.78,9.05]},
  23:{end:39.19,over:.315,depth:.11,upper:.20,joints:[1.24,7.03,12.85,18.64,24.41,30.31,36.16]}
};
function loadingWall(f,i,base,h){
  const {builder,x,z,a,c,n,L}=f;
  const {end,over,depth,upper,joints}=loadingWalls[i];
  const wall=tint('d0cbca'),joint=tint('8a8588'),reveal=tint('625e64');
  const vent={l:10.45,r:11.99,b:.64,t:1.32};
  const slot={l:.2,r:end,b:3.1,t:3.77};
  const light={l:.2,r:end,b:6.86,t:7.49};
  const up=[0,1,0],down=[0,-1,0];
  const opening=({l,r,b,t},front,d)=>{
    f.side(l,b,t,d,front,1,reveal);f.side(r,b,t,d,front,-1,reveal);
    f.slab(l,r,t,d,front,down,reveal);f.slab(l,r,b,d,front,up,reveal);
  };
  perforatedWall(builder,[x,z],[a,c],n,L,base,-3,slot.t,i===23?[slot,vent]:[slot],wall);
  opening(slot,0,-depth);
  const shaded=tint('241f26'),pale=tint('565360');
  if(i===23){
    for(const [l,r,col] of [[.2,12.32,shaded],[12.32,26.42,pale],[26.42,30.42,shaded],
      [30.42,36.1,pale],[36.1,end,shaded]])f.face(l,r,slot.b,slot.t,-depth,col);
    opening(vent,0,-.17);
    f.face(vent.l,vent.r,vent.b,vent.t,-.17,tint('3a292c'));
  }else f.face(slot.l,end,slot.b,slot.t,-depth,shaded);
  // Close the soffit, both returns and the cap back to the roof contour.
  perforatedWall(builder,f.at(0,over),[a,c],n,L,base,slot.t,h,[light],wall);
  f.side(0,slot.t,h,0,over,-1,wall);f.side(L,slot.t,h,0,over,1,wall);
  f.slab(0,L,slot.t,0,over,down,reveal);f.slab(0,L,h,0,over,up,grey);
  opening(light,over,over-upper);
  f.face(light.l,end,light.b,light.t,over-upper,i===23?tint('77798c'):tint('3a373e'));
  for(const u of joints){
    f.face(u-.012,u+.012,-1,slot.b,.009,joint);
    f.face(u-.012,u+.012,slot.t,light.b,over+.009,joint);
  }
  f.face(0,L,1.82,1.84,.01,joint);
  f.face(0,L,5.36,5.38,over+.01,joint);
  return true;
}

function daxnerWall(f,i,cells){
  const front=i===11,L=f.L,frame=tint(front?'513b33':'5b514c');
  if(front){
    // Projected surround +.44 m in the scan, adjacent plaster +.13 m.
    const facing=tint('744c3a');
    f.box(4.3,L,1.76,2.18,-.012,.31,facing);
    f.box(4.3,4.76,2.18,5.075,-.012,.31,facing);
    f.box(4.3,L,5.075,5.48,-.012,.31,facing);
    f.box(4.22,L,5.48,5.56,-.012,.365,frame);
    f.face(0,L,-3,1.69,.008,tint('805947'));
    f.face(.32,L,1.19,1.29,.016,tint('bfa69a'));
  }else f.face(0,L,-3,.94,.008,tint('5e5350'));
  const d=front?-.195:-.22,reveal=front?frame:tint('ada7a1');
  for(const {l,r,b,t} of cells){
    f.side(l,b,t,d,0,1,reveal);f.side(r,b,t,d,0,-1,reveal);
    f.slab(l,r,t,d,0,[0,-1,0],reveal);f.slab(l,r,b,d,0,[0,1,0],reveal);
    f.face(l,r,b,t,d,frame);
    f.face(l+.043,r-.043,b+.055,t-.055,d+.012,undefined,'winGlassModern');
    if(front){
      for(const y of [2.87,4.31])f.box(l,r,y-.048,y+.048,d+.013,-.064,frame);
      f.face(l-.04,l,b,t,.009,frame);
      f.face(r,r+.04,b,t,.009,frame);
    }else f.box(l-.03,r+.03,b-.056,b,d,.063,reveal);
  }
}

function skylights(f,h){
  // Two, three and three openings on the light central roof plane.
  // Position follows the ortho, curb depth is estimated. Wall 0's
  // outward normal points towards negative longitudinal coordinates.
  for(const start of [7.05,11.71,22.93,28.31,33.91,44.88,50.43,55.94]){
    f.box(16.88,18.45,h+.068,h+.155,-start-4.45,-start,grey);
    f.slab(17.02,18.31,h+.167,-start-4.3,-start-.15,[0,1,0],steel);
    for(const d of [1.48,2.97])f.box(17,18.34,h+.159,h+.18,-start-d-.04,-start-d+.04,cream);
  }
}

// Družstevná 832/3: SRF1 edge 0 has horizontal planes at 0.72 m
// and 3.60 m. Preserve the entrance on the right of the covered
// landing. The short approach is interpolated to the local terrain.
function schoolLanding(b,builder,base,dem,grid){
  const f=localFacade47(b,0,builder,base),{x,z,a,c,n,L}=f;
  const cells=retailLayout(b,0,L,u=>dem.surfaceAt(...f.at(u,0))-base);
  const mid=retailDoor(b,0);
  cells.push({l:mid-1.42,r:mid+1.42,b:.71,t:3.47,kind:'shop'});
  perforatedWall(builder,[x,z],[a,c],n,L,base,-3,b.h,cells,cream);
  for(const s of cells)inset(f,s,b.i);
  const l=18.27,r=24.39;
  f.box(l,r,3.57,3.79,-.025,2.74,steel);
  f.box(l,r,-.72,.72,0,2.11,grey);
  const foot=dem.surfaceAt(...f.at(mid,3.09))-base;
  for(let j=0;j<3;j++)
    f.box(l,r,-.72,.72-(j+1)*(.72-foot)/4,2.11+j*.32,2.43+j*.32,grey);
  grid?.addPolygon([f.at(l,0),f.at(l,3.07),f.at(r,3.07),f.at(r,0)]);
  return true;
}
// Družstevná 3, end entrance. Frame 3668_1 and passes 44, 46, 47.
// Y differs by ~0.8 m between drives. In pass 47 pavement is at -.16,
// landing .80, canopy 3.52 to 3.20. Apply the same offsets at the game
// pavement (-.58). The run is on the right, descending away from the door.
// Tread count, metal sections and rail thickness are interpolated.
function sideEntrance(f,cells,base,dem,grid){
  const {p,n,builder,a,c,at}=f;
  const strip=tint('a9a4aa'),aluminium=tint('4b4547'),pale=tint('deddd7');
  const quad=(k,A,B,C,D,N,col)=>builder.addQuad(k,A,B,C,D,[0,0],[1,0],[1,1],[0,1],N,col);
  let y=-2;
  for(const {l,r,b,t,kind} of cells){
    const door=kind==='door',d=door?-.74:-.47;
    f.face(4.29,7.06,y,b,.013,strip);
    f.face(4.29,l,b,t,.013,strip);f.face(r,7.06,b,t,.013,strip);
    f.side(l,b,t,d,.013,1,grey);f.side(r,b,t,d,.013,-1,grey);
    f.slab(l,r,t,d,.013,[0,-1,0],grey);f.slab(l,r,b,d,.013,[0,1,0],grey);
    f.face(l,r,b,t,d,aluminium);
    const split=door?1.88:5.54;
    for(const [s,h] of [[b+.069,split-.042],[split+.042,t-.068]]){
      f.face(l+.059,r-.059,s,h,d+.013,undefined,door?'shopGlass':'winGlassModern');
    }
    if(door){
      f.box(5.56,5.62,b,t,d+.014,d+.063,aluminium);
      f.box(5.65,5.69,1.22,1.54,d+.015,d+.11,steel);
    }else f.box(l-.027,r+.027,b-.048,b,d,.092,grey);
    y=t;
  }
  f.face(4.29,7.06,y,7.75,.013,strip);
  const l=4.26,r=8.53,v=2.39,h=3.10,k=2.78;
  const A=p(l,h,0),B=p(r,h,0),C=p(r,k,v),D=p(l,k,v);
  const E=p(l,h-.12,0),F=p(r,h-.12,0),G=p(r,k-.12,v),H=p(l,k-.12,v);
  const slope=(h-k)/v,len=Math.hypot(1,slope),up=[n[0]*slope/len,1/len,n[2]*slope/len];
  quad('anthraciteMetal',A,D,C,B,up);
  quad('plasterClean',E,F,G,H,up.map(x=>-x),pale);
  quad('plasterClean',H,G,C,D,n,pale);
  quad('plasterClean',A,E,H,D,[-a,0,-c],pale);
  quad('plasterClean',B,C,G,F,[a,0,c],pale);
  const start=4.57,edge=6.56,end=7.85,depth=1.57;
  const foot=dem.surfaceAt(...at(end,.78))-base;
  f.box(start,edge,-1.05,.38,.001,depth,grey);
  for(let j=0;j<5;j++){
    const u=edge+(end-edge)*j/5,t=.38+(foot-.38)*(j+1)/6;
    f.box(u,u+(end-edge)/5,-1.05,t,.001,depth,grey);
  }
  for(const u of [4.61,6.45,7.71])f.box(u-.03,u+.03,-.91,2.85,1.47,1.53,steel);
  for(let i=0;i<8;i++){
    const u=4.66+i*.24;
    f.box(u-.016,u+.016,.38,1.34,1.48,1.52,steel);
  }
  f.box(4.58,6.57,1.3,1.36,1.46,1.54,aluminium);
  f.box(4.58,4.64,1.3,1.36,.018,1.51,aluminium);
  for(const u of [.52,1,1.44])f.box(4.59,4.63,.37,1.32,u-.02,u+.02,steel);
  const P=p(edge,1.3,1.5),Q=p(end,foot+1,1.5),R=p(end,foot+1.06,1.5),S=p(edge,1.36,1.5);
  quad('plasterClean',P,Q,R,S,n,aluminium);
  quad('plasterClean',Q,P,S,R,n.map(x=>-x),aluminium);
  grid?.addPolygon([at(start,0),at(start,depth),at(end,depth),at(end,0)]);
}

export function renderPremises51(b,i,builder,base,dem,grid){
  if(b.i===3668&&i===0&&b.p.length===8&&!(b.f?.[i]&1)&&b.h>=7.48)
    return schoolLanding(b,builder,base,dem,grid);
  if(b.i===4731&&b.roof52?.steps86&&daxnerRecess86(b,i,builder,base))return true;
  if(b.i===934&&loadingWalls[i]&&b.p.length===24&&b.h>7.55&&!(b.f?.[i]&1))
    return loadingWall(localFacade47(b,i,builder,base),i,base,b.h);
  const key=b.i+'_'+i,plan=plans[key];
  if(!plan||(b.f?.[i]&1))return false;
  const f=localFacade47(b,i,builder,base),{x,z,a,c,n,L}=f;
  const cells=plan[1].map(([l,r,bottom,t,kind])=>({l,r,b:bottom??dem.surfaceAt(...f.at((l+r)*.5,0))-base-.04,t,kind}));
  const top=key==='4731_11'&&b.roof52?.steps86?7.47:b.h;
  perforatedWall(builder,[x,z],[a,c],n,L,base,-3,top,cells,tint(plan[0]));
  if(key==='3668_1'){sideEntrance(f,cells,base,dem,grid);return true;}
  if(key==='4731_11'||key==='4731_20'){daxnerWall(f,i,cells);return true;}
  for(const s of cells){
    inset(f,s,b.i);
    if(key==='3208_0'||key==='3208_1'||key==='3208_2'&&s.l<1){
      f.face(s.l,s.r,s.b,s.t,-.107,steel);
      f.face(s.l+.05,s.r-.05,s.b+.08,s.t-.08,-.095,undefined,'winGlassModern');
      if(s.kind==='door')f.box(2.94,3.03,s.b,s.t,-.095,-.03,steel);
      else f.box(s.l,s.r,3.37,3.44,-.095,-.026,steel);
    }
    if(key==='3836_1'||key==='1608_2'&&s.kind==='gate'){
      f.face(s.l,s.r,s.b,s.t,-.108,grey);
      const mid=(s.r+s.l)*.5;
      f.face(mid-.028,mid+.028,s.b,s.t,-.099,steel);
    }
  }
  if(key==='3208_0'){
    skylights(f,b.h);
    f.box(0,L,5.17,5.45,-.04,3.24,grey);
    f.face(0,L,5.19,5.42,3.25,dark);
  }
  if(key==='3208_2'){
    f.face(3.5,L,.08,.54,.009,grey);
    f.box(.04,L-.06,4.12,4.46,-.08,.24,grey);
  }
  if(key==='3836_1')f.box(24.43,29.49,3.12,3.46,-.04,.86,tint('894c36'));
  if(key==='4911_2')f.box(13.45,19.94,3.37,3.64,-.03,1.12,grey);
  if(key==='5071_1')f.box(16.89,19.27,2.57,2.84,-.03,.86,grey);
  return true;
}

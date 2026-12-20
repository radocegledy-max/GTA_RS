import {Color} from 'three';
import {localFacade47,inset} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

const tint=h=>new Color('#'+h).toArray();
const chalk=tint('e7e5df'),steel=tint('616870'),pearl=tint('c0c6c8'),iron=tint('444746');
const day=tint('c3bbac'),cream=tint('e5dfd1'),peach=tint('daa389'),rose=tint('dab7ad');
const rect=(x,w,b,t)=>({l:x-w/2,r:x+w/2,b,t});
const row=(xs,w,b,t)=>xs.map(x=>rect(x,w,b,t));
const door=(x,w,t)=>({...rect(x,w,null,t),kind:'door'});
const gate=(x,w,t)=>({...rect(x,w,null,t),kind:'gate'});
const repeated=(count,start,step)=>Array.from({length:count},(_,j)=>start+j*step);
const sites={
  859:[9,-1196.9,164.9,9.42],
  939:[27,-1215.7,210.5,5.41],
  1608:[12,-698,460.5,3.66],
  1797:[5,-1510.8,266.1,11.98],
  4372:[6,-495.7,-471.9,4.89]
};
function match(b){
  const r=sites[b.i];
  return r&&b.c==='commercial'&&b.p.length===r[0]&&b.p[0][0]===r[1]&&b.p[0][1]===r[2]&&Math.abs(b.h-r[3])<.01;
}
// The west block has a three-level window grid. In the clear area
// near U=20–27 all three rows align. Continue it behind the crowns
// between the visible end bays. The end wall has a single stair axis.
const axes=[2.6,4.91,6.52,8.52,10.43,12.58,14.4,16.42,18.3,20.55,22.43,24.3,26.61,28.27,30.28,32.73];
const fronts={
  '859_6':[day,[door(7.59,1.39,2.38),rect(7.59,1.13,4.02,5.42),rect(7.59,1.13,7.05,8.45)]],
  '859_7':[day,[.81,3.82,6.84].flatMap(h=>row(axes,1.08,h,h+1.4))],
  // 939_11 and 939_13. The upper return continues under the existing
  // stepped roof. Only the clear door-side and outer bays are measured.
  '939_11':[cream,[rect(1.59,1.14,2.44,3.77)]],
  '939_13':[cream,row([1.51,4.55,13.21],1.29,2.39,3.83)],
  // 1608_4: a flat two-leaf steel door, flanked by grilles.
  '1608_2':[peach,[gate(2.55,3.44,2.98),rect(7.63,1.44,2.05,3.07)]],
  '1608_4':[peach,[...row([2.07,8.57],1.41,2.06,3.01),gate(5.18,3.19,2.93)]],
  '1608_6':[peach,row([1.66,3.97,6.38],1.33,2.06,3.22)],
  // SRF1 drives 3 and 4: glazing at 2.64–6.82 above ground,
  // +0.34 to +0.04 m in depth (drive 4: +0.41 to +0.13).
  // Set a common datum for the ten bays, including the end on a slope.
  '1797_0':[chalk,row(repeated(10,2.3,3),2.27,2.53,6.68)
    .map(s=>({...s,revealDepth:.30,lights:2}))],
  '1797_1':[pearl,[]],
  '1797_4':[chalk,[]],
  '4372_2':[rose,row([2.14,4.15,6.19],1.01,1.71,3.46)],
  '4372_3':[rose,[]]
};
function grille(f,s){
  if(s.kind==='gate'){
    const mid=(s.l+s.r)/2;
    f.face(s.l,s.r,s.b,s.t,-.107,pearl);
    f.face(mid-.019,mid+.019,s.b,s.t,-.1,steel);
    f.box(mid-.21,mid-.08,s.b+.94,s.b+.984,-.1,-.04,iron);
    return;
  }
  for(let k=1;k<7;k++){
    const u=s.l+(s.r-s.l)*k/7;
    f.face(u-.013,u+.013,s.b,s.t,-.027,iron);
  }
  for(let k=1;k<4;k++){
    const h=s.b+(s.t-s.b)*k/4;
    f.face(s.l,s.r,h-.011,h+.011,-.024,iron);
  }
}

// Distinct 3.2 m deep lower wing against the street wall. SRF1 also
// sees a narrow line of fencing at depth 5.7 m. Do not extend to it.
function gymWing(f,grid){
  const l=.08,r=20.12,d=3.19;
  f.box(l,r,-2,3.64,-.02,d,chalk);
  f.box(l-.03,r+.03,3.64,3.84,-.03,d+.06,steel);
  f.face(l,r,2.63,3.12,d+.012,pearl);
  grid.addPolygon([f.at(l,0),f.at(l,d),f.at(r,d),f.at(r,0)]);
}
export function renderPlantFace58b(b,i,builder,base,dem,grid){
  const key=b.i+'_'+i,plan=fronts[key];
  if(!plan||b.f?.[i]&1||!match(b))return false;
  const f=localFacade47(b,i,builder,base),{x,z,a,c,n,L}=f;
  const cells=plan[1].map(s=>({...s,b:s.b??dem.surfaceAt(...f.at((s.r+s.l)/2,0))-base-.042}));
  perforatedWall(builder,[x,z],[a,c],n,L,base,-3,b.h,cells,plan[0]);
  for(const s of cells){
    inset(f,s,b.i);
    if(b.i===1608)grille(f,s);
    if(key==='1797_0'){
      for(const h of [4.67,5.34])f.box(s.l,s.r,h-.04,h+.04,-.3,-.24,chalk);
    }
    if(b.i===4372){
      f.face(s.l,s.r,s.t-.43,s.t-.365,-.1,pearl);
      f.box(s.l-.053,s.r+.053,s.b-.055,s.b,-.055,.098,steel);
    }
  }
  if(key==='1608_4'){
    // 22 green and 12 grey returns at the right end of the gate wall.
    // The small plate on the photograph is not legible.
    f.face(9.26,10.08,.61,1.10,.035,tint('649487'));
    f.face(9.39,9.92,1.11,1.74,.021,tint('c8c9ce'));
    f.face(0,3.56,-.1,.55,.013,tint('996867'));
    f.face(6.78,L,-.1,.55,.013,tint('996867'));
  }else if(key==='1608_2'||key==='1608_6'){
    const depth=i===2?.55:.61;
    // The scanner resolves a dark projecting edge beneath both pitches.
    // Terminate the lateral returns at the perpendicular wing.
    const l=i===2?0:depth,r=i===2?L-depth:L;
    f.box(l,r,3.19,3.34,-.012,depth,tint('563937'));
    const rise=b.h-3.34,size=Math.hypot(depth,rise);
    const normal=[f.n[0]*rise/size,depth/size,f.n[2]*rise/size];
    f.builder.addQuad('plasterClean',f.p(l,3.34,depth),f.p(r,3.34,depth),
      f.p(r,b.h,0),f.p(l,b.h,0),[0,0],[L/3,0],[L/3,.2],[0,.2],normal,tint('ae6b68'));
    for(const [u,sign]of [[l,-1],[r,1]]){
      const end=f.p(u,3.34,depth),top=f.p(u,b.h,0);
      f.builder.addTri('plasterClean',f.p(u,3.34,0),sign>0?top:end,sign>0?end:top,
        [0,0],[.1,0],[0,.1],[f.a*sign,0,f.c*sign],tint('563937'));
    }
  }
  if(key==='1797_0'){
    // At 9.46 m above the playing field the fascia steps 35 cm
    // outwards. Only the two end piers continue to the high gables.
    for(const u of [.46,L-.38])f.box(u-.192,u+.192,-.12,b.h,-.02,.16,pearl);
    f.face(.62,L-.55,8.13,9.33,.012,steel);
    f.box(.62,L-.55,9.31,10.05,-.01,.35,pearl);
    f.box(.62,L-.55,10.05,10.5,-.01,.44,steel);
  }
  if(key==='1797_4')gymWing(f,grid);
  if(key==='1797_1'){
    // Neutral mounting surface on the measured four-panel banner area.
    // The operator can supply its artwork via the existing studio.
    f.box(7.26,17.22,1.33,11.21,-.01,.046,steel);
    for(const l of [7.31,12.265])for(const h of [1.38,6.3])
      f.face(l,l+4.9,h,h+4.84,.054,pearl);
    f.box(19.92,20.55,2.84,b.h,-.02,.13,tint('946e68'));
  }
  return true;
}
export function renderPlantRoof58b(b,builder,top){
  if(b.i!==939||!match(b))return;
  // Roof rectangle U=12.4–18.9, V=12.6–18.2 in the orthophoto. The
  // near face has 99 points above 9.2 m. Preserve the stepped deck.
  const f=localFacade47(b,6,builder,top-b.h);
  f.box(.64,7.11,8.99,11.97,-18.68,-13.1,cream);
  f.box(.575,7.175,11.97,12.11,-18.745,-13.035,steel);
}

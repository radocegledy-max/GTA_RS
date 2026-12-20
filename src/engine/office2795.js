import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Parkovisko pri Bille. XGRIDS 1778491071.597008, 1778491074.095455,
// registered facade 2795_3 and GKÚ/NLC HRES. See office2795_check.py.
// The front keeps the eleven independent depths fitted by photoGeometry.
const length=Math.hypot(92.3,51.7),tx=-92.3/length,tz=-51.7/length;
const eave=12.56,ridge=17.4;
const matches=b=>b?.i===2795&&b.c==='commercial'&&!b.zbgis&&!b.ho?.length&&!b.square&&
  (b.p?.length===5||b.p?.length===15)&&b.p[0][0]===-8.3&&b.p[2][1]===345.4;

export function prepareOffice2795(b){
  if(!matches(b))return false;
  b.office2795=true;
  b.h=b.reviewedEave=eave;
  b.surveyRidge=ridge;
  b.rise=4.84;
  b.rf={m:'hip',e:b.p};
  b.calibrated=false;
  b.estimate={source:'scan',h:eave};
  delete b.ringHeights;
  return true;
}
const paint=h=>new Color('#'+h).toArray();
const ochre=paint('d49e63'),grey=paint('867d76'),red=paint('9d4240'),dark=paint('534335');
const up=[0,1,0],down=[0,-1,0];
const windows=(xs,w,b,t)=>xs.map(x=>({l:x-w/2,r:x+w/2,b,t}));
const station=([x,z])=>(x-92.1)*tx+(z-330.2)*tz;

// Apertures in source pixels, excluding covered bays. Keep the two
// advertising fields in the original sample, never infer panes beneath.
const wide=[278,386,494,602,710,818,926,1034,1142,1250,1358,1480,1589,1697,1806,1915,2023,2131,2238];
const narrow=[2775,2849,2921,2994,3065,3138,3210,3282,3354,3426,3495,3567];
const px=u=>u/3809*length,Y=row=>13.02-row*.0255;
const rows=[
  [wide,83,353,439,.10],[wide.filter(x=>x<1400||x>1760),83,226,274,.17],
  [wide.filter(x=>x<1400||x>1760),83,101,149,.17],
  [narrow.slice(0,10),38,341,425,.17],[narrow.slice(0,10),38,217,261,.17],
  [narrow.slice(0,10),38,90,137,.17]
];
const apertures=rows.flatMap(([xs,w,y,t,d])=>windows(xs.map(px),px(w),Y(t),Y(y)).map(q=>({...q,d})));
function photoWall(f,base,first,last,ready){
  const scale=f.L/(last-first);
  const x=u=>(u-first)*scale;
  const uv=(a,h)=>[(first+a/scale)/length,1-(13.02-h)/(.0255*495)];
  const material=ready?'scanAtlas_photo_2795_3':'plasterClean';
  const holes=apertures.filter(q=>q.r>first&&q.l<last);
  const lines=[0,f.L,...holes.flatMap(q=>[x(q.l),x(q.r)]),
    ...[px(42),px(451)].map(x)].filter(s=>s>=0&&s<=f.L);
  const cuts=[...new Set(lines)].sort((a,b)=>a-b);
  f.face(0,f.L,-2,Y(475),0,grey);
  function portion(l,r,b,t,d,pane){
    if(t<=b)return;
    const u=(first+(l+r)/2/scale)*3809/length;
    // The photographed car at the far left is not part of the building.
    if(!ready||u<42||(u<451&&t<=Y(403))){
      f.face(l,r,b,t,-d,pane?undefined:red,pane?'sashPane':'plasterClean');
      return;
    }
    f.builder.addQuad(material,f.p(l,b,-d),f.p(r,b,-d),f.p(r,t,-d),f.p(l,t,-d),
      uv(l,b),uv(r,b),uv(r,t),uv(l,t),f.n);
  }
  for(let j=1;j<cuts.length;j++){
    const l=cuts[j-1],r=cuts[j],mid=(l+r)/2;
    let low=Y(475);
    const strip=(b,t,d,pane)=>{
      if(b<Y(403)&&t>Y(403)){
        portion(l,r,b,Y(403),d,pane);
        portion(l,r,Y(403),t,d,pane);
      }else portion(l,r,b,t,d,pane);
    };
    for(const q of holes.filter(q=>x(q.l)<=mid&&mid<x(q.r)).sort((a,b)=>a.b-b.b)){
      strip(low,q.b,0,false);
      strip(q.b,q.t,q.d,true);
      f.slab(l,r,q.b,-q.d,0,up,dark);
      f.slab(l,r,q.t,-q.d,0,down,dark);
      if(l===x(q.l))f.side(l,q.b,q.t,-q.d,0,1,dark);
      if(r===x(q.r))f.side(r,q.b,q.t,-q.d,0,-1,dark);
      low=q.t;
    }
    strip(low,12.35,0,false);
  }
}

function plain(f,base,bays,tint){
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-2,eave,bays,tint);
  for(const {l,r,b,t} of bays){
    f.face(l,r,b,t,-.16,undefined,'sashPane');
    f.side(l,b,t,-.16,0,1,grey);f.side(r,b,t,-.16,0,-1,grey);
    f.slab(l,r,b,-.16,0,up,dark);f.slab(l,r,t,-.16,0,down,dark);
    if(r-l>1.8)f.box((l+r)/2-.036,(l+r)/2+.036,b,t,-.155,-.084,dark);
  }
}

export function renderOffice2795(b,builder,base,mats){
  if(!b.office2795||!matches(b)||b.rf?.m!=='hip')return false;
  base+=b.h-eave;
  const f=i=>localFacade47(b,i,builder,base);
  const last=b.p.length-1;
  for(let i=3;i<last;i++)photoWall(f(i),base,station(b.p[i]),station(b.p[i+1]),!!mats.scanAtlas_photo_2795_3);

  // The neighbouring store masks the first level at the east end.
  const east=f(2),eastX=[4.5,7.11,9.72,12.33].map(v=>17.46-v);
  plain(east,base,[...windows(eastX,2.1,9.08,10.48),...windows(eastX.slice(0,3),2.1,5.99,7.4)],paint('cfaa89'));
  const west=f(last),westX=[2.52,4.32,6.12,7.94,9.76,11.56,13.4].map(v=>v-(b.p.length===15 ? .12 : 0));
  plain(west,base,[[1.94,4.12],[5.98,7.48],[9.1,10.58]].flatMap(([y,t])=>windows(westX,1.08,y,t)),ochre);
  const rear=f(0),toRear=xs=>xs.map(u=>(105.73-u)*rear.L/101.9);
  const rearWide=[21.2,24.21,27.22,30.23,33.24,36.25,39.26,45.6,48.6,51.6,54.6,57.6,60.6,63.6,66.6,69.6];
  const narrowX=toRear([78.56,80.54,82.52,84.5,86.48,88.46,90.44]);
  plain(rear,base,[...windows(toRear(rearWide),2.12,9.27,10.78),
    ...windows(toRear([21.2,24.21,27.22,30.23,33.24,36.25,39.26,48.6,60.6,63.6,66.6,69.6]),2.12,6.04,7.53),
    ...windows(narrowX,1.12,9.08,10.58),...windows(narrowX,1.12,5.98,7.48),...windows(narrowX,1.12,1.94,4.12)
  ],paint('cdb58e'));
  rear.face(67.9,rear.L,-1.7,5.62,.007,grey);
  plain(f(1),base,[],grey);

  const pt=(u,v,h)=>[92.1+tx*u+tz*v,base+h,330.2+tz*u-tx*v];
  // The measured pitch crosses the wall at 12.56 m and drops a further
  // 46 cm over the front eaves. Extend the hip past both end walls.
  const A=pt(-.64,-.55,12.1),B=pt(length+.55,-.55,12.1),C=pt(length+.55,17.92,eave),D=pt(-.64,17.92,eave);
  const P=pt(8.7,8.65,ridge),Q=pt(96.9,8.65,ridge);
  const roof=(a,b,c,tint)=>builder.addTri('plasterClean',a,b,c,...[a,b,c].map(p=>[p[0]/4,p[2]/4]),up,tint,true);
  const silver=paint('a4aaad'),rust=paint('93716a');
  roof(A,B,Q,silver);roof(A,Q,P,silver);roof(D,C,Q,silver);roof(D,Q,P,silver);
  roof(A,D,P,rust);roof(B,C,Q,rust);
  const lip=p=>[p[0],p[1]-.12,p[2]];
  builder.addQuad('roofSoffit',lip(A),lip(B),lip(C),lip(D),[0,0],[22,0],[22,4],[0,4],down);
  for(const [a,b,n] of [[A,B,f(3).n],[B,C,west.n],[C,D,rear.n],[D,A,east.n]]){
    builder.addQuad('plasterClean',lip(a),lip(b),b,a,[0,0],[1,0],[1,1],[0,1],n,dark);
  }
  for(let i=0;i<b.p.length;i++){
    const wall=f(i),top=i>=3&&i!==last?12.31:eave;
    wall.box(0,wall.L,top-.24,top,-.05,.14,grey);
  }

  // The rear roof room is five metres below the unregistered pass 24.
  const axis=localFacade47({p:[[92.1,330.2],[-.2,278.5]]},0,builder,base);
  axis.box(40.91,45.59,eave,18.05,-16.68,-12.1,grey);
  axis.box(40.79,45.72,18.05,18.2,-16.81,-12.02,dark);
  builder.antennaPass?.(true);
  for(const u of [29.06,37.03])axis.box(u-.069,u+.069,17.16,18.68,-8.76,-8.59,dark);
  builder.antennaPass?.(false);
  return true;
}

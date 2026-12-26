// v85: loggias of family houses. The outline of these houses in the map runs
// along the wall with the windows; side walls, slabs and the attic stand about
// a metre in front of it (sections through the ground scan of 2026). They used
// to be drawn as balconies hung on a flat wall. loggias85.json, metres along
// the wall and above the street:
//   F front plane, K back plane of the loggia, both from the wall of the plan
//   box [l,r,b,t]    body that stands out; b null = down to the ground
//   holes [l,b,r,t]  openings of the loggias in the front; b null = to the ground
//   decks [l,r,y]    walking level of a slab inside such an opening
//   rails [l,r,y,style,#]   bars | slats | planks | glass
//   back / front / base     openings on the back wall, the front of the body and
//                    the wall of the plan: w|d [l,b,r,t], g [l,b,r,t,#]; a door with b null
//                    stands on the ground, d [l,null,r,t,#] is a solid leaf
//   base also means that this layer draws the whole wall; without it only the
//   body is added in front of the wall the other layers draw
//   c, in, edge      colours: wall, inside of the loggia, edge of the body
//   trim, dark       colour of the casings, dark frames of the windows
//   side             colour of the side walls of the body
// `lift` {building: wall head}: flat roofs that stood lower than both scans
// show; the head is the attic of the airborne scan above the local ground.
//   src, est         photograph; what on the wall is an estimate
import data from '../data/loggias85.json' with {type:'json'};
import {perforatedWall} from './facadePlan.js';
import {tint74} from './houses74.js';
import {also76} from './facades76.js';
import {TRIM80} from './bases80.js';

const PLAIN='plasterClean',THICK=.16;
const byHouse=new Map();
for(const [key,w] of Object.entries(data.walls)){
  const id=+key.split('_')[0];
  byHouse.set(id,[...(byHouse.get(id)??[]),w]);
}
export function wall85(b,i){
  const list=byHouse.get(b.partOf??b.i);
  if(!list||!b.p||!b.loggia85)return null;
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length],L=Math.hypot(a-x,c-z);
  return list.find(w=>Math.hypot(w.a[0]-x,w.a[1]-z)<.25&&Math.abs(w.L-L)<.4)??null;
}
// Openings of older layers do not belong on a wall this layer draws whole.
also76.push((b,x,z)=>byHouse.has(b.partOf??b.i)&&!!b.p?.some(([x0,z0],i)=>{
  if(!wall85(b,i)?.base)return false;
  const [x1,z1]=b.p[(i+1)%b.p.length],L=Math.hypot(x1-x0,z1-z0),t=((x-x0)*(x1-x0)+(z-z0)*(z1-z0))/L;
  return t>-.1&&t<L+.1&&Math.abs((x-x0)*(z1-z0)-(z-z0)*(x1-x0))/L<.4;
}));

// Start-up step, before the finishing layers read the wall heads. It switches
// the layer on: a bare model keeps the walls of the older surveys.
export function useLoggias85(models){
  const done=[];
  for(const b of models){
    if(byHouse.has(b.partOf??b.i)){b.loggia85=true;for(const w of b.surveyWings??[])w.loggia85=true;}
    const h=data.lift[b.i];
    // Only a lift within reach of the measurement, never an edited house.
    if(!h||b.rf?.m!=='flat'||b.partOf!=null||h<=b.h||h-b.h>1.3)continue;
    b.h=h;b.estimate={h,source:'scan'};
    done.push(b.i);
  }
  return done;
}

// Returns true when the wall is finished, false when the usual layers go on.
export function loggia85(b,i,k){
  const w=wall85(b,i);
  // The body closes a step of the plan: its side wall stays inside.
  if(!w)return !!(b.p&&wall85(b,(i+1)%b.p.length)?.notch);
  const {builder,yStreet,dem,glass,trim,dark,iron,addDoor}=k;
  const [x0,z0]=b.p[i],[x1,z1]=b.p[(i+1)%b.p.length],L=Math.hypot(x1-x0,z1-z0);
  const t=[(x1-x0)/L,(z1-z0)/L],n=[-t[1],t[0]],rot=Math.atan2(n[0],n[1]);
  const N=[n[0],0,n[1]],T=[t[0],0,t[1]],B=[-t[0],0,-t[1]],UP=[0,1,0],DOWN=[0,-1,0];
  const P=(u,y,d=0)=>[x0+t[0]*u+n[0]*d,yStreet+y,z0+t[1]*u+n[1]*d];
  const groundAt=(u,d=0)=>dem.surfaceAt(x0+t[0]*u+n[0]*d,z0+t[1]*u+n[1]*d)-yStreet;
  const box=(pool,u,y,d,bw,bh,bd)=>pool.pushBox(x0+t[0]*u+n[0]*d,yStreet+y,z0+t[1]*u+n[1]*d,bw,bh,bd,rot);
  const wallC=tint74(w.c),inC=tint74(w.in??w.c),edgeC=tint74(w.edge??w.c),sideC=tint74(w.side??w.c);
  // Quads carry the grain of the plaster in metres on whichever plane they lie.
  const front=(c,l,r,y0,y1,d,key=PLAIN)=>builder.addQuad(key,P(l,y0,d),P(r,y0,d),P(r,y1,d),P(l,y1,d),[l/4.2,y0/4.2],[r/4.2,y0/4.2],[r/4.2,y1/4.2],[l/4.2,y1/4.2],N,c);
  const side=(c,u,y0,y1,d0,d1,m,key=PLAIN)=>builder.addQuad(key,P(u,y0,d0),P(u,y0,d1),P(u,y1,d1),P(u,y1,d0),[d0/4.2,y0/4.2],[d1/4.2,y0/4.2],[d1/4.2,y1/4.2],[d0/4.2,y1/4.2],m,c);
  const flat=(c,l,r,y,d0,d1,m,key=PLAIN)=>builder.addQuad(key,P(l,y,d0),P(r,y,d0),P(r,y,d1),P(l,y,d1),[l/4.2,d0/4.2],[r/4.2,d0/4.2],[r/4.2,d1/4.2],[l/4.2,d1/4.2],m,c);
  const solid=(c,l,r,y0,y1,d0,d1,key)=>{
    front(c,l,r,y0,y1,d1,key);flat(c,l,r,y1,d0,d1,UP,key);flat(c,l,r,y0,d0,d1,DOWN,key);
    side(c,l,y0,y1,d0,d1,B,key);side(c,r,y0,y1,d0,d1,T,key);
  };
  // Doors and the boards of railings are no wall paint: in the plaster bucket
  // paint69() would repaint them and finish80() mix the plinth from them.
  const LOW=-3,frame=w.dark?dark:trim;
  const F=w.F,K=w.K,[bl,br,bb,bt]=w.box??[0,L,null,b.h],foot=bb??LOW;
  const holes=(w.holes??[]).map(([l,bo,r,to])=>({l,r,b:bo??LOW+.02,t:to,open:bo==null}));

  const opening=([kind,l,y0,r,y1,hex],d)=>{
    const u=(l+r)/2;
    if(kind==='g'){
      const g=Math.min(groundAt(l+.1,d),groundAt(r-.1,d)),c=tint74(hex),shade=c.map(v=>v*.5);
      solid(c,l,r,g-.1,y1,d,d+.045,TRIM80);
      for(let j=1,m=Math.round((y1-g)/.48);j<m;j++){const y=g+(y1-g)*j/m;front(shade,l+.02,r-.02,y-.012,y+.012,d+.05,TRIM80);}
      for(const s of [l,r])box(frame,s,(g+y1)/2,d+.03,.07,y1-g,.1);
      box(frame,u,y1+.03,d+.03,r-l+.07,.07,.1);
      return;
    }
    if(kind==='d'&&y0==null){
      const g=groundAt(u,d);
      if(hex){
        const c=tint74(hex);
        front(c,l,r,g,y1,d+.02,TRIM80);
        for(const s of [l,r])box(frame,s,(g+y1)/2,d+.03,.07,y1-g,.1);
        box(frame,u,y1+.03,d+.03,r-l+.07,.07,.1);
        front(c.map(v=>v*.35),u-(r-l)*.12,u+(r-l)*.12,g+.9,y1-.3,d+.026,TRIM80);
        box(iron,r-.16,g+1.05,d+.06,.035,.3,.05);
        return;
      }
      addDoor(x0+t[0]*u+n[0]*d,yStreet+g,z0+t[1]*u+n[1]*d,n[0],n[1],t[0],t[1],rot,r-l,y1-g);
      return;
    }
    const bw=r-l,bh=y1-y0,y=(y0+y1)/2,leaves=Math.max(1,Math.round(bw/.95)),fw=.055;
    box(glass,u,y,d+.018,bw-.015,bh-.015,.028);
    for(const s of [-1,1]){
      box(frame,u+s*(bw-fw)/2,y,d+.045,fw,bh,.06);
      box(frame,u,y+s*(bh-fw)/2,d+.045,bw-2*fw,fw,.06);
    }
    for(let j=1;j<leaves;j++)box(frame,l+bw*j/leaves,y,d+.045,.07,bh-2*fw,.055);
    if(kind==='w'&&!w.trim)box(frame,u,y0-.02,d+.06,bw+.1,.04,.13);
    if(w.trim){
      const c=tint74(w.trim),m=.12,e=d+.03;
      front(c,l-m,l,y0-(kind==='w'?m:0),y1+m,e);front(c,r,r+m,y0-(kind==='w'?m:0),y1+m,e);
      front(c,l,r,y1,y1+m,e);if(kind==='w')front(c,l,r,y0-m,y0,e);
    }
  };
  const plinth=(l,r,d)=>{if(w.plinth)front(tint74(w.plinth[1]),l,r,LOW,w.plinth[0],d);};

  if(w.base){
    // A loggia cut into the house opens the wall of the plan itself.
    if(F>.02&&K<0){
      // Body in front and loggia behind the plan: the one opening starts at the
      // corner, so the wall is what is left above and beside it.
      const q=holes[0];
      front(wallC,0,q.r,q.t,b.h,0);front(wallC,q.r,L,LOW,b.h,0);
    }else perforatedWall(builder,[x0,z0],t,N,L,yStreet,LOW-.05,b.h,F>.02?[]:holes,wallC);
    plinth(0,L,.012);
    for(const q of w.base)opening(q,.005);
  }
  if(F>.02){
    // The body in front of the wall; `notch` closes a step of the plan behind it.
    const W=br-bl,D=w.notch??0;
    perforatedWall(builder,P(bl,0,F).filter((_,j)=>j!==1),t,N,W,yStreet,foot,bt,holes.map(q=>({...q,l:q.l-bl,r:q.r-bl})),edgeC,PLAIN,(x,y)=>[(x+bl)/4.2,y/4.2]);
    side(sideC,bl,foot,bt,bl<0?-D:0,F,B);side(w.notch?wallC:sideC,br,foot,bt,0,F,T);
    flat(edgeC,bl,br,bt,-.25,F,UP);
    if(bl<0&&D)flat(edgeC,bl,0,bt,-D,-.25,UP);
    if(bb!=null)flat(edgeC,bl,br,bb,0,F,DOWN);
  }
  for(const q of holes){
    front(inC,q.l,q.r,q.b,q.t,K);
    side(inC,q.l,q.b,q.t,K,F,T);side(inC,q.r,q.b,q.t,K,F,B);
    flat(inC,q.l,q.r,q.t,K,F,DOWN);
    if(!q.open)flat(inC,q.l,q.r,q.b,K,F,UP);
  }
  for(const [l,r,y] of w.decks??[])solid(edgeC,l,r,y-THICK,y,K,F+.03);
  for(const [l,r,y,d,hex] of w.canopy??[])solid(tint74(hex),l,r,y,y+.07,0,d);
  for(const q of w.back??[])opening(q,K);
  for(const q of w.front??[])opening(q,F);
  if(w.front&&w.plinth)plinth(bl,br,F+.012);
  for(const [l,r,y,style,hex] of w.rails??[]){
    const d=F-.05,m=Math.max(1,Math.round((r-l)/1.5)),c=tint74(hex??'#808080');
    box(iron,(l+r)/2,y+.98,d,r-l,.045,.045);
    for(let j=0;j<=m;j++)box(iron,l+.02+(r-l-.04)*j/m,y+.49,d,.04,.98,.04);
    if(style==='slats')for(let j=0;j<4;j++)solid(c,l,r,y+.12+.21*j,y+.26+.21*j,d+.02,d+.045,TRIM80);
    else if(style==='planks'){const q=Math.round((r-l)/.16);for(let j=0;j<q;j++){const a=l+(r-l)*j/q;solid(c,a+.02,a+.125,y+.1,y+.9,d+.02,d+.04,TRIM80);}}
    else if(style==='glass')for(let j=0;j<m;j++){const a=l+(r-l)*j/m;solid(c,a+.08,a+(r-l)/m-.08,y+.22,y+.86,d-.01,d+.015,TRIM80);}
    else if(style==='steel')for(let j=1;j<5;j++)box(trim,(l+r)/2,y+.18*j,d,r-l,.022,.022);
    else for(let j=1,q=Math.round((r-l)/.13);j<q;j++)box(iron,l+(r-l)*j/q,y+.5,d,.016,.94,.016);
  }
  return !!w.base;
}

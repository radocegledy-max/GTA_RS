import earcut from 'earcut';
import {school610Bays} from './civicSurvey.js';
import {roofBox} from './rimava.js';
import {perforatedWall} from './facadePlan.js';

// Športová 1072/1. Ground in the street clouds around the gym is at
// 3.2–3.5 m, not zero. Its parapet is at 12.4 m, glass at 7.2–9.5 m.
// Classroom block: pavement 3.6 m, upper edge 18.3 m. The raised stair
// enclosure projects above this. Orthophoto confirms separate membranes,
// a dark pitched roof over the connecting hall and two low extensions.
const gym=9.12, hall=8.63, school=14.76, stair=16.39, annex=5.61;
const pale=[.79,.856,.868], blue=[.24,.39,.56], grey=[.54,.64,.69];
const plaster='plasterClean',trim='trimWhite',iron='anthraciteMetal';
const up=[0,1,0];

export function renderSchool610(b,builder,base,roofKey='roofFlatWhite',roofRgb){
  const p=b.p,scale=b.h/11.35;
  const y=h=>base+h*scale;
  const at=([x,z],h)=>[x,y(h),z];
  const quad=(key,a,b,c,d,n,tint,w,h)=>builder.addQuad(key,a,b,c,d,
    [0,0],[w/4,0],[w/4,h/4],[0,h/4],n,tint,true);
  function wall(a,c,top,i=-1,bottom=-2.4){
    const L=Math.hypot(c[0]-a[0],c[1]-a[1]);
    const dx=(c[0]-a[0])/L,dz=(c[1]-a[1])/L;
    const frame={x:a[0],z:a[1],dx,dz},n=[-dz,0,dx];
    const pos=(u,h,v=0)=>[a[0]+u*dx-v*dz,y(h),a[1]+u*dz+v*dx];
    const box=(key,u,v,h,t,w,d,tint)=>roofBox(builder,frame,u,v,y(h),y(t),w,d,key,tint);
    const panel=(key,u,r,h,t,v,tint)=>quad(key,pos(u,h,v),pos(r,h,v),pos(r,t,v),pos(u,t,v),n,tint,r-u,t-h);
    const tint=i===27?[.26,.45,.53]:i===33||i===32?blue:i===0||i===6||i===10?grey:pale;
    const cells=school610Bays(i,L);
    // Original inward corner at the Športová entrance, second door in
    // the low south wing. Ground-level positions are reconstructed.
    if(i===8||i===21){
      const x=L/2;
      if(i===21)cells.splice(0,cells.length);
      cells.push({l:x-1.24,r:x+1.24,b:.1,t:2.79,panes:2,door:true});
    }
    // On the annex pass pavement is near -1.0 m and the common
    // lintel at 2.2 m. The dark gate and three lights sit 0.3–0.4 m
    // behind the pale blue wall. Keep the existing street collision.
    if(i===27)cells.push({l:3.91,r:6.42,b:.07,t:3.23,gate:true});
    const foot=bottom<0 ? (cells.some(q=>q.door||q.gate)?.05:.45) : bottom;
    if(bottom<0)panel('plinthArch',0,L,bottom,foot,0);
    perforatedWall(builder,a,[dx,dz],n,L,base,foot*scale,top*scale,
      cells.map(q=>({...q,b:q.b*scale,t:q.t*scale})),tint);
    for(const {l,r,b:s,t,panes,door,gate} of cells){
      const depth=i===27?.35:i===36?.29:i===33?.22:i===18||i===3||i===5?.26:.15;
      const key=door ? iron:trim;
      panel(gate?iron:'winGlassModern',l,r,s,t,-depth);
      for(const u of [l,r]){
        const sign=u===l?1:-1;
        quad(plaster,pos(u,s),pos(u,t),pos(u,t,-depth),pos(u,s,-depth),
          [sign*dx,0,sign*dz],tint,depth,t-s);
      }
      for(const h of [s,t]){
        quad(trim,pos(l,h,-depth),pos(r,h,-depth),pos(r,h,.055),pos(l,h,.055),
          h===s?up:[0,-1,0],undefined,r-l,depth+.055);
        panel(key,l,r,h-.048,h+.048,-depth+.025);
      }
      if(gate){
        for(const x of [l,r])box(iron,x,-.13,s,t,.08,.36);
        continue;
      }
      for(let j=0;j<=panes;j++){
        const u=l+j*(r-l)/panes,w=j===0||j===panes?.069:.035;
        panel(key,u-w,u+w,s,t,-depth+.029);
      }
      if(i!==33){
        const cross=i===36?t-.99:t-.53;
        panel(key,l,r,cross,cross+.055,-depth+.03);
      }
      if(door){
        box(iron,(l+r)/2,.65,t+.19,t+.34,r-l+.98,1.61);
        for(const s of [-1,1])box(trim,(l+r)/2+.13*s,-.056,.89,1.42,.037,.052);
      }else box(iron,(l+r)/2,.045,s-.055,s+.01,r-l+.08,.146);
    }
    box(iron,L/2,.016,top-.125,top,L+.026,.155);
    if(i===3||i===5){
      box(plaster,L/2,.025,top-1.05,top-.15,L,.08,grey);
      for(const q of cells)box(trim,q.l-.12,.04,.45,top-1.06,.18,.12);
    }
    if(i===0||i===6||i===10){
      for(const q of cells)if(q.b<3)box(plaster,q.l-.16,.058,.45,top-.13,.22,.21,pale);
      box(plaster,L/2,.018,4.74,4.99,L,.08,blue);
    }
    if(i===12){
      for(const h of [3.39,6.79,10.19,13.59])box(plaster,L/2,.015,h,h+.28,L,.06,blue);
    }
    if([3,5,6,10,12,15,18,30,36].includes(i))box(iron,L-.11,.07,.29,top-.1,.09,.13);
  }
  const height=i=>i<=1?hall:i<=5?gym:i===6||i===10?hall:i<=9?3.53:
    i<=13?school:i<=16?7.04:i<=19?school:i<=31?annex:i<=35?stair:school;
  for(let i=0;i<p.length;i++)wall(p[i],p[(i+1)%p.length],height(i),i);

  function deck(ids,h){
    const plan=ids.map(i=>typeof i==='number'?p[i]:i);
    const tris=earcut(plan.flat());
    for(let i=0;i<tris.length;i+=3){
      const xyz=tris.slice(i,i+3).map(k=>plan[k]);
      builder.addTri(roofKey,...xyz.map(q=>at(q,h)),...xyz.map(([x,z])=>[x/5,z/5]),up,roofRgb);
    }
  }
  const mix=(a,c,f)=>a.map((v,k)=>v+(c[k]-v)*f);
  // End of gym projects 4.2 m into the hall. Share the actual cut
  // vertices so the roof, verge and end wall close without overlaps.
  const A=mix(p[6],p[5],-.219);
  deck([2,3,4,5,6,A],gym);
  deck([7,8,9,10],3.53);
  deck([14,15,16,17],7.04);
  deck([0,11,12,13,14,17,18,19,20,36,37],school);
  deck([20,21,22,23,24,25,26,27,28,29,30,31,32],annex);
  deck([20,32,33,34,35,36],stair);
  wall(p[6],A,gym,-1,hall);
  wall(A,p[2],gym,-1,hall);
  for(const [a,c,h,low] of [[7,10,hall,3.53],
    [0,11,school,hall],[14,17,school,7.04],[20,32,stair,annex],[36,20,stair,school]])
    wall(p[a],p[c],h,-1,low);

  const peak=10.72;
  const left=mix(p[0],p[11],.5),right=mix(p[1],p[2],.698);
  const span=q=>(q[0]-p[6][0])*(A[1]-p[6][1])-(q[1]-p[6][1])*(A[0]-p[6][0]);
  const mid=mix(left,right,span(left)/(span(left)-span(right)));
  const length=Math.hypot(right[0]-left[0],right[1]-left[1]);
  const dx=(right[0]-left[0])/length,dz=(right[1]-left[1])/length;
  const pitch=(q,r,s,t,f)=>{
    quad('roofSlate',at(q,hall),at(r,hall),at(s,peak),at(t,peak),
      [-f*dz*.267,.964,f*dx*.267],undefined,Math.hypot(r[0]-q[0],r[1]-q[1]),7.72);
  };
  pitch(p[0],p[1],right,left,1);
  // Small offsets at the projecting entrance also belong to the eave.
  // Keep the original three segments instead of bridging across them.
  const a=mix(left,mid,.224),c=mix(left,mid,.369);
  pitch(p[11],p[10],a,left,-1);
  pitch(p[10],p[7],c,a,-1);
  pitch(p[7],p[6],mid,c,-1);
  // The gym cuts the north pitch short. Stop the tiles along A→2
  // and flash the wedge, instead of drawing a second roof through it.
  const cut=9.79;
  quad('roofSlate',at(A,cut),at(p[2],cut),at(right,peak),at(mid,peak),
    [dz*.267,.964,-dx*.267],undefined,14.4,3.54);
  quad(plaster,at(A,gym),at(p[2],gym),at(p[2],cut),at(A,cut),[dz,0,-dx],pale,14.4,cut-gym);
  const verge=(q,r,s)=>builder.addTri(plaster,q,r,s,
    [0,0],[3,0],[2,1],[dx,0,dz],pale);
  verge(at(p[1],hall),at(p[2],hall),at(right,peak));
  verge(at(p[2],hall),at(p[2],cut),at(right,peak));
  verge(at(A,hall),at(A,cut),at(p[6],hall));
  roofBox(builder,{x:left[0],z:left[1],dx,dz},length/2,0,y(peak-.03),y(peak+.11),length,.24,iron);
}

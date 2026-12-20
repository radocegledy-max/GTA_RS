import {localFacade47} from './retail47.js';

// Mládeže 918/3. Reprojection onto the full end planes, not four
// separate elevations. SW: 1776946391.141848, 1776946394.439793.
// NE: 1776946406.832080, 1776946409.530400. Axis coordinates below
// run from the origin of the original 11 and 9 edges respectively.
const pink=[.799,.549,.484],rose=[.702,.283,.216],buff=[.609,.553,.407];
const grey=[.295,.278,.241],weather=[.467,.406,.337],brick=[.422,.237,.152];
const metal=[.167,.154,.139],white=[.853,.85,.823],dark=[.088,.086,.074];
const rust=[.49,.114,.068],glass=[.144,.156,.198];
const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const active=b=>b.i===2605&&b.c==='cinziak'&&b.p?.length===12&&
  b.series?.floors===2&&b.reviewedEave!=null&&b.h>6.36&&b.rise>2.42;
const tri=(f,a,b,c,color,key='plasterClean',n=f.n)=>
  f.builder.addTri(key,a,b,c,[0,0],[1,0],[0,1],n,color,true);

// Tiled slopes in both views. The legacy asphalt texture is dark.
// Convert its measured tint using src/data/roof-albedo.json to preserve
// the registered mean colour of this roof when changing the relief.
export function mladezeTiles89(b,rgb){
  if(!active(b)||b.r!=='roofBitumen'||!rgb)return null;
  const asphalt=[.0200719,.0229527,.0292129],tile=[.3733066,.1078669,.0621587];
  return rgb.map((v,k)=>v*asphalt[k]/tile[k]);
}

// The street wall and the internal rear doorway keep their previous
// plan. SW has a higher, shallower return. NE has a steep tiled roof.
function profile(b,sw){
  const p=b.p,A=p[4],B=p[5];
  const [front,end,corner,rear,link,street,root]=sw?[1,2,2,3,4,11,0]:[7,8,7,6,5,10,9];
  const from=p[street],to=p[root],outer=p[corner];
  const side=w=>(w[0]-A[0])*(B[1]-A[1])-(w[1]-A[1])*(B[0]-A[0]);
  const hit=(a,c)=>side(a)/(side(a)-side(c));
  const inside=mix(from,to,hit(from,to));
  const apex=mix(from,to,(sw?4.66:4.60)/length(from,to));
  const mid=mix(p[front],p[end],sw?.59:.439);
  const midInside=mix(to,inside,length(mid,p[sw?front:end])/length(to,inside));
  const H=sw?5.20:3.72,R=sw?6.11:6.23,E=sw?4.05:4.15;
  const fraction=hit(outer,mid);
  return {H,R,E,inside,apex,mid,midInside,link:p[link],rear:p[rear],
    street:from,root:to,outer,near:p[sw?front:end],cut:mix(outer,mid,fraction),
    tie:E+(R-E)*fraction};
}

function pane(f,x,low,w,h,trim){
  const l=x-w/2,r=x+w/2,t=low+h;
  f.box(l-.07,r+.07,low-.054,t+.083,.006,.12,trim);
  f.face(l,r,low,t,.125,glass,'sashPane');
  const end=w>.75?.077:.042;
  for(const a of [l,r-end])f.box(a,a+end,low,t,.126,.176,white);
  for(const y of [low,t-end])f.box(l+end,r-end,y,y+end,.126,.176,white);
  f.box(l-.105,r+.105,low-.092,low-.033,.01,.208,grey);
}
function halfRound(f,x,h){
  const arch=(j,r,d)=>f.p(x+r*Math.cos(j*Math.PI/18),h+r*Math.sin(j*Math.PI/18),d);
  for(let j=0;j<18;j++){
    tri(f,f.p(x,h,.021),arch(j,.46,.021),arch(j+1,.46,.021),dark,'sashPane');
    const a=arch(j,.46,.065),b=arch(j,.53,.065),c=arch(j+1,.53,.065),d=arch(j+1,.46,.065);
    tri(f,a,b,c,grey);tri(f,a,c,d,grey);
  }
  f.box(x-.53,x+.53,h-.052,h,.018,.104,grey);
  f.box(x-.02,x+.02,h,h+.456,.026,.067,grey);
}

// Smooth shallow dishes with a dark rim and a feed on the lower arm.
// The projected centres and colour are observed. Tilt, bracket and
// feed details are estimates. No source pixels are baked into the mesh.
function dish(f,x,h,r,d,yaw,color){
  const si=Math.sin(yaw),co=Math.cos(yaw),tilt=.245;
  const up=Math.sin(tilt),out=Math.cos(tilt);
  const normal=[f.a*si*out+f.n[0]*co*out,up,f.c*si*out+f.n[2]*co*out];
  const local=(u,y,v)=>[x+co*u-si*up*y+si*out*v,h+out*y+up*v,d-si*u-co*up*y+co*out*v];
  const at=(k,rad,back=0)=>{
    const a=k*Math.PI/10;
    return f.p(...local(r*rad*Math.cos(a),r*rad*Math.sin(a),.118*r*rad*rad-back));
  };
  for(let k=0;k<20;k++){
    for(const back of [0,.026]){
      const n=back?normal.map(v=>-v):normal,col=back?grey:color;
      const a=at(k,.48,back),b=at(k,1,back),c=at(k+1,1,back),e=at(k+1,.48,back);
      tri(f,at(0,0,back),a,e,col,'plasterClean',n);
      tri(f,a,b,c,col,'plasterClean',n);
      tri(f,a,c,e,col,'plasterClean',n);
    }
    tri(f,at(k,1),at(k,1,.026),at(k+1,1),metal,'plasterClean',null);
    tri(f,at(k+1,1),at(k,1,.026),at(k+1,1,.026),metal,'plasterClean',null);
  }
  f.box(x-.055,x+.055,h-.29,h,.005,d-.022,metal);
  const [u,y,v]=local(0,-r*.55,r*1.25);
  const [a,t,z]=local(0,-r*.95,.08*r);
  for(const dx of [-.014,.014]){
    tri(f,f.p(a+dx,t,z),f.p(a-dx,t,z),f.p(u+dx,y,v),metal,'plasterClean',null);
    tri(f,f.p(u+dx,y,v),f.p(a-dx,t,z),f.p(u-dx,y,v),metal,'plasterClean',null);
  }
  f.box(u-.036,u+.036,y-.042,y+.042,v-.048,v+.048,dark);
}
function weathering(f){
  // Irregular missing render below the two utility lights, and the
  // exposed brick band on the older cream end.
  const patch=(x,y,w,h,tint)=>{
    const p=(u,v)=>f.p(x+u*w,y+v*h,.008);
    const border=[[0,.2],[.09,.61],[.22,.72],[.29,.96],[.44,1],[.55,.7],
      [.78,.81],[.84,.58],[.99,.53],[1,.28],[.83,.24],[.75,.05],[.37,0],[.26,.12]];
    for(let i=0;i<border.length;i++)tri(f,p(.5,.4),p(...border[i]),p(...border[(i+1)%border.length]),tint);
  };
  patch(-1.85,6.03,4.32,.82,weather);
  patch(-.45,3.98,2.44,1.66,weather);
  patch(2.07,4.02,1.14,1.45,weather);
  for(let k=0;k<4;k++)for(let n=0;n<5-k;n++){
    const x=1.75+.239*n+.118*(k%2),y=3.98+.087*k;
    f.face(x,x+.22,y,y+.074,.013,brick);
  }
  f.box(-1.7,3.13,6.12,6.154,.017,.058,white);
  f.box(3.075,3.126,4.12,6.15,.017,.059,white);
  f.box(3.00,3.22,4.02,4.29,.042,.14,grey);
}

export function mladezeWall89(b,i,builder,base){
  if(!active(b)||i===4||i===10)return false;
  const sw=i<4||i===11,f=localFacade47(b,i,builder,base),L=f.L;
  const wing=profile(b,sw),paint=sw?pink:buff;
  const {H,R,E,tie}=wing;
  if(i===11||i===9){
    const l=sw?0:-length(wing.root,wing.inside),r=sw?length(wing.street,wing.inside):L;
    const crest=sw?4.66:L-4.60;
    const h=b.h,peak=h+b.rise;
    f.face(0,L,-2.5,h,0,paint);
    f.face(0,L,-2.5,sw?.68:3.49,.004,grey);
    f.face(sw?L:l,sw?r:0,H-.1,h,0,paint);
    tri(f,f.p(l,h,0),f.p(r,h,0),f.p(crest,peak,0),paint);
    for(const edge of [l,r]){
      const a=f.p(edge,h,.029),c=f.p(crest,peak,.029),d=f.p(crest,peak-.106,.029),e=f.p(edge,h-.106,.029);
      tri(f,a,c,d,metal);tri(f,a,d,e,metal);
    }
    if(sw){
      pane(f,4.66,h+.48,1.03,1.04,rose);
      dish(f,1.64,4.56,.392,.324,-.24,rust);
      dish(f,3.86,6.31,.453,.392,-.32,white);
      dish(f,5.08,6.32,.412,.434,.56,white);
    }else{
      weathering(f);
      halfRound(f,-.09,h+.46);
      for(const x of [-1.52,-.62])pane(f,x,5.56,.362,.364,weather);
    }
    return true;
  }
  const [a,c]=i===0||i===8?[H,H]:i===2||i===6?[E,E]:i===3?[E,tie]:i===5?[tie,E]:sw?[H,E]:[E,H];
  const low=Math.min(a,c);
  f.face(0,L,-2.5,low,0,paint);
  f.face(0,L,-2.5,.57,.003,grey);
  if(i===1||i===7){
    const x=length(b.p[i],wing.mid);
    const m=f.p(x,R,0);
    tri(f,f.p(0,low,0),f.p(L,low,0),m,paint);
    if(a>low)tri(f,f.p(0,low,0),m,f.p(0,a,0),paint);
    if(c>low)tri(f,f.p(L,low,0),m,f.p(L,c,0),paint);
  }else if(a!==c){
    const x=a>c?0:L;
    tri(f,f.p(0,low,0),f.p(L,low,0),f.p(x,Math.max(a,c),0),paint);
  }else f.box(0,L,a-.11,a,.002,.112,metal);
  return true;
}

export function mladezeRoof89(b,builder,base,pitch,iron,grid){
  if(!active(b))return false;
  const h=b.h,ridge=h+b.rise;
  const xyz=([x,z],t)=>[x,base+t,z];
  const a=profile(b,true),c=profile(b,false);
  const roof=(x,y,z,t)=>{pitch(x,y,z);pitch(x,z,t);};
  roof(xyz(a.street,h),xyz(c.street,h),xyz(c.apex,ridge),xyz(a.apex,ridge));
  roof(xyz(a.apex,ridge),xyz(c.apex,ridge),xyz(c.inside,h),xyz(a.inside,h));
  for(const q of [a,c]){
    const {root,near,mid,midInside,inside,outer,rear,link,cut,tie,H,R,E}=q;
    roof(xyz(root,H),xyz(near,H),xyz(mid,R),xyz(midInside,R));
    roof(xyz(midInside,R),xyz(mid,R),xyz(cut,tie),xyz(inside,tie));
    roof(xyz(cut,tie),xyz(outer,E),xyz(rear,E),xyz(link,tie));
    const f=localFacade47(b,4,builder,base);
    const u=q===a?-length(inside,link):f.L;
    f.face(u,u+length(inside,link),tie,h,0,q===a?pink:buff);
  }
  porch918(b,builder,base,pitch,grid);
  // The thin rooftop aerial is separate metalwork, not part of the
  // surveyed roof height or an extra storey.
  const end=localFacade47(b,11,builder,base),angle=Math.atan2(end.n[0],end.n[2]);
  const mast=(x,y,d,w,h,t)=>{
    const [u,z]=end.at(x,d);
    iron.pushBox(u,base+y,z,w,h,t,angle);
  };
  mast(3.56,ridge-.463,.11,.029,2.734,.029);
  for(const y of [ridge+.13,ridge+.39,ridge+.64])mast(3.56,y,.11,.205,.019,.027);
  for(const y of [ridge-1.72,ridge-1.49])mast(3.56,y,.06,.058,.039,.127);
  return true;
}

// Mládeže 918/3, the low gable outside wall 1, hidden by the hedge
// on the street elevation. Frames 1776946391.141848, 1776946392.740852
// and 1776946394.439793. The forward wall registered at +2.00 m.
// The house polygon stays intact. Only the walled part of the addition
// and its freestanding post block travel under the low tiled canopy.
function porch918(b,builder,base,pitch,grid){
  const f=localFacade47(b,1,builder,base);
  const local=([a,z])=>[(a-f.x)*f.a+(z-f.z)*f.c,(z-f.z)*f.a-(a-f.x)*f.c];
  const [stop,back]=local(b.p[0]),[start,rear]=local(b.p[11]);
  const aft=x=>back+(x-stop)*(rear-back)/(start-stop);
  const left=-4.15,right=4.23,peak=.31,overhang=2.32;
  // Edge fits on SRF1 t_4_6: .497*u + 4.42 and -.459*u + 4.71.
  const height=x=>4.59+(x-peak)*(x<peak?.497:-.459);
  const roof=(x,z)=>f.p(x,height(x),z);
  const near=roof(0,0),tip=roof(peak,0),ridge=roof(peak,overhang);
  const eave=roof(left,overhang),far=roof(left,aft(left));
  const underside=p=>[p[0],p[1]-.098,p[2]];
  const tile=(a,c,d)=>{
    pitch(a,c,d);
    tri(f,underside(d),underside(c),underside(a),metal,'plasterClean',[0,-1,0]);
  };
  tile(near,ridge,tip);
  tile(near,eave,ridge);
  tile(near,far,eave);
  tile(near,roof(stop,back),far);
  tile(tip,ridge,roof(right,overhang));
  tile(tip,roof(right,overhang),roof(right,0));
  const fascia=(a,c,n)=>{
    tri(f,underside(a),underside(c),c,metal,'plasterClean',n);
    tri(f,underside(a),c,a,metal,'plasterClean',n);
  };
  fascia(eave,ridge,f.n);
  fascia(ridge,roof(right,overhang),f.n);
  fascia(far,eave,[-f.a,0,-f.c]);
  fascia(roof(right,overhang),roof(right,0),[f.a,0,f.c]);

  // The left half is open. The hedge is not a wall. The two dark
  // panes on the right sit about 0.2 m behind the painted cheeks.
  const l=-1.05,r=4.09,front=2,low=-1.6;
  const inner=x=>height(x)-.096;
  const panel=(a,c,start,z,col)=>{
    const top=Math.min(inner(a),inner(c));
    f.face(a,c,start,top,z,col);
    const high=inner(a)>inner(c)?a:c;
    tri(f,f.p(a,top,z),f.p(c,top,z),f.p(high,inner(high),z),col);
  };
  panel(l,peak,low,front,pink);
  panel(peak,1.04,low,front,pink);
  panel(3.28,r,low,front,pink);
  f.side(l,low,inner(l),aft(l),front,-1,pink);
  f.side(r,low,inner(r),0,front,1,pink);
  const timber=[.197,.076,.056],ledge=1.42;
  f.side(1.04,low,inner(1.04),1.80,front,1,timber);
  f.side(3.28,low,inner(3.28),1.80,front,-1,timber);
  f.face(1.04,3.28,low,ledge,1.8,pink);
  panel(1.04,3.28,3.04,1.8,timber);
  f.face(1.04,1.99,ledge,3.04,1.8,dark,'sashPane');
  f.face(1.99,3.28,ledge,3.04,1.8,[.369,.33,.31],'sashPane');
  for(const x of [1.04,1.99,3.28])f.box(x-.045,x+.045,ledge,3.05,1.79,1.91,timber);
  for(const y of [ledge,3.04])f.box(1.03,3.29,y-.046,y+.046,1.8,1.908,timber);
  f.box(-2.61,-2.52,low,inner(-2.57),1.94,2.035,timber);
  f.box(-3.65,-2.53,2.024,2.095,1.95,2.01,metal);

  // The higher return and flue behind the lower slope. Only the cap
  // and a short strip above the roof are visible in the oblique views.
  f.box(-.80,.05,4.0,5.20,back,.016,pink);
  f.box(-.89,.054,5.20,5.28,back,.048,metal);
  f.box(-.64,-.22,5.27,6.11,-2.36,-1.93,pink);
  f.box(-.694,-.165,6.11,6.24,-2.404,-1.89,grey);

  grid?.addPolygon([f.at(l,aft(l)),f.at(l,front),f.at(1.04,front),f.at(1.04,1.8),
    f.at(3.28,1.8),f.at(3.28,front),f.at(r,front),f.at(r,0),b.p[1],b.p[0]]);
  // Step the ceiling with the pitch to protect the chase camera.
  for(let n=0;n<6;n++){
    const a=left+(l-left)*n/6,c=left+(l-left)*(n+1)/6;
    grid?.addCeiling?.([f.at(a,aft(a)),f.at(a,overhang),f.at(c,overhang),f.at(c,aft(c))],base+inner(a));
  }
  grid?.addPolygon([f.at(-2.61,1.94),f.at(-2.61,2.035),f.at(-2.52,2.035),f.at(-2.52,1.94)]);
}

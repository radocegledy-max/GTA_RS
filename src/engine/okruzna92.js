import earcut from 'earcut';
import {localFacade47} from './retail47.js';
import {housePitch62} from './houseSections.js';
import {roofBox} from './rimava.js';

// Okružná 5950/41. Colour SRF1, wall 1906_1 and GKÚ/NLC orthophoto.
// Survey coordinates along / across the ridge, centred on the OSM
// outline. The lower quartile
// of the ground in front of the porch is at +.61 m (median +.83).
// Heights below are measured in that scan, shifted together to street
// level. The two end-wall windows agree with the photograph at this
// datum. Unseen rear openings and the interior behind the dark recess
// have not been reconstructed. Timber sizes, side-post centres beyond
// the corner and pane divisions are estimated.
const ring=[[-1083,834.6],[-1068.8,843.2],[-1062.4,832.7],[-1076.6,824]];
const angle=31*Math.PI/180,dx=Math.cos(angle),dz=Math.sin(angle);
const frame={x:-1072.7,z:833.625,dx,dz};
const xy=(u,v)=>[frame.x+u*dx-v*dz,frame.z+u*dz+v*dx];
const left=-5.76,right=8.27,back=-6.12,front=3.13,ridge=-1.67;
const core=[xy(left,front),xy(right,front),xy(right,back),xy(left,back)];
const posts=[...[-8.15,-5.64,-2.62,.35,2.52,4.71,8.10].map(u=>[u,5.00]),
  ...[-5.86,-2.91,.27,2.63].map(v=>[-8.15,v])];
const peak=7.65,datum=.61,nominal=2.99;
const pitch=v=>peak+(v-ridge)*(v<ridge?.49:-.5);
const timber=[.19,.055,.034],plaster=[.835,.757,.668],plinth=[.35,.31,.29];
const dark=[.061,.043,.036],metal=[.102,.087,.078];
function matches(b){
  return b.i===1906&&b.c==='house'&&!b.west&&!b.zbgis&&!b.ho?.length&&!b.airborneRoof&&
    b.p?.length===4&&ring.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z&&!(b.f?.[i]&1));
}
export function prepareOkruzna92(models){
  for(const b of models){
    if(!matches(b)||b.h!==nominal||b.sectionEave||b.roof46||b.roofMesh44||
       b.roofMesh45||b.surveyWings||b.rf?.m!=='hip')continue;
    b.okruzna92=true;
    b.surveyRidge=peak-datum;
    b.rise=b.surveyRidge-nominal;
  }
}
function active(b){
  return b.okruzna92&&matches(b)&&b.rf?.m==='hip'&&b.h>=2.55;
}
export function porchCollider92(b,grid){
  if(!active(b))return false;
  grid.addPolygon(core);
  for(const [u,v] of posts)grid.addPolygon([
    xy(u-.115,v+.115),xy(u+.115,v+.115),xy(u+.115,v-.115),xy(u-.115,v-.115)
  ]);
  grid.addCeiling?.(b.p,b.yg+.14+b.h-.42);
  return true;
}

// The irregular gable and its window holes share one triangulation.
function facade(f,outline,windows){
  const coords=outline.flat(),holes=[];
  for(const [l,r,s,t] of windows){
    holes.push(coords.length/2);
    coords.push(l,s,l,t,r,t,r,s);
  }
  const faces=earcut(coords,holes);
  const point=i=>f.p(coords[2*i],coords[2*i+1],0);
  const uv=i=>[coords[2*i]/4,coords[2*i+1]/4];
  for(let i=0;i<faces.length;i+=3){
    const tri=faces.slice(i,i+3);
    f.builder.addTri('plasterClean',...tri.map(point),...tri.map(uv),f.n,plaster);
  }
  for(const [l,r,s,t,n] of windows){
    const d=n?-.13:-.27;
    f.side(l,s,t,0,d,1,plinth);
    f.side(r,s,t,0,d,-1,plinth);
    f.slab(l,r,s,0,d,[0,1,0],plinth);
    f.slab(l,r,t,0,d,[0,-1,0],plinth);
    if(!n){f.face(l,r,s,t,d,dark);continue;}
    f.face(l,r,s,t,d,undefined,'winGlassModern');
    for(let i=0;i<=n;i++){
      const u=l+(r-l)*i/n;
      f.box(Math.max(l,u-.04),Math.min(r,u+.04),s,t,d,-.035,timber);
    }
    for(const h of [s,t-.055])f.box(l,r,h,h+.055,d,-.032,timber);
    f.box(l-.055,r+.055,s-.057,s,d,.065,metal);
  }
}
export function renderOkruzna92(b,builder,top,key,rgb){
  if(!active(b))return false;
  const y=top-nominal-datum,low=-3-(b.h-nominal);
  const box=(u,v,w,d,a,c,col=timber,k='plasterClean')=>
    roofBox(builder,frame,u,v,y+a,y+c,w,d,k,col);
  const p=([u,v,h])=>{
    const [x,z]=xy(u,v);
    return [x,y+h,z];
  };
  const rect=(l,r,s,t)=>[[0,low],[r-l,low],[r-l,t],[0,s]];
  const beam=(a,c,height=.145)=>{
    const bu=c[0]-a[0],bv=c[1]-a[1],L=Math.hypot(bu,bv);
    const off=([u,v,h])=>[u,v,h-height];
    builder.addQuad('plasterClean',p(off(a)),p(off(c)),p(c),p(a),
      [0,0],[L/3,0],[L/3,.1],[0,.1],[-(bu*dz+bv*dx)/L,0,(bu*dx-bv*dz)/L],timber);
  };
  const sheet=(a,c,d,e)=>{
    const pts=[a,c,d,e].map(p);
    housePitch62(builder,key,rgb,pts[0],pts[1],pts[2]);
    housePitch62(builder,key,rgb,pts[0],pts[2],pts[3]);
    const underside=pts.map(([x,h,z])=>[x,h-.13,z]);
    builder.addQuad('roofSoffit',...underside,...[a,c,d,e].map(([u,v])=>[u/4,v/4]),[0,-1,0]);
  };
  const wall=i=>localFacade47({p:core},i,builder,y);
  const across=right-left,len=front-back;
  const open=(centre,w,s,t,n)=>[centre-w/2,centre+w/2,s,t,n];
  const frontF=wall(0),end=wall(1),rear=wall(2),side=wall(3);
  facade(frontF,rect(left,right,pitch(front),pitch(front)),[
    open(-3.39-left,1.30,1.85,3.10,2),open(4.09-left,2.40,-.40,3.23,0),
    open(6.76-left,.93,1.88,3.09,1)]);
  facade(end,[[0,low],[len,low],[len,pitch(back)],[front-ridge,peak],[0,pitch(front)]],[
    open(front-.43,.80,1.95,3.10,1),open(front+2.21,.52,2.36,3.03,1),
    open(front+1.66,1.13,5.15,6.03,2)]);
  facade(rear,rect(left,right,pitch(back),pitch(back)),[
    open(right-6.46,.63,1.87,3.11,1)]);
  facade(side,[[0,low],[len,low],[len,pitch(front)],[ridge-back,peak],[0,pitch(back)]],[]);
  frontF.face(0,4.09-left-1.20,low,.97,.009,plinth);
  frontF.face(4.09-left+1.20,across,low,.97,.009,plinth);
  for(const f of [end,side,rear])f.face(0,f.L,low,.97,.009,plinth);

  // The main gable extends over both ends. Leave a cut-back in the
  // lower front eave behind the projecting balcony on the left.
  const a=left-.66,c=right+.62,B=-7.19,F=3.90;
  const R=(u,v)=>[u,v,pitch(v)];
  sheet(R(a,B),R(c,B),R(c,ridge),R(a,ridge));
  beam(R(c,B),R(a,B));
  for(const [l,r,t] of [[a,-2.83,F],[-2.83,.62,front],[.62,c,F]]){
    sheet(R(l,ridge),R(r,ridge),R(r,t),R(l,t));
    beam(R(l,t),R(r,t));
  }
  for(const u of [a,c]){
    beam(R(u,B),R(u,ridge));
    beam(R(u,ridge),R(u,F));
  }
  // Two independent transverse gables. Each cheek dies into the actual
  // front pitch. The first carries a second, lower balcony cover.
  function dormer(u,w,shoulder,tip){
    const l=u-w,r=u+w,v=front+.31;
    const foot=h=>ridge+(peak-h)*2;
    const A=[l,v,shoulder],C=[r,v,shoulder],D=[u,v,tip];
    const E=[l,foot(shoulder),shoulder],H=[r,foot(shoulder),shoulder],G=[u,foot(tip),tip];
    sheet(A,E,G,D);sheet(D,G,H,C);
    beam(A,D);beam(D,C);
    const f=localFacade47({p:[xy(l,front),xy(r,front)]},0,builder,y);
    facade(f,[[0,pitch(front)],[2*w,pitch(front)],[2*w,shoulder],[w,tip],[0,shoulder]],
      [open(w,2.03,5.29,6.24,2)]);
    for(const [x,sign,Q] of [[l,-1,E],[r,1,H]]){
      const U=[x,front,pitch(front)],V=[x,front,shoulder];
      builder.addTri('plasterClean',p(U),p(V),p(Q),[0,0],[0,.5],[1,.5],
        [sign*dx,0,sign*dz],plaster);
    }
  }
  dormer(-1.11,2.17,6.54,7.28);
  dormer(5.83,2.25,6.54,7.34);
  // Balcony, supports, handrail and low gable. The shallow foreground
  // roof follows the post line and remains open under the eave.
  box(-1.11,3.87,3.34,1.55,3.99,4.14,plinth);
  for(const u of [-2.64,.42])box(u,4.48,.16,.17,4.10,6.19);
  for(let j=0;j<13;j++)box(-2.51+j*.233,4.48,.068,.084,4.12,5.05);
  box(-1.11,4.48,3.21,.13,5.04,5.14);
  for(const u of [-2.64,.42])box(u,3.82,.11,1.35,5.04,5.14);
  for(const [u,w,v0,v1,lo,hi] of [[-1.11,1.90,front,4.79,6.09,6.79],[3.57,1.45,front,5.85,3.74,4.36]]){
    for(const k of [-1,1]){
      const l=u+k*w;
      const A=[l,v0,lo],C=[l,v1,lo],D=[u,v1,hi],E=[u,v0,hi];
      sheet(A,C,D,E);beam(C,D);beam(A,C);
    }
  }
  const L=-8.75,T=5.82;
  sheet([left,back,4.00],[left,front,4.00],[L,T,3.39],[L,back,3.39]);
  sheet([left,front,4.00],[8.65,front,4.00],[8.65,T,3.39],[L,T,3.39]);
  beam([L,T,3.39],[8.65,T,3.39]);
  beam([L,back,3.39],[L,T,3.39]);
  beam([8.65,T,3.39],[8.65,front,4.00]);
  for(const [u,v] of posts){
    box(u,v,.225,.225,low,3.47);
    box(u,v,.29,.29,low,.93,plinth);
    box(u,v,.34,.34,3.18,3.40);
  }
  box(.01,5.00,16.58,.20,3.30,3.47);
  box(-8.15,-.44,.2,11.1,3.30,3.47);
  // Two rectangular traces on the rear slope. The larger one resolves
  // as four panes in HRES. Set each sill and flashing on the pitch.
  function skylight(u,v,w,d){
    const l=u-w/2,r=u+w/2,s=v-d/2,t=v+d/2;
    const at=(x,z,a)=>p([x,z,pitch(z)+a]);
    const normal=[dz*.49,1,-dx*.49].map(x=>x/Math.hypot(1,.49));
    const glass=(l,r,s,t,a,col)=>builder.addQuad('plasterClean',
      at(l,s,a),at(r,s,a),at(r,t,a),at(l,t,a),[0,0],[1,0],[1,1],[0,1],normal,col);
    glass(l,r,s,t,.077,metal);
    glass(l+.058,r-.058,s+.058,t-.058,.091,[.054,.078,.099]);
    for(const [x,z,n,m,N] of [[l,s,r,s,[dz,0,-dx]],[r,s,r,t,[dx,0,dz]],
      [r,t,l,t,[-dz,0,dx]],[l,t,l,s,[-dx,0,-dz]]]){
      builder.addQuad('anthraciteMetal',at(x,z,0),at(n,m,0),at(n,m,.077),at(x,z,.077),
        [0,0],[1,0],[1,.1],[0,.1],N,metal);
    }
  }
  for(const u of [-3.44,-2.61])for(const v of [-5.47,-4.41])skylight(u,v,.78,1.01);
  skylight(5.94,-5.52,.72,.92);
  // Single short stack on the ridge, no reconstruction of overhead wires.
  box(-4.82,-1.49,.62,.56,7.10,8.36,plinth);
  box(-4.82,-1.49,.77,.71,8.35,8.49,metal,'anthraciteMetal');
  return true;
}

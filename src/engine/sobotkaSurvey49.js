import {roofBox} from './rimava.js';

// Registered SRF1 roof sections, checked against the GKÚ/NLC 2024
// orthomosaic. Keep the BU parcel outline and the original survey
// records. No change to point registration, street heights or collisions.
// Room elevations and roof details follow subsequent eave edits.
export function prepareSobotkaSurvey49(models){
  for(const b of models){
    if(!b.west||b.c!=='industrial')continue;
    if(b.i===6437){
      // Above the yard the road pass is ~0.6 m high. Returns on the
      // eave reach 10.1 m and on the two ridge runs 13.0–13.4 m.
      b.h=9.51;
      b.estimate={h:b.h,source:'scan'};
      b.calibrated=false;
      b.rise=3.10;
    }else if(b.i===6333){
      // The abutting wings are flat. The narrow, darker middle hall
      // has a ridge. Retain its existing BU height as the wall plate.
      // The two drives are vertically offset: use only the rise of
      // the continuous upper transverse section (13.3 to 14.8 m).
      b.rise=1.48;
      b.estimate={h:b.h,source:'scan'};
      b.calibrated=false;
    }else if(b.i===6353){
      // Light sheet covering and shallow fold between straight returns.
      // The gable at the east end is essentially level within one scan
      // voxel. The underside of the far apron is obscured. Keep the
      // nominal height and interpolate a fall within the existing rim.
      b.r='roofFlatWhite';
      continue;
    }else continue;
    b.rf={m:'hip',e:b.p};
    b.r='roofSlate';
    b.surveyRidge=b.h+b.rise;
  }
}

const neutral=[.61,.62,.60], up=[0,1,0];
const lerp=(p,q,t)=>p.map((x,j)=>x+(q[j]-x)*t);

// Coordinates along the long axis and across it, in metres. Heights
// below are relative to the eave, not a second choice of ground datum.
function local(b,builder,top,ux,uz){
  const n=Math.hypot(ux,uz),dx=ux/n,dz=uz/n;
  const u=Math.min(...b.p.map(([x,z])=>x*dx+z*dz));
  const v=Math.min(...b.p.map(([x,z])=>z*dx-x*dz));
  const origin={x:u*dx-v*dz,z:u*dz+v*dx,dx,dz};
  const point=([a,c,y])=>[origin.x+a*dx-c*dz,top+y,origin.z+a*dz+c*dx];
  const walls=b.p.map(([x,z])=>[x*dx+z*dz-u,z*dx-x*dz-v,0]);
  const face=(key,pts,normal=up,tint=null)=>{
    const uv=pts.map(([a,c,y])=>[a/4,c/4+y/4]);
    if(pts.length===3)builder.addTri(key,...pts.map(point),...uv,normal,tint,true);
    else builder.addQuad(key,...pts.map(point),...uv,normal,tint,true);
  };
  const wall=(pts,tint=neutral)=>{
    const [a,c]=pts,du=c[0]-a[0],dv=c[1]-a[1],l=Math.hypot(du,dv);
    const normal=[(dv*dx+du*dz)/l,0,(dv*dz-du*dx)/l];
    const uv=pts.map(([s,t,y])=>[((s-a[0])*du+(t-a[1])*dv)/(4*l),y/4]);
    if(pts.length===3)builder.addTri('plasterClean',...pts.map(point),...uv,normal,tint);
    else builder.addQuad('plasterClean',...pts.map(point),...uv,normal,tint);
  };
  const box=(a,c,w,d,lo,hi,key='anthraciteMetal',color)=>
    roofBox(builder,origin,a,c,top+lo,top+hi,w,d,key,color);
  return {point,walls,face,wall,box};
}

function hall(b,builder,top){
  const {face,wall,walls:p}=local(b,builder,top,.50853,.86104);
  const a=lerp(p[0],p[1],.5),c=lerp(p[2],p[3],.5);
  a[2]=c[2]=b.rise;
  wall([p[1],p[0],a]);
  wall([p[3],p[2],c]);
  face('roofSlate',[p[1],p[2],c,a]);
  face('roofSlate',[p[3],p[0],a,c]);
}

function yard(b,builder,top){
  const {walls:p,face,wall}=local(b,builder,top,.98168,.19056);
  // Two narrow annexes are distinct white horizontal surfaces, not
  // extra full-width ridge segments. Attach their short flashings to
  // the measured bends in the wall and leave its original apron free.
  const a=lerp(p[2],p[3],.5),c=lerp(p[9],p[8],.5);
  a[2]=c[2]=.42;
  const h=(i,y=.25)=>[...p[i].slice(0,2),y];
  // Split at the actual cadastre vertices, not a single 45 m chord.
  const strip=(ids,tint)=>{
    function ridge(i){
      return lerp(a,c,(p[i][0]-p[ids[0]][0])/(p[ids.at(-1)][0]-p[ids[0]][0]));
    }
    for(let i=1;i<ids.length;i++){
      const l=ids[i-1],r=ids[i];
      face('roofFlatWhite',[h(l),h(r),ridge(r),ridge(l)],up,tint);
    }
  };
  strip([2,1,10,9],[.69,.75,.80]);strip([3,4,7,8],null);
  face('roofFlatWhite',[h(0,.14),h(1,.14),h(10,.14),h(11,.14)]);
  face('roofFlatWhite',[h(4,.14),h(5,.14),h(6,.14),h(7,.14)]);
  for(const [i,t] of p.entries()){
    const j=(i+1)%p.length;
    const annex=[0,4,5,6,10,11].includes(i),y=annex?.14:.25;
    wall([p[j],t,h(i,y),h(j,y)]);
  }
  wall([h(3),h(2),a]);
  wall([h(9),h(8),c]);
  wall([h(1,.14),h(10,.14),h(10),h(1)]);
  wall([h(7,.14),h(4,.14),h(4),h(7)]);
}

function mill(b,builder,top){
  const c=local(b,builder,top,.29154,.95656);
  const {face,wall,walls:p}=c;
  // 6437: two perpendicular slopes share one continuous diagonal
  // valley over the inside corner. The two terminal gables are visible.
  const left=lerp(p[2],p[3],.5),right=lerp(p[5],p[0],.5);
  left[2]=right[2]=b.rise;
  const joint=[right[0],left[1],b.rise];
  wall([p[3],p[2],left]);wall([p[0],p[5],right]);
  face('roofSlate',[p[1],p[2],left,joint]);
  face('roofSlate',[p[3],p[4],joint,left]);
  face('roofSlate',[p[4],p[5],right,joint]);
  face('roofSlate',[p[0],p[1],joint,right]);
  // Raised service bay. SRF1 returns form a solid 7 m long face,
  // not a pair of aerials. The unseen back is mirrored.
  housing(c,11.02,5.25,7.56,4.29,4.59,5.94);
}

function housing({wall,face},u,v,len,depth,low,peak){
  const l=u-len/2,r=u+len/2,a=v-depth/2,c=v+depth/2;
  const rim=[[l,a,low],[r,a,low],[r,c,low],[l,c,low]];
  for(const [i,p] of rim.entries()){
    const q=rim[(i+1)%4];
    wall([[p[0],p[1],0],[q[0],q[1],0],q,p],[.56,.56,.52]);
  }
  const P=[l,v,peak],Q=[r,v,peak];
  wall([rim[1],rim[2],Q]);
  wall([rim[3],rim[0],P]);
  face('roofSlate',[rim[0],rim[1],Q,P]);
  face('roofSlate',[rim[3],rim[2],Q,P]);
}

function twins(b,builder,top){
  const c=local(b,builder,top,.48970,.87189);
  // Corrugated sheets on the two slopes. Register dark runs on two
  // unobstructed strips of HRES around V=1.8 and 11.1 m. The median
  // spacing is about .92 m. The long rusted band is on the yard side.
  // Divide the original pitch itself, with no superimposed decals.
  const [a,d,e,f]=c.walls;
  const r=lerp(a,d,.5),q=lerp(e,f,.5);
  r[2]=q[2]=b.rise;
  c.wall([d,a,r]);c.wall([f,e,q]);
  const L=31.18;
  function sheet(left,right,from,to,key){
    const l=from/L,h=to/L;
    c.face(key,[lerp(left,right,l),lerp(left,right,h),lerp(q,r,h),lerp(q,r,l)]);
  }
  const front=[1.04,1.96,2.88,3.75,4.67,6.08,7.88,8.83,9.75,10.67,11.62,12.54,
    13.42,14.38,15.33,16.17,17.17,17.79,18.58,19.46,20.42,21.33,22.29,23.25,
    24.17,25.08,26,27.75,28.62,29.5,30.33];
  const back=[.62,1.46,2.42,3.25,4.17,5.58,6.50,8.38,9.29,10.33,11.62,12.58,
    13.54,14.42,15.33,16.29];
  for(const [left,right,runs,last] of [[e,d,front,L],[f,a,back,17.04]]){
    let prev=0;
    for(const mid of runs){
      sheet(left,right,prev,mid-.13,'roofFlatWhite');
      sheet(left,right,mid-.13,mid+.13,'roofSlate');
      prev=mid+.13;
    }
    sheet(left,right,prev,last,'roofFlatWhite');
  }
  sheet(f,a,17.04,18,'burgundyRoof');
  sheet(f,a,18,18.79,'roofFlatWhite');
  sheet(f,a,18.79,29.54,'burgundyRoof');
  sheet(f,a,29.54,30,'roofFlatWhite');
  sheet(f,a,30,L,'burgundyRoof');
  // #6364. Both street sections show a continuous ridge at 13.33 m
  // in the raw scan. Two 5.3 m housings reach 16.85 and 17.07 m.
  // Use the same 1.60 m apron correction as sobotkaFactories.js.
  for(const [u,peak] of [[7.19,7.15],[24.61,7.37]]){
    housing(c,u,6.54,5.34,5.11,peak-1.54,peak);
    // Two small vertical traces at the centre, each terminating at
    // raw y=18.39. Fittings are not part of the upper roof surface.
    c.box(u+.16,6.54,.22,.25,peak-.23,8.69);
  }
}

function dormers(b,builder,top){
  // #6385. Two raised returns in the front pitch, 56 and 53 points
  // around u=5.86 and 11.02. Retain the registered roof envelope and
  // interpolate the short faces within it. No invented skylight grid.
  const {wall,face,box}=local(b,builder,top,.12176,-.99256);
  const rise=b.rise??Math.min(3.2,Math.max(1.45,7.9*.24));
  for(const u of [5.86,11.02]){
    const x=u-.84,r=u+.84,front=7.21,back=4.37;
    const h=rise*.73,tip=rise*.97;
    const A=[x,back,tip],B=[r,back,tip],C=[r,front,h],D=[x,front,h];
    face('roofTerra',[A,B,C,D]);
    wall([[r,front,0],[x,front,0],D,C]);
    wall([[x,front,0],[x,back,0],A,D]);
    wall([[r,back,0],[r,front,0],C,B]);
    wall([[x,back,0],[r,back,0],B,A]);
    box(u,front+.04,1.15,.095,.47,h-.08,'plasterClean',[.80,.76,.69]);
    box(u,front+.09,1,.04,.55,h-.16,'glassCurtain');
    box(u,front+.115,.06,.05,.54,h-.15,'plasterClean',neutral);
  }
}

// Six terraced units of 6185 have one short vent each, plus a small
// dark pair of collectors on the last unit. Locate them relative to
// each roof edge in the orthophoto so that parallax of the upper roof
// does not move fittings onto the next property. Thickness is estimated.
function terraces(b,builder,top){
  const {box}=local(b,builder,top,.98634,-.16471);
  for(const [u,v] of [[17.31,5.40],[14.78,12.99],[12.25,20.54],[9.77,27.92],[6.91,36.03],[4.15,43.72]]){
    box(u,v,.63,.94,.06,.65,'plasterClean',[.68,.64,.61]);
    box(u,v,.75,1.05,.64,.73);
  }
  for(const u of [1.01,2.14]){
    box(u,43.75,1.12,2.06,.08,.23);
    box(u,43.75,1.04,1.96,.23,.26,'plasterClean',[.024,.045,.081]);
  }
}

// Called immediately before renderSobotkaWorks. True replaces the
// envelope. False leaves the existing surveyed main roof in the scene.
export function renderSobotkaSurvey49(b,builder,top){
  if(!b.west)return false;
  switch(b.i){
    case 6185:terraces(b,builder,top);break;
    case 6333:hall(b,builder,top);return true;
    case 6353:yard(b,builder,top);return true;
    case 6437:mill(b,builder,top);return true;
    case 6364:twins(b,builder,top);return true;
    case 6385:dormers(b,builder,top);break;
  }
  return false;
}

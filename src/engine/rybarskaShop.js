// Rybárska, súp. č. 666, C 833/9 (Tomášová). BU 0858225C-86B5-4C38-
// A38F-AA00831AF0E7: trade, 5 m from the low ground point to the parapet.
// Coordinates in metres: u along the shopfront from the left, v towards
// the loading yard. The old 20.44 m south-west edge defines the datum.
const len=Math.hypot(14.4,14.5), dx=14.4/len, dz=14.5/len;
const xy=(u,v)=>[-1776+u*dx+v*dz,-147.5+u*dz-v*dx];
const rect=(l,r,a,c)=>[xy(r,c),xy(l,c),xy(l,a),xy(r,a)];
const eave=4.39;
const left=.7,right=19.72,front=-.18,rear=18.65;
const vestibule=[13.64,18.48,-1.81,front];
const loading=[4.88,right,rear,21.32];
const store=[4.88,8.04,21.32,25.38];

// Single outside contour for the street map. Keep the four numbered
// walls separate for the editor so its photographs still map to 1 and 3.
export function rybarskaShopOutline(){
  const [l,r,a]=vestibule;
  return [[right,loading[3]],[store[1],loading[3]],[store[1],store[3]],
    [store[0],store[3]],[store[0],rear],[left,rear],[left,front],
    [l,front],[l,a],[r,a],[r,front],[right,front]].map(([u,v])=>xy(u,v));
}

export function prepareRybarskaShop(models){
  const b=models.find(m=>m.i===917);
  if(!b)return;
  // Retain original indices of the two photographed side walls (1 and 3).
  b.p=rect(left,right,front,rear);
  b.shopParts=[vestibule,loading,store].map(a=>rect(...a));
  b.c='retail';
  b.use='trade';
  b.l=1;
  b.w='plasterClean';
  b.r='roofFlatWhite';
  b.rf={m:'flat'};
  b.h=eave;
  b.calibrated=true;
  delete b.estimate;
  delete b.surveyRidge;
  delete b.rise;
}

const plaster=[.72,.69,.76], fascia=[.82,.81,.82], pale=[.89,.89,.86];
const zinc=[.43,.46,.49], oxide=[.36,.091,.068], crimson=[.51,.032,.024];
const shadow=[.13,.14,.16], steel='anthraciteMetal', glass='shopGlass';
const letters={
  P:['0006','0636','3645','4544','4433','3303'],
  O:['0110','1030','3041','4145','4536','3616','1605','0501'],
  T:['0646','2620'],R:['0006','0636','3645','4544','4433','3303','2340'],
  A:['0026','2640','1232'],V:['0620','2046'],I:['2620'],
  N:['0006','0640','4046'],Y:['0623','2346','2320']
};

export function renderRybarskaShop(b,builder,dem,grid){
  const base=b.yg+.14, factor=b.h/eave;
  const level=h=>base+(h>0?h*factor:h);
  const pos=(u,v,h)=>{const [x,z]=xy(u,v);return [x,level(h),z];};
  const normal=(u,v)=>[dx*u+dz*v,0,dz*u-dx*v];
  const up=[0,1,0],down=[0,-1,0];
  const span=(p,q)=>Math.hypot(...p.map((x,i)=>x-q[i]));
  function face(m,p,q,r,s,n,tile=3){
    const w=span(p,q)/tile,h=span(p,s)/tile;
    const paint=Array.isArray(m);
    builder.addQuad(paint?'plasterClean':m,p,q,r,s,[0,0],[w,0],[w,h],[0,h],n,paint?m:null,true);
  }
  function box(m,l,r,a,c,lo,hi,open){
    const p=pos(l,a,lo),q=pos(r,a,lo),t=pos(l,c,lo),s=pos(r,c,lo);
    const P=pos(l,a,hi),Q=pos(r,a,hi),T=pos(l,c,hi),S=pos(r,c,hi);
    face(m,p,q,Q,P,normal(0,-1));face(m,q,s,S,Q,normal(1,0));
    face(m,s,t,T,S,normal(0,1));face(m,t,p,P,T,normal(-1,0));
    if(open!=='top')face(m,P,Q,S,T,up);
    if(open!=='bottom')face(m,t,s,q,p,down);
  }
  for(const p of b.shopParts)grid.addPolygon(p);

  // The roof is a single low membrane behind a folded sheet metal coping.
  // Leave the visible face intact where the scan has no evidence of bays.
  box('plinthArch',left-.015,right+.015,front-.015,rear+.015,-1.2,.35);
  box(plaster,left,right,front,rear,.35,4.35);
  box(shadow,left-.03,right+.03,front-.03,rear+.03,4.30,4.37);
  box(fascia,left-.075,right+.075,front-.075,rear+.075,4.37,4.72);
  box('roofFlatWhite',left-.086,right+.086,front-.086,rear+.086,4.72,4.755);
  for(const [a,c] of [[front-.11,front+.10],[rear-.10,rear+.11]])
    box(zinc,left-.11,right+.11,a,c,4.73,4.81);
  for(const u of [left,right])box(zinc,u-.11,u+.11,front+.1,rear-.1,4.73,4.81);

  // The low return behind the shop ends outside the service lane. Only
  // the roof projects over the unloading strip. The rear wing and door
  // positions are taken from the orthophoto and the line of SRF1 returns.
  for(const [l,r,a,c] of [loading,store]){
    box('plinthArch',l,r,a,c,-1.2,.31,'top');
    box(plaster,l,r,a,c,.31,3.52,'bottom');
  }
  box(zinc,4.82,8.04,rear,25.49,3.52,3.68);
  box('roofSoffit',8.04,right+.06,rear,22.58,3.52,3.68);
  for(let u=5;u<19.7;u+=.48)
    box(fascia,u,u+.055,rear+.05,u<8?25.45:22.56,3.68,3.727);
  for(const u of [8.78,11.3,15.77,19.36])
    box(oxide,u-.068,u+.068,21.2,21.4,-.23,3.55);
  for(const u of [9.07,12.41]){
    box(steel,u,u+1.92,21.31,21.36,.18,2.7);
    for(const j of [0,1])box(zinc,u+.05+j*.92,u+.95+j*.92,21.36,21.39,.23,2.64);
  }

  // atlas_19.jpg, 917_1 and 917_3: different counts and spacing on each
  // wall. Model the grilles, service doors, outdoor units and pipework
  // directly instead of mapping a photo across the whole side.
  for(const side of [-1,1]){
    const wall=side<0?left:right;
    function trim(m,u0,u1,h0,h1,d0,d1){
      const a=wall+side*d0,c=wall+side*d1;
      box(m,Math.min(a,c),Math.max(a,c),u0,u1,h0,h1);
    }
    const apertures=side<0?[[16.03,17.92]]:[[6.61,8.48],[9.28,11.18],[15.06,17.23]];
    for(const [l,r] of apertures){
      trim(shadow,l,r,2.21,3.25,-.016,.005);
      trim(glass,l+.07,r-.07,2.27,3.19,.004,.018);
      for(const h of [2.22,3.18])trim(pale,l,r,h,h+.055,.02,.08);
      for(const u of [l,(r+l)/2-.03,r-.06])trim(pale,u,u+.06,2.27,3.18,.02,.08);
      for(let u=l+.06;u<r;u+=.132)trim(oxide,u,u+.024,2.24,3.21,.085,.118);
      for(const h of [2.25,2.76,3.19])trim(oxide,l,r,h,h+.03,.08,.128);
      trim(zinc,l-.07,r+.07,2.17,2.23,-.01,.18);
    }
    const entry=side<0?14.66:12.95;
    trim(pale,entry-.57,entry+.57,.035,2.34,-.03,.095);
    trim(zinc,entry-.5,entry+.5,.065,2.27,.09,.13);
    trim(fascia,entry-.46,entry+.46,.12,2.23,.131,.154);
    trim(steel,entry+.31,entry+.43,1,1.04,.15,.215);
    trim(pale,entry-.63,entry+.63,2.31,2.395,.04,.26);
    if(side<0){
      trim(zinc,15.02,15.86,2.52,3.17,-.01,.07);
      for(let j=0;j<6;j++)trim(steel,15.08,15.8,2.57+j*.091,2.607+j*.091,.07,.092);
      trim(zinc,10.81,11.16,2.81,3.08,-.01,.095);
      trim(steel,.84,1.98,.31,.8,-.01,.05);
      for(let j=0;j<4;j++)trim(zinc,.9,1.92,.36+j*.1,.384+j*.1,.05,.077);
    }else{
      trim(zinc,entry-.47,entry+.47,2.62,3.19,-.01,.26);
      for(let j=0;j<6;j++)trim(steel,entry-.42,entry+.42,2.68+j*.078,2.715+j*.078,.26,.286);
      trim(oxide,8.46,9.52,.88,1.38,-.01,.205);
    }
    for(const v of side<0?[2.74,4.26,5.75]:[3.32]){
      trim(zinc,v-.61,v+.61,2.45,3.19,-.01,.39);
      trim(pale,v-.575,v+.575,2.48,3.16,.39,.45);
      trim(shadow,v-.50,v+.11,2.54,3.11,.45,.456);
      for(let j=0;j<9;j++)trim(zinc,v-.49,v+.1,2.56+j*.064,2.58+j*.064,.456,.47);
      for(const u of [v-.48,v+.47])trim(steel,u,u+.052,2.39,2.47,-.015,.49);
    }
    trim(zinc,.35,.454,.19,4.37,-.012,.107);
    trim(pale,1.9,side<0?6.55:3.85,3.39,3.47,-.01,.055);
    trim(zinc,1.92,2.0,3.29,4.34,-.02,.054);
  }

  // Street view. The returns resolve a projecting entrance box, two
  // end cheeks and the front canopy. Mullions, finish and the generic
  // grocery lettering are estimates; no operator or logo is assumed.
  const [l,r,a]=vestibule;
  box('plinthArch',l-.06,r+.06,a-.23,front+.04,-.23,.125);
  box(fascia,l,r,a,front+.02,.125,3.37);
  box('roofSoffit',l-.19,r+.27,-3.04,front+.09,3.31,3.54);
  box(zinc,l-.21,r+.29,-3.07,front+.09,3.54,3.63);
  for(const u of [l+.03,r-.25]){
    box(pale,u,u+.23,-2.91,a+.05,.03,3.36);
    grid.addPolygon(rect(u,u+.23,-2.91,a));
  }
  // Glazing recessed behind the canopy and its two end walls.
  box(shadow,l+.23,r-.25,a-.04,a+.01,.12,3.25);
  for(let j=0;j<4;j++){
    const u=l+.28+j*1.07;
    box(glass,u,u+1.013,a-.065,a-.034,(j===0||j===3) ? .34 : .17,2.49);
    box('shopDoorArch',u,u+1.013,a-.065,a-.034,2.575,3.16);
    box(zinc,u-.051,u,a-.12,a-.04,.135,3.19);
    for(const h of [1.01,1.08])box(pale,u,u+1.013,a-.069,a-.065,h,h+.028);
    if(j===1||j===2)box(steel,u,u+1.013,a-.103,a-.062,.14,.28);
  }
  box(zinc,l+.22,r-.24,a-.116,a-.062,2.49,2.575);
  box(steel,15.9,16.18,a-.164,a-.114,2.47,2.58);
  for(const u of [14.5,17.59])box(pale,u-.38,u+.38,-2.49,-2.21,3.285,3.31);

  // The long south-west wall is continuous. Put only a generic name
  // on the canopy above the vestibule, not display windows on the wall.
  const label='POTRAVINY', step=.086;
  box(fascia,l-.22,r+.3,-3.115,-2.83,3.32,4.145);
  box(zinc,l-.24,r+.32,-3.145,-2.80,4.145,4.195);
  box(steel,l-.23,r+.31,-3.125,-3.025,3.315,3.355);
  for(let j=0;j<label.length;j++)for(const stroke of letters[label[j]]){
    const [u,h,v,k]=[...stroke].map(Number),len=Math.hypot(v-u,k-h);
    const x=13.93+j*step*5.82;
    const edge=(q,y,s)=>pos(x+step*q+s*(k-h)/len,-3.142,3.485+step*y-s*(v-u)/len);
    face(crimson,edge(u,h,-.041),edge(u,h,.041),edge(v,k,.041),edge(v,k,-.041),normal(0,-1));
  }
}

// The kerb on the shop side of Rybárska follows the head of the bays.
// In the local survey frame, the edge of the carriageway runs along
// v = -11.18 + .035u. The parked vehicles in the returns are ~2.55 m apart.
const pitch=2.55, start=-.25, end=start+9*pitch, walk=1.5;
const road=u=>-11.18+.035*u;
export function isShopForecourt(x,z){
  const u=(x+1776)*dx+(z+147.5)*dz,v=(x+1776)*dz-(z+147.5)*dx;
  return u>start-walk && u<end+walk && v>road(u)-.25 && v<road(u)+2;
}

export function addShopForecourt(builder,dem,grid,parked){
  const point=(u,d,h)=>{
    const [x,z]=xy(u,road(u)+d);
    return [x,dem.heightAt(x,z)+h,z];
  };
  const top=(key,l,r,a,c,h,scale)=>{
    const u=(r-l)/scale,v=(c-a)/scale;
    builder.addQuad(key,point(l,a,h),point(r,a,h),point(r,c,h),point(l,c,h),
      [0,0],[u,0],[u,v],[0,v],[0,1,0]);
  };
  const lip=(l,r,a,c)=>{
    const x=point(l,a,.28),y=point(r,c,.28),w=Math.hypot(y[0]-x[0],y[2]-x[2]);
    builder.addQuad('sidewalk',point(l,a,-.08),point(r,c,-.08),y,x,
      [0,0],[w,0],[w,.25],[0,.25],[(x[2]-y[2])/w,0,(y[0]-x[0])/w],null,true);
  };
  for(let i=0;i<9;i++){
    const u=start+i*pitch;
    top('roadPlain',u,u+pitch,-.18,4.85,.158,5.1);
    top('bayMark',u+.015,u+.09,.26,4.62,.165,2);
    top('sidewalk',u,u+pitch,4.8,6.32,.28,2.55);
    lip(u,u+pitch,4.8,4.8);
    if(i<8)top('sidewalk',u,u+pitch,6.32,11.32,.28,2.55);
    else lip(u+pitch,u,6.32,6.32);
  }
  top('bayMark',end-.09,end-.015,.26,4.62,.165,2);
  for(const [l,r] of [[start-walk-.14,start],[end,end+walk+.14]]){
    top('sidewalk',l,r,.015,6.32,.28,1.7);
    lip(l,r,.015,.015);
    lip(l,l,l===end?4.8:6.32,l===end ? .015 : 1.45);
    lip(r,r,r===start ? .015 : 1.45,r===start?4.8:6.32);
    lip(r,l,6.32,6.32);
  }
  lip(start,start,11.32,6.32);
  lip(.83,start,11.32,11.32);
  lip(end-pitch,19.65,11.32,11.32);
  lip(end-pitch,end-pitch,6.32,11.32);
  // Two cars near the eastern end are also visible from above.
  for(const i of [7,8]){
    const u=start+(i+.5)*pitch,v=road(u)+2.4;
    parked.push([...xy(u,v),Math.atan2(-dz,dx)+(i===7?Math.PI:0)]);
    grid.addPolygon(rect(u-.93,u+.93,v-2.18,v+2.18));
  }
}

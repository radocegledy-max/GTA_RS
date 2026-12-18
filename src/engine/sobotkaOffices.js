// Sobôtka. Projected SRF points and the matching 6219_0 / 6258_2 scan
// atlas cells define openings, in metres along the wall. No atlas imagery
// is drawn here. Frame sections, colour and hardware are approximations.
import earcut from 'earcut';
import {Color} from 'three';

const tint=hex=>new Color(hex).toArray();
const brown=tint('#814d42'),dark=tint('#55362f'),metal=tint('#d8d1c1');
const bronze=tint('#a2876c'),sill=tint('#bfb8ab'),shade=tint('#5a4946');
const up=[0,1,0],down=[0,-1,0];

export function renderSobotkaOffice(b,i,builder,dem){
  const ribbon=b.i===6219&&i===0;
  if(!b.west||(!ribbon&&!(b.i===6258&&i===2)))return false;
  const [x,z]=b.p[i],[x1,z1]=b.p[i+1];
  const L=Math.hypot(x1-x,z1-z),tx=(x1-x)/L,tz=(z1-z)/L;
  const base=b.yg+.14,h=b.h,foundation=b.y0-2.5-base;
  const at=(u,y,v)=>[x+tx*u-tz*v,base+y,z+tz*u+tx*v];
  const n=[-tz,0,tx],left=[-tx,0,-tz],right=[tx,0,tz];
  const uv=([u,y,v])=>[(u+v)/3,(y+v)/3];
  function quad(c,N,...vs){
    builder.addQuad('plasterClean',...vs.map(q=>at(...q)),...vs.map(uv),N,c,true);
  }
  function box(c,l,r,bottom,top,d,back=0){
    const a=[l,bottom,d],b=[r,bottom,d],f=[r,top,d],g=[l,top,d];
    const A=[l,bottom,back],B=[r,bottom,back],F=[r,top,back],G=[l,top,back];
    quad(c,n,a,b,f,g); quad(c,up,g,f,F,G); quad(c,down,a,b,B,A);
    quad(c,left,a,g,G,A); quad(c,right,b,f,F,B);
    if(back>0)quad(c,[tz,0,-tx],A,B,F,G);
  }
  const holes=[];
  // Align the centre of the measured gable (~4.9 m on the scan's
  // offset baseline) to the BU ridge. Keep metric widths and the
  // off-centre entrance. 6219 has eleven equal panels between returns.
  const X=u=>L/2+(u-4.9);
  const Y=u=>u*h/(ribbon?7.1:5.1);
  const entry=ribbon?L*2.5/11:X(5.85);
  const ground=dem.surfaceAt(x+tx*entry,z+tz*entry)-base;
  const step=Math.max(.025,ground+.04);
  const door=(l,r,t)=>holes.push({l,r,b:step,t:Y(t),door:true});
  if(ribbon){
    // Light and dark blinds can be distinguished within each band.
    const blinds=[[.72,.59,0,.29,.62,.44,.28,.36,.25,.5,.3],
      [.25,.24,.31,.52,.33,.32,.46,.54,.35,.55,.31]];
    for(let j=0;j<11;j++){
      const l=j*L/11+.074,r=(j+1)*L/11-.074;
      if(j===2)door(l,r,2.52);
      else holes.push({l,r,b:Y(1.02),t:Y(2.58),light:blinds[0][j]});
      holes.push({l,r,b:Y(4.09),t:Y(5.82),light:blinds[1][j]});
    }
  }else{
    // Five punched openings. The narrow middle upstairs light is single.
    // Projection 6258_2 confirms the off-centre canopy, the sill line
    // and the narrower right opening. The upper sills end on row 32.
    for(const [l,r] of [[1.04,3.21],[8.03,9.53]])
      holes.push({l:X(l),r:X(r),b:Y(.97),t:Y(2.43)});
    for(const [l,r] of [[1.96,3.49],[4.62,5.55],[6.71,8.12]])
      holes.push({l:X(l),r:X(r),b:Y(4.51),t:Y(5.92)});
    door(X(4.53),X(7.14),2.37);
  }

  // The upper row cuts through spring level. Triangulate the entire
  // gable with the wall so no roof-end triangle masks the glazing.
  const outline=[0,foundation,L,foundation,L,h];
  if(!ribbon)outline.push(L/2,h+b.rise);
  outline.push(0,h);
  const cuts=[];
  for(const {l,r,b,t} of holes){
    cuts.push(outline.length/2);
    outline.push(l,b,l,t,r,t,r,b);
  }
  const front=ribbon?dark:tint(b.x);
  const tris=earcut(outline,cuts);
  for(let k=0;k<tris.length;k+=3){
    const pts=tris.slice(k,k+3).map(j=>[outline[2*j],outline[2*j+1],0]);
    builder.addTri('plasterClean',...pts.map(p=>at(...p)),...pts.map(uv),n,front);
  }
  for(const [j,{l,r,b:lo,t:hi,door,light}] of holes.entries()){
    const depth=door?-.21:ribbon?-.105:-.19;
    const c=door?dark:ribbon?metal:shade;
    const w=door?.093:.063,d=depth+.055;
    quad(shade,right,[l,lo,0],[l,hi,0],[l,hi,depth],[l,lo,depth]);
    quad(shade,left,[r,lo,0],[r,hi,0],[r,hi,depth],[r,lo,depth]);
    quad(shade,down,[l,hi,0],[r,hi,0],[r,hi,depth],[l,hi,depth]);
    box(c,l,l+w,lo,hi,d,depth);
    box(c,r-w,r,lo,hi,d,depth);
    box(c,l+w,r-w,hi-w,hi,d,depth);
    box(c,l+w,r-w,lo,lo+w,d,depth);
    box(door?sill:ribbon?bronze:sill,l-.025,r+.025,lo-.05,lo,.085,depth);
    if(door){
      const m=(l+r)/2;
      for(const [a,f] of [[l+w,m],[m,r-w]]){
        box(shade,a,f,lo+w,hi-w,depth+.019,depth);
        box(brown,a+.022,f-.022,lo+w+.025,hi-w-.025,depth+.035,depth+.019);
        if(ribbon){
          // Two small dark vision panels at the top of the paired leaves.
          const x=(a+f)/2,p=depth+.056;
          box(dark,x-.27,x+.27,hi-.72,hi-.15,p-.008,depth+.035);
          builder.addQuad('shopDoorArch',at(x-.23,hi-.68,p),at(x+.23,hi-.68,p),
            at(x+.23,hi-.19,p),at(x-.23,hi-.19,p),[0,0],[1,0],[1,1],[0,1],n);
        }
      }
      box(metal,m+.055,m+.087,lo+.91,lo+1.12,d+.055,depth+.035);
      continue;
    }
    const tone=light?[light*.84,light*.93,light]:[.114,.146,.176];
    const seed=43+j+.001;
    builder.addQuad('sashPane',at(l,lo,depth),at(r,lo,depth),at(r,hi,depth),at(l,hi,depth),
      [seed,0],[seed+.998,0],[seed+.998,1],[seed,1],n,tone);
    if(r-l>1.1){
      const u=l+(r-l)*(ribbon?.28:.5);
      box(c,u-.028,u+.028,lo+w,hi-w,d,depth);
    }
  }
  if(ribbon){
    for(let j=0;j<=11;j++){
      const u=j*L/11;
      box(brown,Math.max(0,u-.074),Math.min(L,u+.074),Y(.05),Y(6.03),.095);
    }
    box(brown,0,L,Y(2.93),Y(3.13),.128);
    box(tint('#ccab54'),0,L,Y(2.8),Y(2.91),.22,.002);
    box(brown,0,L,Y(5.89),Y(6.04),.13);
    box(tint('#8d8281'),0,L,Y(6.04),h,.06);
  }else{
    // SRF returns at ~0.5 m from the wall mark the brackets. The
    // overhang extends to 1.65 m. Two sloping sheets meet at 3.64 m.
    for(const u of [X(4.37),X(7.32)]){
      box(dark,u-.067,u+.067,step-.01,Y(2.53),.57,.44);
      box(dark,u-.069,u+.069,Y(2.46),Y(2.71),1.51);
    }
    // Thin dark edging follows the eaves and returns down the right
    // corner. The roof ends behind the pipe in the front projection.
    box(shade,X(10.64),X(10.76),step,Y(4.68),.139,.014);
    box(shade,X(10.64),L,Y(4.59),Y(4.7),.139,.014);
    for(const y of [.5,2.38,4.52])box(dark,X(10.627),X(10.773),Y(y),Y(y+.068),.155,.008);
    const m=X(5.85),roof=tint('#68483d');
    for(const [u,normal] of [[X(3.76),left],[X(7.94),right]]){
      const a=[u,Y(2.46),0],f=[u,Y(2.46),1.65],g=[m,Y(3.64),1.65],k=[m,Y(3.64),0];
      const [A,F,G,K]=[a,f,g,k].map(([x,y,d])=>[x,y-.13,d]);
      quad(roof,up,a,f,g,k);quad(dark,down,A,F,G,K);
      quad(dark,n,f,g,G,F);quad(roof,normal,a,f,F,A);
    }
  }
  // Adapt the measured landing to the coarser game DEM, without
  // moving the openings down below the threshold.
  const w=ribbon?1.12:1.62,run=ribbon?.28:1.56;
  box(sill,entry-w,entry+w,foundation,step-.006,run);
  if(step-ground>.19)box(sill,entry-w,entry+w,foundation,(step+ground)/2,run+.31,run-.002);
  return true;
}

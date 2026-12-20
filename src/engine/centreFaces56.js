import {cooling4502,sides4502,terrace4502} from './terrace4502.js';
import {prepareJesenskeho63,jesenskehoFront,jesenskehoRoom} from './jesenskeho63.js';
import {prepareShop630,shop630Front,shop630Roof} from './shop630.js';
import {mill64Face,mill64Plan} from './mill64.js';
import {eastGable64} from './bartok64.js';
import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Rectified photographs are used as measurements only. The vertical datum
// is the SRF1 section at yg+.14. Units along the edge are metres, measured
// from the first survey vertex. A null sill follows the terrain at the door.
const rgb=hex=>new Color('#'+hex).toArray();
const pale=rgb('e9e6de'),brown=rgb('594238'),steel=rgb('454952'),red=rgb('c81e31');
const pink=rgb('c18484'),glass=rgb('758ba3'),slate=rgb('4e5560');
const row=(centres,w,y,t,n=1,rail)=>centres.map(x=>[x-w/2,x+w/2,y,t,n,rail]);
const door=(l,r,t,n=1)=>[l,r,null,t,n];
// Colours above shaded shopfronts are taken from the adjacent sunlit
// returns. Only panes seen in the registered view or section are included.
// 5361_1. Nine recesses on each of three levels in the colour section.
// A lateral offset of 1.43 m affects the entire masonry plane, unlike
// the quarter-metre difference between the piers and the glass. Retain
// the cadastral footprint shared with the side walls. The bottom sill
// is obscured at the far end, so carry the visible level across.
const clinicAxes=[1.44,3.69,5.94,8.18,10.43,12.67,14.92,17.16,19.41];
// The pavement in the registered composite sits 1.25 m above the DEM
// along 2362_13. Measure opening heights from that pavement. The two
// short returns have different local offsets. See dobsinskeho1949_check.py.
const axes1949=[2.55,4.12,5.65,7.19,8.76,10.29,11.85,13.41];
const depths1949=[.28,.24,.31,.30,.32,.36,.44,.44];
const plans={
  '2362_0':[4.22,[-409.9,456.7,-405.8,449.9],pale,[
    [.94,'deb0a3',[]],[2.45,'ebe4ce',[]],[3.32,'865e55',[]],[null,'ebe4ce',[]]]],
  '2362_11':[4.22,[-436.1,440.8,-428.2,445.7],pale,[[null,'c6c7ce',[]]]],
  '2362_13':[4.22,[-430.1,448.7,-416.9,456.7],brown,[
    [1.32,'988883',[]],[4.51,'c5bab6',row(axes1949,1.10,1.55,4.30)],
    [5.82,'c5bab6',[]]]],
  '2362_15':[4.22,[-415.1,453.7,-409.9,456.7],brown,[[null,'794c50',[]]]],
  '2570_3':[5.82,[9.4,206.9,9.8,196.7]],
  '2570_4':[5.82,[9.8,196.7,4.2,196.6],brown,[
    [1.36,'9b736b',[]],[null,'dac6ac',[[2.32,4.03,1.77,3.38,2,2.93]]]]],
  '2570_6':[5.82,[4.2,196.8,-6,196.5],brown,[
    [null,'d7bda0',[[2.08,3.53,1.44,3.61,2,2.84],door(4.79,6.07,2.68),
      [7.39,8.98,1.44,3.61,2,2.84],door(9.14,10.09,2.65)]]]],
  // The deep-red lower walls wrap around both street corners.
  '2382_1':[9.26,[-346.5,140,-326.7,123.6],steel,[
    [4.23,'cc1a30',[...row([1.84,4.82,7.82,10.83],2,1.44,3.63,2,3.12),
      door(12.99,13.71,2.43),...row([13.5,14.88,16.26,17.64,19.02,20.4,21.78,23.16],1.23,3.11,4.15)]],
    [null,'e2dedd',[]]]],
  '2382_0':[9.26,[-362.2,121,-346.5,140],pale,[
    [4.23,'b92334',[...row([5.51,6.85,8.19,9.53,10.87],1.1,3.03,4.08),
      ...row([13.84,15.87,17.90,19.93],1.88,.8,3.71,2,3.17),door(21.86,23.81,3.28,2)]],
    [null,'cbcbd1',[]]]],
  '2382_3':[9.26,[-343.3,103.7,-363,120.2],steel,[
    [4.23,'c52336',[]],[null,'ccc9c3',[...row([6.14,8.95,11.76,14.57,17.38,20.19],1.98,5.71,7.9,2)]]]],
  '2396_6':[7.24,[-491.2,37.5,-468.9,62.8]],
  '2396_1':[7.24,[-466,66.1,-455.1,56.6],pale,[
    [3.1,'eeeae5',[[2.61,7.18,1.06,2.99,4,2.56,rgb('e52129')],[8.51,11.26,1.02,2.94,3,2.52],
      door(11.64,12.72,2.79),[12.98,13.66,.78,2.84]]],
    [null,'eeeae5',[[2.51,7.01,4.51,6.31,4],[8.32,12.73,4.51,6.31,3]]]]],
  '2397_0':[7.36,[-447.1,65.9,-456.5,74.2],pale,[
    [null,'e5cbba',[[.78,1.29,2.43,3.11],[2.79,4.23,2.43,3.11],[5.75,6.17,2.43,3.11],
      door(6.77,8.17,2.88,2),[9.22,11.24,1.2,2.68],[.97,5.55,4.97,6.54,4]]]]],
  '2397_6':[7.36,[-436.6,97.1,-427.2,89],pale,[
    [null,'ead5c4',[[.52,2.94,1.14,3.4,2,2.97],door(9.84,11.72,3.1,2)]]]],
  // 2397_7. The view crops the upper floor. SRF1 shows three high
  // strips, two deeper pairs and a separated final light at 27.8 m.
  '2397_7':[7.36,[-427.2,89,-447.1,65.9],pale,[
    [null,'eedccd',[[7.58,9.21,2.22,3.04],door(9.92,11.58,3.02,2),
      [12.69,14.06,2.31,3.05,2],[16.36,17.92,2.3,3.04],
      [18.55,20.05,2.24,3.04,1,null,red],[20.21,21.14,null,3.08,1,2.34,red],
      [22.29,23.64,1.92,3.02,1,null,red],[24.83,26.24,null,3.08,2,2.39,red],
      ...row([7.26,10.29,13.33],2.42,5.86,6.91,2),
      ...row([16.34,19.38],2.31,5.22,6.91,2),[26.69,29.06,5.22,6.07,2]]]]],
  '2485_2':[8.21,[496.5,52.8,481.5,74.1],slate,[
    [4.12,'695863',[[6.52,12.14,1.71,3.64,4,3.11],door(13.13,15.11,3.65,2),
      [15.86,18.78,1.71,3.64,2,3.11],[19.68,25.55,1.71,3.64,4,3.11]]],
    [null,'b5b4b8',[[6.6,12.31,5.72,7.21,3],[12.91,18.95,5.72,7.21,3],[19.52,25.54,5.72,7.21,3]]]]],
  '4502_0':[5.26,[-637.3,-272.9,-620.6,-254.3]],
  '4502_1':[5.26,[-620.6,-254.3,-605.1,-268.2],pale,[
    [null,'dec7bd',[...row([4.34,9.13],.89,2.77,3.54),[17.11,18.42,2.77,3.54],[18.58,19.41,2.77,3.54]]]]],
  '4502_4':[5.26,[-608.6,-273.5,-621.1,-287.5]],
  '4502_5':[5.26,[-621.1,-287.5,-637.3,-272.9],pale,[
    [null,'dac1a4',[...row([15.49,17.23,18.56],.68,2.74,3.25)]]]],
  '2115_4':[3.78,[-2.6,528.5,13.5,499.6]],
  '5069_1':[11.41,[438.9,-265.6,445.1,-258.8],brown,[
    [4.02,'b99887',[[2.34,4.16,1.4,3.8,3,2.5],door(7.21,9.11,3.82,2)]],
    [null,'c6a9a2',[...row([3.25],1.82,5.68,7.54,3,6.58),...row([3.25],1.82,9.26,11.21,3,10.19),
      [5.66,9.06,5.86,7.98],[5.66,9.06,9.46,11.33]]]]],
  '5361_1':[12.16,[239.1,-196.1,223.1,-209],pale,[
    [4.37,'8f817c',row(clinicAxes,1.43,1.68,3.94,1,2.25)],
    [null,'aaa29f',[...row(clinicAxes,1.43,5.54,7.89,1,6.25),
      ...row(clinicAxes,1.43,9.61,11.94,1,10.21)]]]],
  '5361_2':[12.16,[223.1,-209,219.5,-204.6],pale,[
    [4.37,'8f817c',[[4.53,5.57,2.48,3.82,2]]],
    [null,'aaa29f',[[4.48,5.58,5.37,7.46,2,6.87],[4.48,5.58,9.68,11.79,2,11.2]]]]],
  '5361_4':[12.16,[218.6,-205.4,214.7,-200.6],pale,[
    [4.37,'907f79',[[2.23,3.9,2.11,3.37]]],
    [null,'aaa29f',[[2.03,4.17,5.35,7.94,3,7.18],[2.03,4.17,9.61,12,3,11.26]]]]],
};

function matches(b,i,coords){
  if(!b.p[i] || (b.f?.[i]&1) || b.zbgis || b.square || b.west || b.airborneRoof)return false;
  return [...b.p[i],...b.p[(i+1)%b.p.length]].every((v,k)=>Math.abs(v-coords[k])<.001);
}

export function prepareCentreFaces56(models){
  for(const b of models){
    if(b.i===4736)prepareJesenskeho63(b);
    if(b.i===2397)prepareShop630(b);
    // 2115_4. The 4.35 m estimate passed through fifteen independent
    // tilted racks. Measure the coping and the rack tops separately.
    if(b.i===2115 && b.c==='commercial' && b.h===4.35 && b.p.length===5 && !b.surveyRidge &&
       !b.ho?.length && b.rf?.m==='flat' && !b.sectionEave && matches(b,4,plans['2115_4'][1])){
      b.h=3.78;b.estimate={source:'scan',h:b.h};b.calibrated=false;
      b.surveyRidge=4.64;b.rise=.86;
    }
    // Continuous coping heights in sections 2382_1/_2/_3.
    if(b.i!==2382 || b.h!==8.37 || b.p.length!==5 ||
       b.c!=='commercial' || b.rf?.m!=='flat'|| b.ho?.length || b.surveyRidge || b.sectionEave ||
       !matches(b,1,plans['2382_1'][1]))continue;
    b.h=9.26;
    b.estimate={source:'scan',h:b.h};
    b.calibrated=false;
  }
}
const up=[0,1,0],down=[0,-1,0];
const reveal=rgb('867e77'),wood=rgb('9e6243');
function recess(f,q,trim,solid,back=-.16){
  const {l,r,b,t,n,rail,cover,entry}=q;
  f.side(l,b,t,back,0,1,reveal);
  f.side(r,b,t,back,0,-1,reveal);
  f.slab(l,r,t,back,0,down,reveal);
  f.slab(l,r,b,back,0,up,reveal);
  f.face(l,r,b,t,back,trim);
  const a=b+(entry ? .18 : .08),c=t-.08;
  const levels=rail?[a,rail-.035,rail+.035,c]:[a,c];
  const step=(r-l-.09)/n;
  for(let k=0;k<n;k++){
    const u=l+.045+step*k;
    for(let j=0;j<levels.length;j+=2){
      const tint=cover || (solid?wood:null);
      f.face(u+.035,u+step-.035,levels[j],levels[j+1],back+.01,tint??undefined,tint?'plasterClean':'winGlassModern');
    }
  }
  if(entry){
    const u=l+.045+step;
    f.box(u-.18,u-.14,b+.96,b+1.23,back+.01,-.07,steel);
  }else{
    f.box(l-.036,r+.036,b-.065,b,-.04,.092,trim);
  }
}

// The two arches on Družstevná have different spans and projections.
// The narrow one on 2485_3 projects further from the wall.
export function druzstevnaCanopy(f,secondary=false){
  const {p,n,builder}=f;
  const [centre,span,crown,rise,depth]=secondary?[22.64,3.77,4.74,.72,2.21]:[16.33,8.56,5.87,1.42,1.47];
  for(let j=0;j<16;j++){
    const curve=k=>[centre+(k-8)*span/16,crown-rise*((k-8)/8)**2];
    const [u,h]=curve(j),[v,t]=curve(j+1);
    const quad=(a,b,c,d,normal,tint)=>builder.addQuad('plasterClean',a,b,c,d,
      [0,0],[1,0],[1,1],[0,1],normal,tint);
    quad(p(u,h,.002),p(v,t,.002),p(v,t,depth),p(u,h,depth),up,glass);
    quad(p(u,h-.16,.002),p(u,h-.16,depth),p(v,t-.16,depth),p(v,t-.16,.002),down,steel);
    quad(p(u,h-.16,depth),p(v,t-.16,depth),p(v,t,depth),p(u,h,depth),n,steel);
    if(!(j%4))f.box(u-.035,u+.035,h-.18,h+.02,0,depth+.025,slate);
  }
  for(const side of [-1,1]){
    const u=centre+side*(span/2-.05);
    f.box(u-.05,u+.05,crown-rise-.47,crown-rise+.06,0,depth,steel);
  }
}

// I. Hatvaniho 4126/15. On edge 0 the SRF1 returns jump from the
// fascia to a wall 1.95 m behind it, above a continuous raised deck.
// The five shop lights and entrance on edge 4 are only 0.9 m back.
// Both recesses sit on solid plinths, not drive-through passages.
function hatvaniho(f,front,h,base){
  const [l,r,d,s,t]=front?[.29,18.38,-.9,.38,3.96]:[2.96,22.94,-1.95,.49,4.27];
  const col=front?rgb('cc9e83'):rgb('9a847b');
  if(front){
    f.face(0,l,-3,t,0,col);f.face(r,f.L,-3,t,0,col);
  }else{
    // At each end SRF1 returns to the rear plane above the cabinets.
    // Carry the opening past the original piers above 2.8 m.
    for(const [a,b,A,B,y] of [[0,l,.27,2.78,2.87],[r,f.L,r,24.59,2.79]]){
      f.face(a,b,-3,y,0,col);
      if(a<A)f.face(a,A,y,t,0,col);
      if(b>B)f.face(B,b,y,t,0,col);
      f.face(A,B,y,t,d,reveal);
      f.slab(A,B,y,d,0,up,steel);
      f.slab(A,B,t,d,0,down,reveal);
      if(a<A)f.side(A,y,t,d,0,1,col);
      if(b>B)f.side(B,y,t,d,0,-1,col);
    }
    cooling4502(f);
  }
  f.face(l,r,-3,s,0,steel);
  f.face(0,f.L,t,h,0,col);
  f.slab(l,r,s,d,0,up,slate);
  f.slab(l,r,t,d,0,down,reveal);
  f.side(l,s,t,d,0,1,col);f.side(r,s,front?t:2.79,d,0,-1,col);
  const back=localFacade47({p:[f.at(l,d),f.at(r,d)]},0,f.builder,base);
  if(!front){
    // Blue-grey lower panels. Only the small high lights give
    // separate dark clusters at this depth in 4502_0.
    back.face(0,back.L,s,2.52,0,rgb('8b9db9'));
    const slots=row([8.18,10.69,17.11],1.29,2.63,3.26)
      .map(([a,c,b,t])=>({l:a-l,r:c-l,b,t,n:1}));
    perforatedWall(f.builder,[back.x,back.z],[back.a,back.c],back.n,back.L,
      base,2.52,t,slots,rgb('bab8b5'));
    for(const slot of slots)recess(back,slot,steel);
    f.box(l,r,3.99,4.29,-.48,.038,steel);
    return;
  }
  const slots=[...row([2.21,5.04,8.35,14.23,17.07],2.44,1.42,3.71,2,3.14),
    [10.78,12.19,s+.022,3.64,2,2.96]]
    .map(([a,c,b,t,n,rail])=>({l:a-l,r:c-l,b,t,n,rail,entry:b<1}));
  perforatedWall(f.builder,[back.x,back.z],[back.a,back.c],back.n,back.L,
    base,s,t,slots,rgb('d8c6b0'));
  for(const slot of slots)recess(back,slot,pale);
  f.box(l,r,3.92,4.06,-.02,.08,steel);
}

// Image 1776945901.746523. Nine individually framed blue panels.
// Only the last three carry the dark glazed row at the top.
function blueFront(f,base,dem){
  const limits=[.31,3.89,7.53,11.12,14.78,18.36,22.27,25.79,29.35,32.91];
  const cells=limits.slice(1).map((u,j)=>{
    const l=limits[j]+.063,r=u-.063;
    return {l,r,b:dem.surfaceAt(...f.at((l+r)/2,0))-base-.04,t:3.34};
  });
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-3,3.78,cells,pale);
  const colors=['476387','1c5185','124c80','1c507d','5a7397','5a779b','587aa0','5e7d9f','627f9e'].map(rgb);
  for(const [j,{l,r,b,t}] of cells.entries()){
    f.side(l,b,t,-.105,0,1,slate);f.side(r,b,t,-.105,0,-1,slate);
    f.slab(l,r,t,-.105,0,down,steel);
    f.face(l,r,b,t,-.105,colors[j]);
    if(j>=6)for(let k=0;k<4;k++){
      const u=l+k*(r-l)/4;
      f.face(u+.035,u+(r-l)/4-.035,2.14,3.27,-.086,undefined,'winGlassModern');
    }
    if(j>=4){
      const u=(l+r)/2;
      f.face(u-.025,u+.025,b,j>=6?2.12:t,-.079,steel);
    }
  }
  f.box(.04,f.L-.04,3.41,3.52,-.02,.11,slate);
}

// Counted from the orthophoto. The short rack is nearest the first
// vertex of edge 4. Crest spacing and inclination follow the SRF1 slice.
function solarRacks(f){
  const panel=rgb('405771'),rim=rgb('c1c4c9');
  const slope=.43/1.79,length=Math.hypot(slope,1);
  const normal=[-f.a*slope/length,1/length,-f.c*slope/length];
  for(let i=0;i<15;i++){
    const u=.38+2.194*i,r=u+1.79,N=i?10:5;
    for(const a of [u+.15,r-.15]){
      const y=4.21+(a-u)*.43/(r-u);
      f.box(a-.034,a+.034,3.85,y+.002,-.19-.97*N,-.19,slate);
    }
    for(let k=0;k<N;k++){
      const d=-.19-k*.97;
      const strip=(a,b,h,z,tint)=>f.builder.addQuad('plasterClean',
        f.p(a,h,d),f.p(b,z,d),f.p(b,z,d-.927),f.p(a,h,d-.927),
        [0,0],[1,0],[1,1],[0,1],normal,tint);
      strip(u,r,4.21,4.64,rim);
      strip(u+.042,r-.042,4.229,4.639,panel);
    }
  }
}

// Malohontská 1931/16A. The rear wall runs behind the cadastral line.
// Median depths in the raw section are about 2.2 m at street level
// and 1.85 m above the lintels. The raised pavement, the red backing
// and three entrance canopies are separate from the window ribbons.
// Edge 6 faces away from the cantilevers in 2396_3. Its seven posts and
// red back panels are resolved separately in the SRF1 section of this wall.
function malohontska(f,base,dem,grid){
  const upper=[[.06,1.17,4.68,6.23],[2.67,7.19,4.68,6.23,4],
    [8.98,13.23,4.68,6.23,4],[14.86,19.26,4.68,6.23,4],
    [20.94,25.39,4.68,6.23,4],[26.83,31.42,4.68,6.23,4],[32.96,33.64,4.68,6.23]];
  const lower=[[.06,1.17,1.02,2.74],[2.73,4,1.02,2.74],door(4.12,6.26,2.74,2),
    [6.38,7.16,1.02,2.74],[8.95,9.76,1.02,2.74],door(9.89,12.12,2.74,2),
    [12.26,13.19,1.02,2.74],[14.86,19.22,1.02,2.74,4],
    door(20.86,22.26,2.74),door(23.86,25.62,2.74,2),
    [26.83,31.42,.97,2.87,4,2.46,red],[32.96,33.64,.97,2.87,1,2.46,red]];
  for(const [cells,bottom,top,d] of [[upper,3.19,6.92,-1.84],[lower,.37,3.19,-2.14]]){
    const wall=localFacade47({p:[f.at(0,d),f.at(f.L,d)]},0,f.builder,base);
    const openings=cells.map(([l,r,b,t,n=1,rail,cover])=>({l,r,b:b??.403,t,n,rail,cover,entry:b==null}));
    perforatedWall(f.builder,[wall.x,wall.z],[wall.a,wall.c],wall.n,wall.L,
      base,bottom,top,openings,rgb('e4e6ea'));
    for(const slot of openings)recess(wall,slot,pale);
    f.side(0,bottom,top,d,0,1,pale);
    f.side(f.L,bottom,top,d,0,-1,pale);
  }
  f.face(0,f.L,6.92,7.24,0,pale);
  f.slab(0,f.L,6.92,-1.84,0,down,reveal);
  f.slab(0,f.L,3.19,-2.14,-1.84,down,reveal);
  f.face(0,f.L,-3,.37,0,slate);
  f.slab(0,f.L,.37,-2.14,0,up,slate);

  // The frames at U=4..6 and 10..12 are narrow. A third, wider
  // canopy has one intermediate support. Treads fit local DEM.
  for(const [l,r,d,posts] of [[3.91,6.38,.94,[4.04,6.23]],[9.78,12.36,.98,[9.93,12.19]],
    [19.94,26.64,1.54,[20.11,23.28,26.43]]]){
    f.box(l,r,2.89,3.24,-2.14,d,steel);
    f.box(l-.03,r+.03,3.24,3.3,-1.84,d+.06,slate);
    for(const u of posts){
      const v=d-.22;
      f.box(u-.065,u+.065,-1.5,2.89,v-.065,v+.065,steel);
      grid?.addPolygon([f.at(u-.065,v-.065),f.at(u+.065,v-.065),f.at(u+.065,v+.065),f.at(u-.065,v+.065)]);
    }
    const foot=dem.surfaceAt(...f.at((l+r)*.5,.87))-base;
    if(foot<.28){
      for(let j=0;j<3;j++)
        f.box(l+.21,r-.21,-1.5,.37-(.37-foot)*(j+1)/4,j*.29,(j+1)*.29,slate);
      grid?.addPolygon([f.at(l+.21,0),f.at(r-.21,0),f.at(r-.21,.87),f.at(l+.21,.87)]);
    }
  }
}

export function renderCentreFace56(b,i,builder,base,dem,grid){
  if(b.i===4736&&jesenskehoFront(b,i,builder,base,grid,recess))return true;
  if(b.i===2397&&shop630Front(b,i,builder,base,recess))return true;
  if(mill64Plan(b)&&b.h===8.83)return mill64Face(b,i,builder,base,recess);
  const key=b.i+'_'+i,plan=plans[key];
  if(!plan || b.h!==plan[0] || !matches(b,i,plan[1]) || (b.sectionEave && !(b.i===5069 && b.roof53)))return false;
  const f=localFacade47(b,i,builder,base),{box,face,L}=f;
  if(key==='2570_3'){
    eastGable64(f,base,recess);
    return true;
  }
  if(key==='2396_6'){
    malohontska(f,base,dem,grid);
    return true;
  }
  if(key==='2115_4'){
    blueFront(f,base,dem);
    return true;
  }
  if(key==='4502_0'||key==='4502_4'){
    hatvaniho(f,i===4,b.h,base);
    if(i===4)terrace4502(f,grid);
    return true;
  }
  if(key==='4502_1'||key==='4502_5')sides4502(f,i,grid);
  let bottom=-3;
  for(const [height,col,openings] of plan[3]){
    const top=height??b.h;
    const bays=openings.map(([l,r,y,t,n=1,rail,cover])=>({
      l,r,b:y??(dem.surfaceAt(...f.at((l+r)/2,0))-base-.04),t,n,rail,cover,entry:y==null,
    }));
    // The projected photo fixes the horizontal positions. Pass 26 has
    // a lateral offset on this return but clearly separates the two doors
    // from the raised thresholds and the panel in front of the plaster.
    if(key==='2570_6')for(const q of bays)if(q.entry)q.b=q.l<7?.48:.50;
    // On 2396_1 the upper glass lies in front of the ground floor.
    // The two registered sweeps resolve both the step and the recess.
    const d=key==='2396_1'?(bottom<0?.18:.52):0;
    const wall=d?localFacade47({p:[f.at(0,d),f.at(L,d)]},0,builder,base):f;
    perforatedWall(builder,[wall.x,wall.z],[f.a,f.c],f.n,L,base,bottom,top,bays,rgb(col));
    for(const [j,q] of bays.entries())recess(wall,q,plan[2],q.entry && b.i===2570,
      key==='2570_4'?-.22:key==='2570_6'?[-.22,-.45,-.33,-.44][j]:
      key==='2362_13'?-.01-depths1949[j]:
      key==='5361_1'?-.26:d?(bottom<0?-.14:-.21):undefined);
    if(d){
      f.side(0,bottom,top,0,d,-1,pale);
      f.side(L,bottom,top,0,d,1,pale);
    }
    bottom=top;
  }
  if(b.i===2570){
    box(0,L,5.55,5.7,-.02,.16,rgb('b9a593'));
    if(i===4){
      // Narrow attachments on both sides of the window in 2570_4.
      for(const u of [1.04,4.48])box(u-.086,u+.086,3.16,3.87,-.015,.53,steel);
    }else if(i===6){
      for(const [l,r] of [[0,4.79],[6.07,9.14],[10.09,L]])
        face(l,r,-2,1.21,.012,rgb('916f65'));
      box(4.79,6.15,3.02,3.44,0,.09,brown);
      for(const [l,r] of [[3.82,4.44],[6.55,7.19]])box(l,r,3.02,3.62,0,.102,rgb('3d3230'));
      // The panel to the right of the entrance stands proud of the wall.
      box(6.08,6.91,.37,2.53,0,.21,rgb('573930'));
      for(const [l,r] of [[4.64,6.22],[9.09,10.14]]){
        box(l,r,-.8,.47,-.01,.36,rgb('a18b7e'));
        box(l,r,-.8,.28,.36,.68,rgb('866e65'));
        grid?.addPolygon([f.at(l,0),f.at(l,.68),f.at(r,.68),f.at(r,0)]);
      }
    }
  }
  if(b.i===2382){
    box(0,L,4.24,4.37,-.014,.18,pale);
    if(i===1)box(0,L,4.11,4.22,.025,.18,red);
  }
  if(key==='2362_11'){
    // This horizontal dark field is visible in the cropped photo, but
    // individual panel joints and wording cannot be resolved.
    face(2.78,L,2.38,3.39,.015,rgb('694954'));
  }else if(key==='2362_13'){
    for(let j=0;j<=8;j++){
      const u=1.81+1.54*j;
      box(u-.12,u+.12,1.36,4.5,-.012,.077,pale);
    }
    face(.8,1.57,0,5.7,.012,rgb('684849'));
  }
  if(key==='2396_1'){
    f.slab(0,L,3.1,.18,.52,down,pale);
    f.slab(0,L,b.h,0,.52,up,pale);
    box(1.34,L,3.05,3.16,.19,.56,pale);
    box(1.32,L,4.24,4.37,.521,.58,pale);
    box(7.13,7.98,3.31,3.87,.51,.88,reveal);
    for(let k=0;k<5;k++)face(7.18,7.86,3.38+k*.083,3.42+k*.083,.894,steel);
  }
  if(key==='2397_7'){
    for(const [a,c] of [[0,9.92],[11.58,20.21],[21.14,24.83],[26.24,L]])
      face(a,c,-2,1.86,.009,rgb('c3916b'));
    for(const u of [.31,6.24,12.37,18.22,21.58]){
      // The first two upper strip windows start just behind a pier.
      box(u-.22,u+.22,1.86,u===6.24||u===12.37?5.83:b.h,0,.052,pink);
    }
    box(0,L,3.17,3.39,0,.17,steel);
    box(9.12,12.01,3.49,4.22,0,.105,rgb('67abae'));
  }else if(b.i===2397){
    const u=i===0?6.34:5.82;
    box(u-.22,u+.22,1.76,b.h,0,.063,pink);
    box(0,L,3.37,3.45,0,.07,pale);
    const [l,r,h]=i===0?[6.77,8.17,1.75]:[9.84,11.72,1.02];
    for(const [a,c] of [[0,l],[r,L]]){
      const end=i===0 && a>0?9.22:c;
      face(a,end,-2,h,.009,rgb('a97b60'));
      if(end<c){
        face(end,11.24,-2,1.08,.009,rgb('a97b60'));
        face(11.24,c,-2,h,.009,rgb('a97b60'));
      }
    }
  }
  if(b.i===2485){
    box(0,L,4.08,4.23,0,.13,slate);
    druzstevnaCanopy(f);
  }
  if(b.i===5069){
    box(.63,.75,-2,b.h,.006,.12,brown);
    box(4.92,5.77,4.22,4.93,0,.33,slate);
    for(let k=0;k<6;k++)face(4.98,5.71,4.28+k*.10,4.33+k*.10,.341,reveal);
  }
  if(b.i===5361 && i!==1)box(0,L,4.11,4.29,0,.17,slate);
  return true;
}

export function renderCentreDeck56(b,builder,base){
  if(b.rf?.m!=='flat'||b.ho?.length)return;
  if(b.i===2397&&b.source630)shop630Roof(b,builder,base);
  if(b.i===2115 && b.h===3.78 && b.surveyRidge===4.64 && matches(b,4,plans['2115_4'][1]))
    solarRacks(localFacade47(b,4,builder,base));
  if(b.i===4736)jesenskehoRoom(b,builder,base);
  if(b.i===2485 && b.h===8.21 && matches(b,2,plans['2485_2'][1])){
    const {slab}=localFacade47(b,2,builder,base);
    // Orthophoto, rectified to the 26 x 31 m roof. Keep the two staggered
    // white clearances and the break in the middle row visible from above.
    for(let row=0;row<19;row++)for(let col=0;col<15;col++){
      if(((row===6 || row===7) && (col===8 || col===9)) ||
         (row===9 && (col===6 || col===7)) || ((row===13 || row===14) && col===7))continue;
      const u=.81+col*1.65,d=.96+row*1.54;
      slab(u,u+1.34,8.33,-d-1.17,-d,up,slate);
    }
  }
}

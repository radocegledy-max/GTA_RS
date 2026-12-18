import {Color} from 'three';
import {localFacade47} from './retail47.js';

const color=h=>new Color('#'+h).toArray();
const steel=color('5f6063'),rail=color('a69c97'),concrete=color('a6968b');
const edge=color('c7b9aa'),shade=color('51494b'),slate=color('414956');
function checked(b){
  if(b.c!=='house'||b.zbgis||b.west||b.ho?.length)return false;
  if(b.i===5473)return b.h===5.24&&b.surveyRidge===8.44&&b.sectionWindows?.[7]?.[2]===9.47&&
    b.p?.[7]?.[0]===645.7&&b.p[7][1]===-376.5&&b.p[0][0]===658.8&&b.p[0][1]===-358.8;
  return b.i===1532&&b.h===3.93&&b.surveyRidge===9.05&&b.p?.[5]?.[0]===-920.4&&
    b.p[5][1]===693&&b.p?.[6]?.[0]===-929.3&&b.p[6][1]===689.3;
}
function quad(f,pts,normal,col){
  f.builder.addQuad('plasterClean',...pts,[0,0],[1,0],[1,1],[0,1],normal,col,true);
}
// d is along the stair, from the threshold to the pavement. Join the
// two sloping edges with four faces so they read from both directions.
function incline(f,l,r,a,z,b,y,h,top,sides){
  const A=f.p(l,z,a),B=f.p(r,z,a),C=f.p(r,y,b),D=f.p(l,y,b);
  const low=([x,y,z])=>[x,y-h,z],gradient=(z-y)/(b-a);
  const n=[f.n[0]*gradient,1,f.n[2]*gradient].map(q=>q/Math.hypot(gradient,1));
  quad(f,[A,B,C,D],n,top);
  quad(f,[A,D,C,B].map(low),n.map(q=>-q),sides);
  quad(f,[low(A),low(D),D,A],[-f.a,0,-f.c],sides);
  quad(f,[low(B),low(C),C,B],[f.a,0,f.c],sides);
  quad(f,[low(C),low(D),D,C],f.n,sides);
}
// Cintorínska 715/2A. Run 19 and the merged section show five
// successive 16 cm risers from the apron at .11 to the landing at .91.
export function cintorinskaEntry71(b,i,u,builder,base,grid){
  if(i!==7||u!==9.47||b.i!==5473||!checked(b)||b.homeDoors?.[i])return null;
  const f=localFacade47(b,i,builder,base),l=8.20,r=10.66;
  const breaks=[0,.86,1.18,1.49,1.81,2.13,2.68];
  for(let k=0;k<6;k++){
    const y=.91-k*.16,a=breaks[k],d=breaks[k+1];
    f.box(l,r,-.46,y-.044,a,d,concrete);
    f.box(l-.011,r+.011,y-.044,y,a,d+.026,edge);
  }
  for(const x of [l+.073,r-.073]){
    f.box(x-.023,x+.023,1.828,1.878,.02,.86,rail);
    incline(f,x-.023,x+.023,.86,1.878,2.21,1.078,.05,rail,steel);
    for(const [d,top,y] of [[.16,1.86,.91],[.84,1.86,.91],[1.55,1.45,.43],[2.18,1.08,.11]]){
      f.box(x-.022,x+.022,y,top,d-.022,d+.022,steel);
    }
    incline(f,x-.013,x+.013,.86,1.53,2.21,.73,.027,rail,steel);
  }
  incline(f,7.72,11.32,.006,3.83,2.42,2.74,.116,slate,shade);
  f.box(7.68,11.36,2.63,2.77,2.39,2.49,steel);
  for(const x of [7.88,11.16])incline(f,x-.04,x+.04,.003,2.08,1.41,3.08,.077,steel,shade);
  const [x,z]=f.at((l+r)*.5,1.35);
  grid?.addOrientedBox?.(x,z,1.244,1.36,Math.atan2(-f.c,f.a));
  return .91;
}
function bar(f,x,z,u,d,h){
  const length=Math.hypot(u-x,d-z),s=(u-x)/length,t=(d-z)/length;
  const offset=(a,b,k)=>f.p(a-.027*t*k,h,b+.027*s*k);
  const A=offset(x,z,1),B=offset(u,d,1),C=offset(u,d,-1),D=offset(x,z,-1);
  const low=([x,y,z])=>[x,y-.054,z],n=[-t*f.a+s*f.n[0],0,-t*f.c+s*f.n[2]];
  quad(f,[A,B,C,D],[0,1,0],rail);
  quad(f,[D,C,B,A].map(low),[0,-1,0],steel);
  quad(f,[low(A),low(B),B,A],n,steel);
  quad(f,[low(C),low(D),D,C],n.map(q=>-q),steel);
}
export function houseAerials71(b,builder,base){
  if(!checked(b))return;
  const metal={addQuad(_, ...args){builder.addQuad('anthraciteMetal',...args);}};
  const f=localFacade47(b,b.i===5473?7:5,metal,base);
  builder.antennaPass?.(true);
  if(b.i===5473){
    // Isolated rods on the ridge, six, six and eleven SRF1 returns.
    for(const [x,d,h] of [[2.14,-6.09,9.39],[11.26,-6.31,9.39],[20.19,-6.27,9.23]]){
      f.box(x-.017,x+.017,8.08,h,d-.017,d+.017,steel);
    }
  }else{
    // #1532. Both run 48 and run 49 retain the two crossing arms.
    f.box(8.13,8.23,8.74,11.16,-9.02,-8.92,steel);
    for(const h of [10.06,11.12]){
      bar(f,6.79,-9.56,7.82,-7.85,h);
      bar(f,7.45,-8.46,9.18,-9.59,h);
    }
    for(const [x,d] of [[7.12,-9.01],[7.82,-7.85],[7.51,-8.37],[8.81,-9.35]]){
      f.box(x-.024,x+.024,10.03,11.94,d-.024,d+.024,rail);
    }
  }
  builder.antennaPass?.(false);
}

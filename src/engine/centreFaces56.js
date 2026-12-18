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
const plans={
  '2570_3':[9.51,[9.4,206.9,9.8,196.7],brown,[

    [null,'dec9a7',[[.76,1.49,2.52,3.66],[1.94,2.62,2.52,3.66],door(2.92,4.20,4.01),
      [6.24,7.88,2.08,3.7,2,3.22]]]]],
  '2570_4':[9.51,[9.8,196.7,4.2,196.6],brown,[
    [1.36,'9b736b',[]],[null,'dac6ac',[[2.32,4.03,2.11,3.83,2,3.37]]]]],
  '2570_6':[9.51,[4.2,196.8,-6,196.5],brown,[
    [null,'d7bda0',[[2.08,3.53,1.88,4.09,2,3.32],door(4.79,6.91,3.43,2),
      [7.39,8.98,1.88,4.09,2,3.32],door(9.14,10.09,3.46),
      ...row([2.77,4.95,7.75],1.45,6.8,8.74,2,8.22)]]]],
  '2799_1':[11.92,[120.4,377.5,125.9,368],steel,[
    [1.43,'9b9993',[]],[null,'e7e5df',[
      ...row([1.45,3.1],1.01,1.77,3.29,2),...row([1.45,3.1],1.03,5.51,8.34,2,7.51),
      ...row([1.45,3.1],1.04,9.80,11),[6.55,8.61,2.9,6.10,2,5.05],
      [6.55,8.61,7.94,11.1,2,10.08]]]]],
  '2799_2':[11.92,[125.9,368,121.3,365.3],steel,[
    [1.04,'9b9993',[]],[null,'e7e5df',[[2.44,3.92,1.65,3.9,2,3.24],[2.44,3.92,5.15,7.4,2,6.76]]]]],
  '2799_6':[11.92,[119,363.9,114.6,361.3],steel,[
    [null,'e7e5df',[door(2.49,3.76,2.17),[2.49,3.76,3.33,5.38,2,4.83],
      [2.28,3.55,8.26,10.28,2,8.88]]]]],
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
  '2396_1':[7.24,[-466,66.1,-455.1,56.6],pale,[
    [null,'eeeae5',[[2.61,7.18,1.06,2.99,4,2.56,red],[8.51,11.26,1.02,2.94,3,2.52],
      door(11.64,12.72,2.79),[12.98,13.66,.78,2.84],[2.51,7.01,4.51,6.31,4],[8.32,12.73,4.51,6.31,3]]]]],
  '2397_0':[7.36,[-447.1,65.9,-456.5,74.2],pale,[
    [null,'e5cbba',[[.78,1.29,2.43,3.11],[2.79,4.23,2.43,3.11],[5.75,6.17,2.43,3.11],
      door(6.77,8.17,2.88,2),[9.22,11.24,1.2,2.68],[.97,5.55,4.97,6.54,4]]]]],
  '2397_6':[7.36,[-436.6,97.1,-427.2,89],pale,[
    [null,'ead5c4',[[.52,2.94,1.14,3.4,2,2.97],door(9.84,11.72,3.1,2)]]]],
  '2485_2':[8.21,[496.5,52.8,481.5,74.1],slate,[
    [4.12,'695863',[[6.52,12.14,1.71,3.64,4,3.11],door(13.13,15.11,3.65,2),
      [15.86,18.78,1.71,3.64,2,3.11],[19.68,25.55,1.71,3.64,4,3.11]]],
    [null,'b5b4b8',[[6.6,12.31,5.72,7.21,3],[12.91,18.95,5.72,7.21,3],[19.52,25.54,5.72,7.21,3]]]]],
  '4736_4':[11.75,[10.3,-304,14.8,-309],pale,[
    [.61,'b64f43',[]],[null,'e8e5e2',[]]]],
  '5069_1':[11.41,[438.9,-265.6,445.1,-258.8],brown,[
    [4.02,'b99887',[[2.34,4.16,1.4,3.8,3,2.5],door(7.21,9.11,3.82,2)]],
    [null,'c6a9a2',[...row([3.25],1.82,5.68,7.54,3,6.58),...row([3.25],1.82,9.26,11.21,3,10.19),
      [5.66,9.06,5.86,7.98],[5.66,9.06,9.46,11.33]]]]],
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
  // Continuous coping heights in sections 2382_1/_2/_3 and 4736_3/_4/_5/_8.
  // Leave the single 15 m cluster on Jesenského as a separate roof room.
  for(const b of models){
    const hall=b.i===2382;
    if((!hall && b.i!==4736) || b.h!==(hall?8.37:9.31) || b.p.length!==(hall?5:9) ||
       b.c!=='commercial' || b.rf?.m!=='flat'|| b.ho?.length || b.surveyRidge || b.sectionEave ||
       !matches(b,hall?1:4,plans[hall?'2382_1':'4736_4'][1]))continue;
    b.h=hall?9.26:11.75;
    b.estimate={source:'scan',h:b.h};
    b.calibrated=false;
  }
}
const up=[0,1,0],down=[0,-1,0];
const reveal=rgb('867e77'),wood=rgb('9e6243');
function recess(f,q,trim,solid){
  const {l,r,b,t,n,rail,cover,entry}=q;
  f.side(l,b,t,-.16,0,1,reveal);
  f.side(r,b,t,-.16,0,-1,reveal);
  f.slab(l,r,t,-.16,0,down,reveal);
  f.slab(l,r,b,-.16,0,up,reveal);
  f.face(l,r,b,t,-.16,trim);
  const a=b+(entry ? .18 : .08),c=t-.08;
  const levels=rail?[a,rail-.035,rail+.035,c]:[a,c];
  const step=(r-l-.09)/n;
  for(let k=0;k<n;k++){
    const u=l+.045+step*k;
    for(let j=0;j<levels.length;j+=2){
      const tint=cover || (solid?wood:null);
      f.face(u+.035,u+step-.035,levels[j],levels[j+1],-.15,tint??undefined,tint?'plasterClean':'winGlassModern');
    }
  }
  if(entry){
    const u=l+.045+step;
    f.box(u-.18,u-.14,b+.96,b+1.23,-.15,-.07,steel);
  }else{
    f.box(l-.036,r+.036,b-.065,b,-.04,.092,trim);
  }
}

// Segmental arch at the Družstevná shop. The spring points and crown
// follow 2485_2. The curved sheet has a dark rim and two end supports.
function canopy(f){
  const {p,n,builder}=f;
  const depth=1.47;
  for(let j=0;j<16;j++){
    const curve=(k)=>[16.33+(k-8)*.535,5.87-1.42*((k-8)/8)**2];
    const [u,h]=curve(j),[v,t]=curve(j+1);
    const quad=(a,b,c,d,normal,tint)=>builder.addQuad('plasterClean',a,b,c,d,
      [0,0],[1,0],[1,1],[0,1],normal,tint);
    quad(p(u,h,.002),p(v,t,.002),p(v,t,depth),p(u,h,depth),up,glass);
    quad(p(u,h-.16,.002),p(u,h-.16,depth),p(v,t-.16,depth),p(v,t-.16,.002),down,steel);
    quad(p(u,h-.16,depth),p(v,t-.16,depth),p(v,t,depth),p(u,h,depth),n,steel);
    if(!(j%4))f.box(u-.035,u+.035,h-.18,h+.02,0,depth+.025,slate);
  }
  for(const u of [12.10,20.56])f.box(u-.05,u+.05,3.98,4.51,0,depth,steel);
}

export function renderCentreFace56(b,i,builder,base,dem){
  const key=b.i+'_'+i,plan=plans[key];
  if(!plan || b.h!==plan[0] || !matches(b,i,plan[1]) || (b.sectionEave && !(b.i===5069 && b.roof53)))return false;
  const f=localFacade47(b,i,builder,base),{box,face,L}=f;
  let bottom=-3;
  for(const [height,col,openings] of plan[3]){
    const top=height??b.h;
    const bays=openings.map(([l,r,y,t,n=1,rail,cover])=>({
      l,r,b:y??(dem.surfaceAt(...f.at((l+r)/2,0))-base-.04),t,n,rail,cover,entry:y==null,
    }));
    perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,L,base,bottom,top,bays,rgb(col));
    for(const q of bays)recess(f,q,plan[2],q.entry && b.i===2570);
    bottom=top;
  }
  if(b.i===2570){
    box(0,L,5.55,5.7,-.02,.16,rgb('b9a593'));
    const ends=i===3?[[0,2.92],[4.2,L]]:i===6?[[0,4.79],[6.91,9.14],[10.09,L]]:[];
    for(const [l,r] of ends)face(l,r,-2,1.37,.012,rgb('916f65'));
    if(i===6)box(4.79,6.91,3.64,4.08,0,.09,brown);
  }
  if(b.i===2799){
    box(0,L,11.39,11.54,0,.13,steel);
    if(i===1){
      for(const u of [.55,10.22])box(u-.18,u+.18,-2,11.92,0,.065,steel);
    }
    if(i===2 && !b.ho?.length)box(0,L,7.63,7.78,0,.12,steel);
  }
  if(b.i===2382){
    box(0,L,4.24,4.37,-.014,.18,pale);
    if(i===1)box(0,L,4.11,4.22,.025,.18,red);
  }
  if(b.i===2396){
    box(1.34,L,3.05,3.16,0,.18,pale);
    box(1.32,L,4.24,4.37,0,.19,pale);
    box(7.13,7.98,3.31,3.87,.01,.37,reveal);
    for(let k=0;k<5;k++)face(7.18,7.86,3.38+k*.083,3.42+k*.083,.384,steel);
  }
  if(b.i===2397){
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
    canopy(f);
  }
  if(b.i===4736)box(0,L,1.14,1.22,0,.036,rgb('b57a71'));
  if(b.i===5069){
    box(.63,.75,-2,b.h,.006,.12,brown);
    box(4.92,5.77,4.22,4.93,0,.33,slate);
    for(let k=0;k<6;k++)face(4.98,5.71,4.28+k*.10,4.33+k*.10,.341,reveal);
  }
  if(b.i===5361)box(0,L,4.11,4.29,0,.17,slate);
  return true;
}

export function renderCentreDeck56(b,builder,base){
  if(b.rf?.m!=='flat'||b.ho?.length)return;
  if(b.i===4736 && b.h===11.75 && matches(b,3,[-8.5,-319.5,10.3,-304])){
    const {box}=localFacade47(b,3,builder,base);
    // The white roof room starts at 2 m behind the facade. On its near
    // side the 39 high returns extend from U=3.0 to U=6.3.
    box(3,6.3,11.79,14.53,-5.04,-2,pale);
    box(2.94,6.36,14.53,14.70,-5.1,-1.94,slate);
  }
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

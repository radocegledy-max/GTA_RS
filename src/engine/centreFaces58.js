import {hotel59Sign} from './hotel59.js';
import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Registered frames keyed by building_edge, checked against the colour SRF1
// sections. No photographs are applied as textures. U along the footprint,
// Y relative to yg + .14. A null sill follows the terrain at the threshold.
const rgb=hex=>new Color('#'+hex).toArray();
const pale=rgb('e9e6de'),brown=rgb('594238'),steel=rgb('454952');
const gold=rgb('b6a444'),wood=rgb('684331'),oak=rgb('4d3128'),terra=rgb('ae7856');
const up=[0,1,0],down=[0,-1,0],reveal=rgb('867e77');
const row=(centres,w,y,t,n=1,rail)=>centres.map(x=>[x-w/2,x+w/2,y,t,n,rail]);
const door=(l,r,t,n=1,cover)=>[l,r,null,t,n,null,cover];
const vents=(x,y=.92,w=.76)=>row(x,w,y,y+.44).map(([l,r,b,t])=>[l,r,b,t,3,null,steel]);
const grid=(x,w,n)=>[...row(x,w,2.54,4.76,n,4.06),...row(x,w,7.67,9.52,n,8.94)];
const pair=(x,w)=>[...row(x,w,.58,1.76,2),...row(x,w,3.54,5.37,2,4.94)];
const plans={
  // Daxnerova. Recessed two-leaf vehicle gate and six barred ground lights.
  '4731_21':['d7d4d2',brown,[
    ...row([1.76,4.72,7.34,13.07,15.77,19.36],1.09,1.59,3.69,2,3.05),
    door(9.06,11.73,3.68,2,oak),...vents([1.77],.54,1.32),
    ...row([1.83,4.83,7.56,10.48,13.38,16.18,19.84],1.21,6.36,8.6,2,7.94)]],
  '4731_22':['d7d4d2',brown,[door(.39,1.75,3.34,2,wood),...row([1.1],1.19,6.36,8.6,2,7.94)]],
  '2385_2':['f2eee6',pale,[
    ...row([2.83,7.86,10.17],1.42,.84,3.41,2,2.69),door(3.95,5.62,3.39,2),
    // Original atlas crop ends at the porch. Two full SRF1 runs
    // resolve three matching windows, all with transoms, above it.
    ...row([2.94,7.86,10.17],1.46,4.87,6.57,2,5.99)]],
  '5071_3':['b7b0ac',pale,[...row([2.55,7.24],1.84,1.54,2.94,3),
    ...row([2.55,7.24],1.84,4.86,6.3,3)]],
  // Tall post-office wing. Retain the separate roof and upper service box.
  '2198_9':['cea27c',steel,[door(.28,2.68,3.73,2),
    [.16,2.63,5.34,7.11,2],[.16,2.63,8.7,10.34,2]]],
  '2561_29':['d6d2c9',gold,[...grid([3.85],4.08,6),...vents([2.69,5.14],1.02,.68)]],
  '2561_31':['d6d2c9',gold,[...grid([3.02,6.59],2.65,4),...vents([2.39,4.81,7.16],1.02,.68)]],
  '2561_0':['d6d2c9',gold,[...grid([2.86],4.05,6),...vents([1.59,4.02],1.02,.68)]],
  // B. Bartóka. Gate at the left of 2569, one grille on the short return.
  '2569_2':['d5b9a2',brown,[door(.43,3.06,5.31,2,oak),[5.4,6.34,2.6,4.31,2,3.89],...vents([5.91],.78)]],
  '2569_6':['d5b9a2',brown,[[.68,1.87,2.6,4.31,2,3.89],...vents([1.28],.78,.97)]],
  '2572_1':['d8a388',brown,[...row([2.53,6.56],2.18,3.16,5.07,3,4.58),
    ...row([2.53,6.56],2.18,8.01,8.95,3),...vents([1.73,3.35,5.85,8.38],1.08),
    door(6.83,7.84,2.51),door(9.29,10.37,5.52,1,oak)]],
  '2576_1':['d8a388',brown,[...row([4.4,8.66],2.21,3.16,5.07,3,4.58),
    ...row([3.28,7.56],2.18,7.9,9.94,3,9.45),...vents([5.24,7.82,9.5],1.08),
    door(.04,1.54,5.52,1,oak),door(3.04,4.08,2.51)]],
  '2146_1':['e5d6c9',brown,[...row([2.44,13.15],2.08,2.16,4.5,3,3.96),
    ...row([6.82,8.96],1.54,2.16,4.5,2,3.96)]],
  '4914_0':['d5af8a',pale,[[1.81,2.74,1.53,3.29,1,null,rgb('bcb8b5')],
    [3.58,4.53,1.53,3.29,1,null,rgb('bcb8b5')],...row([6.94,8.82],.93,1.53,3.29)]],
  '4914_1':['d5af8a',pale,[[2.08,3.02,1.53,3.29]]],
  // Železničná. Three turquoise bays with unequal sill heights around two entries.
  '4927_0':['86ced0',pale,[[.49,2.29,1.53,4.2,3,3.46],door(2.84,3.78,2.44,1,steel),
    ...vents([1.42],.42,.69)]],
  '4927_2':['86ced0',pale,[[.08,1.12,1.8,4.13,2,3.5],[2.43,3.48,1.38,4.08],
    door(4.01,5.06,4.08),[6.06,7.11,1.38,4.08],door(8.13,9.17,4.08),
    [9.58,10.77,1.38,4.08,1,3.44],[12.04,13.34,1.8,4.13,2,3.5]]],
  '4927_4':['86ced0',pale,[door(.68,1.65,2.65),[1.99,3.68,1.53,4.2,3,3.46],...vents([2.83],.42,.69)]],
  '4846_8':['f4f3ef',steel,[...row([1.87,3.38],1.16,1.24,2.85),...row([1.87,3.38],1.16,4.57,5.98)]],
  '4846_3':['f4f3ef',wood,[door(.57,1.66,2.43)]],
  '4846_6':['f4f3ef',wood,[door(.57,1.66,2.43)]],
  // Two slender panes on the return, four on the main frontage. The site
  // slopes almost a metre down from the short blank wall to the entrance.
  '3131_5':['e7e4dc',steel,[...row([1.84,8.41],1.48,1.13,5.53,1,2.43)]],
  '3131_2':['e7e4dc',steel,[[4.06,4.98,.12,1.56,2,1.04]]],
  '3131_4':['e7e4dc',steel,[...row([1.65,4.53,7.41,10.38],1.54,.35,3.6,1,1.61)]],
  '5560_0':['e7e1d8',pale,[[2.16,10.17,.57,1.98,9,1.28]]],
  '5560_4':['f2f1ee',pale,[]],
  '5560_6':['f2f1ee',wood,[...row([1.08,2.03],.84,1.85,3.31,1,2.34),door(3.96,5.1,2.25)]],
  '4710_1':['f2eee8',pale,[...row([2.29,4.94,7.47],1.14,2.04,4.05,2,3.58),
    ...row([2.29,4.94,7.47],1.14,5.94,7.94,2,7.44),...row([2.29,4.94,7.47],1.14,9.62,11.48,2,11)]],
  '2807_10':['c6ccba',pale,[]],
  '2807_13':['e2d9be',pale,[[.96,2.33,1.91,3.83,2,3.37]]],
  '3669_1':['a4bb96',pale,[...row([1.85,4.82,8.61],2.32,1.13,2.34,3),...row([1.85,4.82,8.61],2.32,3.12,4.56,3)]],
  '3669_3':['939daa',pale,[door(.44,2.6,2.19,2),[.44,2.6,3.12,4.56,3]]],
  '3669_5':['a4bb96',pale,[...row([1.34,4.8],2.32,.68,2.55,3),...row([1.34,4.8],2.32,3.12,4.56,3)]],
  '4844_0':['e1dbd1',pale,[...pair([1.69],1.15)]],
  '4844_8':['e1dbd1',pale,[...pair([4.08],1.17)]],
  '4844_12':['e1dbd1',pale,[...pair([2.86,4.13,9.18,10.43],1.04),...row([3.49,9.8],2.24,7.21,8.61,3,8.24)]],
  '2435_1':['dea887',brown,[[1.88,3.5,1.99,4.1,2,3.54],...vents([2.68],.42,1.32)]],
  '2435_3':['dea887',brown,[[2.02,3.95,1.99,4.1,3,3.54]]],
  '2435_5':['dea887',brown,[[.99,2.42,1.99,4.1,2,3.54]]],
  // Daxnerova 44. The fifth surround on the long wall is filled in.
  '4664_0':['e4d7d3',pale,[...row([1.97,5.44],1.08,2.12,3.68,2),
    ...row([9.16,14.53],1.08,2.12,4.27,2,3.68),...vents([14.53,20.36],.37,.78)]],
  '4664_2':['e4d7d3',pale,[...row([2.52,6.77,10.03,14.27],1.13,2.12,4.27,2,3.68)]],
};
// Guard each surveyed edge and eave so an updated footprint never inherits old holes.
const edges={
  '4731_21':[9.74, -27.4, -276.2, -10.8, -260.5],
  '4731_22':[9.74, -10.8, -260.5, -7.9, -260.7],
  '2385_2':[7.43, -403.6, 101.1, -394.1, 93.3],
  '5071_3':[7.89, 428.8, -281.9, 435.4, -274.6],
  '2198_9':[10.5, -472.8, 6.8, -475, 8.9],
  '2561_29':[10.26, -102.9, 192.4, -108.9, 192.2],
  '2561_31':[10.26, -108.9, 192.1, -118, 191.6],
  '2561_0':[10.26, -118, 191.8, -123.9, 191.5],
  '2569_2':[8.57, -6, 196.5, -12.4, 196.3],
  '2569_6':[8.57, -14.5, 196.2, -17.6, 196],
  '2572_1':[9.03, -34.8, 195.3, -45.2, 194.8],
  '2576_1':[11.36, -45.2, 194.8, -55.4, 194.2],
  '2146_1':[7.44, 353, -35.3, 343.5, -22.7],
  '4914_0':[5.06, 157, -327.3, 150.8, -318.3],
  '4914_1':[5.06, 150.8, -318.3, 158.4, -313],
  '4927_0':[6.42, 163.1, -227.2, 168.6, -227.5],
  '4927_2':[6.42, 168.6, -227.1, 182.5, -227.4],
  '4927_4':[6.42, 182.5, -227.7, 189.9, -227.8],
  '4846_8':[6.28, -116.3, -295.3, -112.2, -300.7],
  '4846_3':[6.28, -118.7, -284.5, -117.3, -286.2],
  '4846_6':[6.28, -113.9, -290.8, -112.5, -292.5],
  '3131_5':[7.92, 171.4, 415.5, 181.4, 421.2],
  '3131_2':[7.92, 163, 385.7, 158.3, 393.9],
  '3131_4':[7.92, 177.5, 404.9, 171.4, 415.5],
  '5560_0':[4.33, 630.2, -645.8, 619.8, -644.7],
  '5560_4':[4.33, 616.5, -619.5, 622, -620.1],
  '5560_6':[4.33, 622.7, -613.1, 633.2, -614],
  '4710_1':[12.46, 115, -292.2, 108.6, -298.3],
  '2807_10':[6.46, 151.9, 244.3, 144.4, 254.5],
  '2807_13':[6.46, 151.7, 259.8, 155.3, 262.4],
  '3669_1':[6.2, 581.3, -65.9, 574.8, -57.3],
  '3669_3':[6.2, 573, -58.7, 571.1, -56.2],
  '3669_5':[6.2, 572.9, -54.8, 569, -49.7],
  '4844_0':[8.89, -97, -300.5, -92.4, -296.6],
  '4844_8':[8.89, -83, -292, -78.3, -287.9],
  '4844_12':[8.89, -74.5, -300.2, -84.1, -308.3],
  '2435_1':[5.54, 64.2, -101, 61.3, -104.5],
  '2435_3':[5.54, 61.5, -104.6, 57.6, -109.2],
  '2435_5':[5.54, 57.5, -109.1, 54.9, -111.9],
  '4664_0':[6.51, -282.7, -521.9, -293.7, -502.8],
  '4664_2':[6.51, -294.1, -500.7, -279.8, -489.2],
};
function recess(f,q,trim,inset=.16){
  const {l,r,b,t,n,rail,cover,entry}=q;
  f.side(l,b,t,-inset,0,1,reveal);
  f.side(r,b,t,-inset,0,-1,reveal);
  f.slab(l,r,t,-inset,0,down,reveal);
  f.slab(l,r,b,-inset,0,up,reveal);
  f.face(l,r,b,t,-inset,trim);
  const a=b+(entry ? .18 : .08),c=t-.08;
  const levels=rail?[a,rail-.035,rail+.035,c]:[a,c];
  const step=(r-l-.09)/n;
  for(let k=0;k<n;k++){
    const u=l+.045+step*k;
    for(let j=0;j<levels.length;j+=2){
      const tint=cover;
      f.face(u+.035,u+step-.035,levels[j],levels[j+1],.01-inset,tint??undefined,tint?'plasterClean':'winGlassModern');
    }
  }
  if(entry){
    const u=l+.045+step;
    f.box(u-.18,u-.14,b+.96,b+1.23,-.15,-.07,steel);
  }else{
    f.box(l-.036,r+.036,b-.065,b,-.04,.092,trim);
  }
}

// A second paint band is always clipped to the opening boundaries.
// In particular, keep the low cellar grilles and thresholds uncovered.
function band(f,bays,l,r,b,t,col){
  const holes=bays.filter(q=>q.b<t&&q.t>b&&q.r>l&&q.l<r);
  const cuts=[l,...holes.flatMap(q=>[q.l,q.r]).filter(x=>x>l&&x<r),r].sort((a,c)=>a-c);
  for(let j=1;j<cuts.length;j++){
    const u=cuts[j-1],v=cuts[j];
    if(v-u<.001)continue;
    let y=b;
    for(const q of holes.filter(q=>q.l<v&&q.r>u).sort((a,c)=>a.b-c.b)){
      if(q.b-y>.001)f.face(u,v,y,q.b,.009,col);
      y=Math.max(y,q.t);
    }
    if(t-y>.001)f.face(u,v,y,t,.009,col);
  }
}
function surround({box},{l,r,b,t},color){
  box(l-.115,l,b-.06,t,0,.074,color);
  box(r,r+.115,b-.06,t,0,.074,color);
  box(l-.166,r+.166,t,t+.137,0,.126,color);
  box(l-.18,r+.18,b-.135,b,.016,.148,color);
}

export function renderCentreFace58(b,i,builder,base,dem){
  const key=b.i+'_'+i,plan=plans[key];
  if(!plan || b.h!==edges[key][0] || !b.p?.[i] || (b.f?.[i]&1) || b.c!=='commercial' ||
     b.square || b.squareRoof || b.zbgis || b.west || b.airborneRoof ||
     ![...b.p[i],...b.p[(i+1)%b.p.length]].every((x,k)=>x===edges[key][k+1]))return false;
  const f=localFacade47(b,i,builder,base),{box,face,L}=f;
  const bays=plan[2].map(([l,r,y,t,n=1,rail,cover])=>({
    l,r,b:y??(dem.surfaceAt(...f.at((l+r)/2,0))-base-.04),t,n,rail,cover,entry:y==null,
  }));
  if(bays.some(q=>!Number.isFinite(q.b)||q.b<=-3||q.t<=q.b+.31))return false;
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,L,base,-3,b.h,bays,rgb(plan[0]));
  for(const q of bays){
    const whiteEntry=(b.i===2572 || b.i===2576) && q.entry && !q.cover;
    // On the hotel the first upper reveal is about twice as deep
    // as the other two in both registered passes.
    const inset=key==='2385_2'&&q.b>4 ? (q.l<4 ? .42 : q.l<9 ? .22 : .19) : undefined;
    recess(f,q,whiteEntry?pale:plan[1],inset);
  }
  const plinth=(t,c)=>band(f,bays,0,L,-2,t,rgb(c));
  switch(b.i){
    case 4731:
      plinth(1.13,'785e51');
      for(const y of [4.08,4.76,5.25,9.45])box(0,L,y,y+.123,-.01,.148,pale);
      if(i===21){
        for(const q of bays.slice(0,6)){
          surround(f,q,rgb('c8c3bc'));
          for(let j=1;j<6;j++){
            const u=q.l+(q.r-q.l)*j/6;
            face(u-.012,u+.012,q.b,q.t,-.037,steel);
          }
          face(q.l,q.r,2.24,2.27,-.036,steel);
        }
        for(const u of [9.18,10.48]){
          for(let j=0;j<7;j++)box(u+.159*j,u+.159*j+.064,.11,1.56,-.15,-.125,brown);
          box(u,u+1.068,1.67,1.76,-.15,-.11,brown);
        }
        box(8.91,11.88,3.69,3.89,-.01,.11,pale);
      }
      break;
    case 2385:
      plinth(.88,'c39f86');
      hotel59Sign(builder,([u,h,d])=>f.p(u,h,d),f.n,5.39,4.79);
      for(const q of bays.slice(0,3))surround(f,q,pale);
      box(3.21,6.42,3.6,3.69,-.02,1.37,steel);
      for(const u of [3.53,6.02]){
        box(u-.04,u+.04,3.07,3.61,.01,.09,steel);
        for(let j=0;j<9;j++)box(u-.032,u+.032,3.11+j*.055,3.18+j*.055,.08+j*.108,.195+j*.108,steel);
      }
      break;
    case 5071:
      plinth(1.08,'7f7974');
      box(0,L,7.63,7.8,0,.11,brown);
      break;
    case 2198:
      box(0,L,3.84,5.2,-.01,.094,rgb('afb2b0'));
      box(.16,2.63,7.11,8.7,0,.038,rgb('d59d65'));
      for(const u of [.128,1.394,2.668])box(u-.039,u+.039,5.22,10.47,-.02,.087,steel);
      box(.18,2.86,3.72,3.83,-.01,.184,steel);
      break;
    case 2561:
      plinth(1.78,'746863');
      box(0,L,7.13,7.28,-.01,.142,rgb('b9aca1'));
      break;
    case 2569:
      plinth(.57,'89746b');
      if(i===2){
        for(let j=0;j<18;j++)box(.53+j*.14,.56+j*.14,.18,2.31,-.15,-.125,brown);
        box(3.07,3.24,-1,5.53,-.01,.086,terra);
        box(.23,3.34,5.32,5.47,-.01,.113,terra);
      }
      break;
    case 2572:
    case 2576:
      plinth(1.04,'9c8981');
      box(0,L,5.74,5.89,-.01,.124,rgb('dcb59b'));
      for(const q of bays.filter(q=>q.entry&&!q.cover)){
        box(q.l-.18,q.r+.18,2.65,2.98,0,.07,pale);
        face(q.l-.13,q.r+.13,2.7,2.93,.074,rgb('5e7691'));
        face(q.l+.06,q.r-.06,q.b+.18,q.b+.78,-.125,pale);
      }
      break;
    case 2146:
      plinth(1.18,'998879');
      for(const q of bays)surround(f,q,rgb('c8b3a5'));
      break;
    case 4914:
      plinth(.87,'987662');
      if(i===0)for(let k=0;k<10;k++)box(.31+1.12*k,.41+1.12*k,4.74,5.06,0,.33,brown);
      break;
    case 4927:
      plinth(.99,'ab9890');
      box(0,L,5.13,5.25,0,.178,pale);
      for(const q of bays)if(!q.entry&&!q.cover&&q.l>.19&&L-q.r>.19)surround(f,q,pale);
      break;
    case 4846:
      plinth(.43,'c7b5aa');
      if(i===8)box(0,L,4.25,4.37,0,.089,pale);
      else{
        box(.46,1.76,2.47,2.58,-.01,.52,steel);
        face(.62,1.61,.11,1.07,-.13,wood);
      }
      break;
    case 3131:
      plinth(i===2?.22:-.23,'96867e');
      if(i===2){
        box(3.13,6.17,4.87,5.8,0,.15,steel);
        box(0,L,6.43,6.56,-.01,.11,pale);
      }else{
        box(0,L,5.83,6.04,-.01,.17,pale);
        if(i===4){
          for(let j=0;j<4;j++){
            const q=bays[j];
            surround(f,q,pale);
            if(j!==1)box(q.l-.14,q.r+.14,3.79,4.33,0,.077,rgb('d08a1f'));
          }
          box(0,L,4.51,4.64,-.01,.15,brown);
        }else for(const u of [3.39,6.44])face(u,u+.58,1.14,1.29,.02,steel);
      }
      break;
    case 5560:
      plinth(.48,'887067');
      box(0,L,4.15,4.29,-.01,.084,steel);
      if(i===0)box(1.47,L,2.11,2.2,-.01,.65,steel);
      if(i===6)box(2.61,6.29,2.39,2.53,-.01,1.01,steel);
      break;
    case 4710:
      band(f,bays,0,L,-2,5.06,rgb('f6df97'));
      for(const q of bays)surround(f,q,pale);
      box(0,L,12.11,12.32,0,.182,rgb('d6ae77'));
      break;
    case 2807:
      if(i===13){
        plinth(1.12,'bf9984');
        surround(f,bays[0],pale);
      }
      break;
    case 3669:
      if(i===3)box(0,L,2.37,2.57,-.01,1.19,brown);
      else{
        band(f,bays,i===1?6.22:2.83,L,.49,b.h,rgb('9ea8b0'));
        plinth(.49,'786a61');
      }
      break;
    case 4844:
      for(const q of bays){
        if(q.t<2){
          for(let j=1;j<5;j++){
            const u=q.l+(q.r-q.l)*j/5;
            face(u-.012,u+.012,q.b,q.t,-.049,steel);
          }
        }else box(q.l-.13,q.r+.13,q.b-.129,q.b-.059,0,.159,rgb('bfa780'));
      }
      break;
    case 2435:
      plinth(1.16,'ba7e5c');
      surround(f,bays[0],pale);
      for(const u of [.16,L-.26])box(u,u+.11,1.19,5.34,-.01,.088,pale);
      box(0,L,5.26,5.46,0,.152,pale);
      break;
    case 4664:{
      plinth(1.26,'ac9391');
      const trim=rgb('c5a79b');
      for(const q of bays)if(!q.cover)surround(f,q,trim);
      if(i===0)surround(f,{l:19.8,r:20.92,b:2.12,t:4.27},trim);
      else for(const u of [5.06,11.56])for(let j=0;j<14;j++)box(u-.21,u+.21,1.27+.36*j,1.6+.36*j,0,.093,trim);
      break;
    }
  }
  return true;
}

import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';
import {drawSection} from './industrialRoofs.js';

// Sections on the short axis. Ridge heights at 3839, 4188 and 5149
// retain the existing BU constraint. The end-wall returns distinguish
// their shallow, steep and low-pitch gables from generic hips/mansards.
// On 3852 both adjoining walls terminate at 11.52 in the scan, with
// the apron near +1.00. The parapet behind the red infills is level.
const sections={
  3839:[4,135.125,6.11,6.74,6.14,'roofFlatWhite'],
  3852:[4,0,10.10,10.52,null,'roofBitumen'],
  4188:[6,38.39,4.32,7.37,6.03,'roofSlate'],
  5148:[6,48.013,3.35,4.17,4.16,'roofFlatWhite'],
  5149:[4,0,9.43,9.87,9.07,'roofFlatWhite']
};

export function prepareWorkshop53(models){
  for(const b of models){
    const s=sections[b.i];
    if(!s||b.p.length!==s[0]||b.c!==(b.i===5148?'commercial':'industrial')||b.ho?.length)continue;
    const [,,h,top,,r]=s;
    Object.assign(b,{h,r,rf:{m:'flat'},surveyRidge:top,rise:+(top-h).toFixed(2),
      estimate:{source:'scan',h},calibrated:false,workshop53:true});
  }
}

export function renderWorkshopRoof53(b,builder,yTop,key,rgb){
  if(!b.workshop53)return false;
  const [,angle,h,top,mid]=sections[b.i];
  if(!mid)return false; // normal flat cap
  const [x,z]=b.p[1],[a,c]=b.p[2];
  const direction=b.i===5149?Math.atan2(a-x,z-c)*180/Math.PI:angle;
  return drawSection(b,builder,yTop,key,rgb,{angle:direction,points:[[0,h],[mid,top],[100,h]]});
}

const tint=h=>new Color('#'+h).toArray();
const grey=tint('6c7175'),metal=tint('41494e'),chalk=tint('ebeae3');
const row=(x,step,n)=>Array.from({length:n},(_,i)=>x+step*i);
const light=(l,r,b,t,cols=1,transom)=>({l,r,b,t,cols,transom});
const gate=(l,r,t,color,split=false)=>({l,r,t,color,split});
const run=(xs,w,b,t,n=1,m)=>xs.map(u=>light(u-w/2,u+w/2,b,t,n,m));
const redBays=[1.81,4.81,7.79,13.89,16.9,19.86,22.84,25.85];
const doors=['8597b0','9faac0','afb4c2','515967','8f9db6','897372','333648','7997bf','93b1cc','44537b',
  '233a75','5d7caa','be6c36','1b469c','4a77a3','373847','313b52','5e789d','436575','5b6d92'];

// Local u from p[i], vertical positions above the street datum. The
// coloured SRF1 strips supply the apertures, independently for each
// wall. The photo frames 937_3 and 4890_8/10 also show where to leave
// solid masonry. Gate leaves, glazing bead depth and colours are estimates.
const faces={
  '937_2':['c7c7c4',...[ [2.67,3.25],[4.02,4.64],[5.28,5.87] ].flatMap(([s,t])=>
    [light(1.95,4.87,s,t,4),light(5.58,6.98,s,t,2)])],
  '937_3':['dbd9d5'],
  '937_4':['d6d3ce',gate(.22,2.52,3.08,'966345',true),light(.24,2.51,3.26,3.83,2),
    light(2.89,5.36,3.26,3.83,2),gate(5.96,8.78,3.81,'4f6268')],
  '937_6':['bfd155',...row(1.12,3,7).map(u=>gate(u-1.04,u+1.04,2.77,'464647'))],
  '1971_0':['bcbfc3',...run(row(2.45,2.60,5),1.90,3.14,3.96,2)],
  '1971_1':['bcbfc3',...run(row(2.30,2.90,6),2.15,3.14,3.96,2)],
  '1971_2':['bcbfc3'],
  '1971_3':['bcbfc3',...run([2.85,5.55],1.85,3.14,3.96,2)],
  '1971_4':['bcbfc3',...run([4.47,6.97,11.94,14.48],.97,3.54,4.04,2),gate(8.13,9.33,3.48,'aaa9a1')],
  '1971_5':['bcbfc3',...run(row(6.43,2.82,8),2.17,3.14,3.96,2)],
  '3051_15':['d2d3d4',light(27.1,28.37,1.21,2.77),gate(29.33,31.12,2.94,'a7abae',true),
    gate(36.57,37.88,2.8,'858b8e')],
  '3238_0':['c3c0b9',light(.65,3.57,3.94,5.34,3),light(4.44,5.72,3.94,5.34),
    light(6.89,8.22,3.94,5.34),light(8.99,11.88,3.94,5.34,3),
    light(.73,3.57,1.21,2.31,3),light(6.94,8.22,1.21,2.31),light(8.99,11.88,1.21,2.31,3)],
  '3835_3':['bec6cc',...run([9.16,15.17,21.13,27.14,33.15],5.02,2.54,5.63,4,4.89)],
  '3839_2':['c0b3a5'],
  '3839_3':['bbc3cc',light(1.48,2.72,2.27,2.94),light(8.47,10.3,2.19,3.14,2),
    light(21.72,23.28,1.66,2.99,2),light(28.83,30.77,2.16,3.26,2)],
  '3852_1':['e8e2d7',...[[.80,2.68],[4.25,5.99],[7.58,9.33]].flatMap(([s,t])=>
    run(redBays,2.39,s,t,2))],
  '3852_2':['ebe5da',...[[.85,2.65],[4.21,5.96],[7.56,9.35]].map(([s,t])=>
    light(6.26,7.91,s,t))],
  '3866_1':['bebfbe',light(.14,7.66,2.31,3.83,6),gate(9.96,13.72,3.71,'777e82'),
    gate(14.21,17.74,3.7,'656b6d')],
  '3866_7':['bcbdbc',light(.13,7.03,.96,3.31,4,2.56)],
  '3866_8':['c0c2c3',light(.52,5.9,.98,3.28,4,2.55),light(6.76,11.93,.98,3.28,4,2.55)],
  '4078_2':['b3aba1',...[[2.45,3.25],[4.96,5.74],[7.56,8.38]].flatMap(([s,t])=>
    run([3.02,4.17,5.16],.74,s,t))],
  '4094_0':['d0d0ce',gate(3.65,6.77,2.86,'619ed2',true)],
  '4094_3':['b5b4b1',...run([2.5,8.24,14.4,20.33,26.5,32.42,38.39,44.31,50.43,56.39,62.26,68.51],
    4.84,6.85,8.31,6),light(12.32,16.58,2.61,3.81,5),gate(18.47,21.24,4.36,'747881'),
    gate(24.07,25.48,2.99,'414b4a'),gate(39.35,40.82,2.99,'444b4c'),
    gate(42.89,46.21,3.44,'68737c'),light(48.1,52.47,2.73,4.32,5),
    gate(54.94,58.03,4.11,'4c545b'),light(60.41,64.63,2.73,4.32,5),gate(66.71,70.15,4.34,'73777b')],
  '4096_4':['9fb392',gate(5.89,9.91,3.36,'aeb5bf'),gate(11.25,14.11,2.12,'aeb5bf')],
  '4096_6':['a2b996',gate(2.42,5.1,1.76,'676e71')],
  '4096_8':['c5d2a4',gate(2.1,4.06,2.64,'d7d4ca')],
  '4096_9':['b7cba0',light(.7,5.02,4.49,6.28,4),light(6.55,11.08,4.49,6.28,4),
    light(13.71,17.12,4.49,6.28,3),light(18.5,23.09,4.49,6.28,4)],
  '4115_2':['d0ccca'],
  '4115_3':['d6d3cd',light(4.44,5.61,1.23,1.96,2),light(6.31,6.87,1.23,1.96),
    light(7.43,8.02,1.23,1.96),light(8.76,9.94,1.23,1.96,2),gate(10.49,13.7,3.03,'be4345',true)],
  '4188_0':['7193b5'],
  '4188_3':['b8b1a7',...doors.map((color,i)=>gate(.21+i*4,3.65+i*4,2.34,color,true))],
  '4890_7':['bcbac0',light(.16,6.42,2.49,4.45,5,3.14),light(7.43,12.37,2.49,4.45,4,3.14),
    light(13.45,14.61,2.53,3.65),light(15.27,16.33,2.53,3.65)],
  '4890_8':['bbb8bb',...run([1.13,2.14,3.16],.55,2.19,3.53),light(3.8,5.1,2.1,3.52,2)],
  '4890_10':['bbb8bb'],
  '4890_12':['bbb8bb',light(.89,2.01,2.15,3.38)],
  '4890_19':['d4cacc',...run([1.13,2.34,3.19,4.13,5.12],.46,2.39,3.66)],
  '5148_1':['b5b2af',light(6.51,6.83,.98,1.53)],
  '5148_5':['aaa9a9',light(1.05,2.19,2.18,2.55,2)],
  // 5149: use the local +0.84 m correction to the raw vertical strip.
  // Never apply it to the city, DEM or other scan runs.
  '5149_1':['e6e0d4',light(49.16,79.48,6.06,7.13,22)],
  '5149_2':['e6e0d4',gate(6.53,11.8,5.25,'a4afc0')]
};

function details(key,f,h){
  const red=tint('cb5149'),blue=tint('506a93'),L=f.L;
  if(key==='937_3'){
    const joint=tint('b3b0ac');
    for(const y of [1.71,4.48])f.face(0,L,y,y+.034,.009,joint);
    for(const u of [5.91,11.73])f.face(u,u+.028,-.2,h,.013,joint);
  }
  if(key==='3051_15')f.box(28.83,34.81,4.01,4.39,-.025,1.68,grey);
  if(key==='3852_1'){
    for(const x of redBays)for(const [s,t] of [[.06,.79],[2.69,4.24],[6,7.57],[9.34,9.79]])
      f.face(x-1.19,x+1.19,s,t,.012,red);
    f.face(9.87,11.83,1.28,9.56,.013,tint('87807b'));
    for(const u of row(10.04,.26,7))f.box(u,u+.056,1.28,9.56,.014,.078,grey);
  }
  if(key==='3852_2')for(const [l,r] of [[.87,5.85],[8.29,12.76]])
    f.face(l,r,.49,9.39,.012,red);
  if(key==='3866_7'||key==='3866_8'){
    f.face(0,L,-.4,.94,.009,blue);
    f.face(0,L,4.56,h-.21,.009,blue);
  }
  if(key==='4094_3'){
    const lime=tint('a9b866');
    for(const [l,r] of [[22.67,26.06],[39.14,42.66]])f.face(l,r,3.01,6.81,.008,lime);
    for(const [l,r] of [[22.67,24.06],[40.83,42.66]])f.face(l,r,.12,3.01,.008,lime);
    f.box(1.14,10.46,4.89,5.18,-.03,1.74,grey);
  }
  if(key==='4096_4'){
    for(const [l,r,t] of [[5.89,9.91,3.36],[11.25,14.11,2.12]]){
      f.box(l-.18,r+.17,t+.03,t+.19,-.01,.13,grey);
      for(const u of [l-.09,r+.09])f.box(u-.08,u+.08,-.54,t+.03,-.01,.13,grey);
    }
  }
  if(key==='4115_2'){
    for(const [l,r] of [[4.39,6.19],[10.28,12.05],[13.62,14.82],[17.22,18.3],[19.69,20.72],[23.11,24.09]])
      f.face(l,r,.09,4.12,.009,red);
  }
  if(key==='4115_2'||key==='4115_3')f.box(0,L,4.12,4.53,-.01,.07,red);
  if(key==='4188_3')f.box(0,L,3.63,3.82,-.02,.08,grey);
  if(key==='4890_8'){
    f.box(3.96,5.14,1.57,2.03,-.02,.29,grey);
    f.face(4,5.1,1.6,2,.3,chalk);
    for(const u of row(4.09,.098,7))f.face(u,u+.035,1.64,1.96,.307,grey);
  }
  if(key==='5149_2')f.face(0,L,5.29,5.54,.013,metal);
}

export function renderWorkshop53(b,i,builder,base,dem){
  if((b.c!=='industrial'&&b.c!=='commercial')||(b.f?.[i]&1))return false;
  const key=b.i+'_'+i,plan=faces[key];
  if(!plan)return false;
  const f=localFacade47(b,i,builder,base),{x,z,a,c,n,L}=f;
  const cells=plan.slice(1).map(s=>({...s,b:s.b??dem.surfaceAt(...f.at((s.l+s.r)/2,0))-base-.04}));
  if(cells.some(s=>s.t>=b.h||s.r>=L||s.t<=s.b))return false;
  perforatedWall(builder,[x,z],[a,c],n,L,base,-3,b.h,cells,tint(plan[0]));
  for(const {l,r,b:s,t,color,split,cols,transom} of cells){
    const d=-.16;
    f.side(l,s,t,d,0,1,grey);f.side(r,s,t,d,0,-1,grey);
    f.slab(l,r,s,d,0,[0,1,0],grey);f.slab(l,r,t,d,0,[0,-1,0],grey);
    if(color){
      f.face(l,r,s,t,d,tint(color));
      if(split){
        const m=(l+r)/2;
        f.face(m-.021,m+.021,s,t,d+.015,metal);
        f.box(m+.054,m+.214,s+.96,s+1.02,d+.017,d+.087,grey);
      }else if(r-l>1.8){
        const steps=Math.round((t-s)/.42);
        for(let j=1;j<steps;j++){
          const v=s+j*(t-s)/steps;
          f.face(l,r,v,v+.025,d+.012,metal);
        }
      }
    }else{
      f.face(l,r,s,t,d,chalk);
      for(let j=0;j<cols;j++){
        const a=l+(r-l)*j/cols,c=l+(r-l)*(j+1)/cols;
        f.face(a+.037,c-.037,s+.07,t-.07,d+.012,undefined,'winGlassModern');
      }
      if(transom)f.box(l,r,transom-.035,transom+.035,d+.014,d+.062,chalk);
    }
  }
  details(key,f,b.h);
  return true;
}

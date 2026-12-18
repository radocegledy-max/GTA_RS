import {CanvasTexture,Color,MeshStandardMaterial,SRGBColorSpace} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Súpisné číslo 1851. Pass 24 contains *two* traversals of this facade.
// Project along edge 1 and isolate the two strips V=21.3..22.0 and
// 22.24..22.85 measured from the opposite plan extreme. Their local
// ground to parapet pairs are 3.84..9.48 and 2.40..8.04 m respectively.
// The upper windows, canopy, red band and paired doors line up after
// translation. Use the original BU corners for the short entrance return.
const ring=[[-132.4,444.3],[-144.4,461.8],[-125.5,474.9],[-126.1,475.8],[-122.6,478.2],[-122,477.3],
  [-121.6,477.6],[-119,474],[-119.5,473.6],[-110.1,460],[-126.1,448.9],[-125.3,447.7],[-132.2,443],[-132.9,444]];
export function coopPlan65(b){
  return b.i===2352&&b.c==='commercial'&&!b.west&&!b.square&&!b.zbgis&&!b.airborneRoof&&
    b.rf?.m==='flat'&&!b.ho?.length&&b.p?.length===ring.length&&
    ring.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z&&!(b.f?.[i]&1));
}
const color=s=>new Color('#'+s).toArray();
const ivory=color('dbd9d5'),red=color('bb2b39'),silver=color('bbbfc2'),grey=color('8c8f93');
const dark=color('3b3e45'),white=color('edebe7'),glass='winGlassModern';
const badge='rsCoopSign65';
function lettering(mats){
  if(!mats)return false;
  if(Object.hasOwn(mats,badge))return !!mats[badge]?.map;
  if(typeof document==='undefined')return false;
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=132;
  const g=canvas.getContext?.('2d');
  if(!g)return false;
  g.fillStyle='#be2736';g.fillRect(0,0,1024,132);
  g.fillStyle='#faf9f5';g.fillRect(0,0,203,132);
  g.textAlign='center';g.textBaseline='middle';
  g.font='900 83px Arial, sans-serif';g.fillStyle='#be2736';g.fillText('COOP',101,48,178);
  g.font='bold 34px Arial, sans-serif';g.fillText('JEDNOTA',101,103,158);
  g.font='bold 85px Arial, sans-serif';g.fillStyle='#faf9f5';g.fillText('SUPERMARKET',616,70,756);
  const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;
  mats[badge]=new MeshStandardMaterial({map,roughness:.6});
  return true;
}
const windows=[
  [1.73,3.98],[5.50,6.83],[7.83,9.21],[10.04,11.44],[12.27,13.67],
  [14.52,15.92],[16.77,18.17],[19.02,20.42],[21.29,22.69]
];
function opening(f,{l,r,b,t},door){
  const d=door?-.45:-.19;
  f.side(l,b,t,d,0,1,grey);f.side(r,b,t,d,0,-1,grey);
  f.slab(l,r,t,d,0,[0,-1,0],grey);f.slab(l,r,b,d,0,[0,1,0],silver);
  f.face(l,r,b,t,d,door?dark:white);
  const middle=(l+r)/2;
  for(const [x,y] of [[l+.06,middle-.031],[middle+.031,r-.06]]){
    f.face(x,y,b+.07,t-.07,d+.012,undefined,glass);
    if(door){
      f.face(x,y,.94,1,d+.025,silver);
      f.face(x,y,2.1,2.16,d+.025,silver);
    }
  }
  if(!door)f.box(l-.03,r+.03,b-.035,b,d,.066,silver);
}
export function renderCoop65(b,i,builder,base,dem,mats){
  if(!coopPlan65(b)||b.h!==5.22||!ring[i])return false;
  const f=localFacade47(b,i,builder,base),{face,box,L}=f;
  const cells=[];
  if(i===1){
    for(const [l,r] of windows)cells.push({l,r,b:2.77,t:3.54});
  }else if(i===3){
    for(const [l,r] of [[.16,1.58],[2.57,4.05]]){
      const bottom=dem.surfaceAt(...f.at((l+r)*.5,0))-base-.04;
      cells.push({l,r,b:bottom,t:2.7});
    }
  }
  perforatedWall(builder,[f.x,f.z],[f.a,f.c],f.n,L,base,-3,b.h,cells,ivory);
  for(const s of cells)opening(f,s,i===3);
  // Keep the ribbon continuous round the two side walls but never mask
  // a clerestory with a red overlay. Leave the door thresholds clear.
  let start=0;
  for(const {l,r} of cells){
    if(l>start)face(start,l,-1.55,.61,.012,grey);
    if(i===1){
      face(l,r,-1.55,.61,.012,grey);
      face(start,l,2.77,3.54,.014,red);
    }
    start=r;
  }
  if(start<L)face(start,L,-1.55,.61,.012,grey);
  if(i!==3)face(start,L,2.77,3.54,.014,red);
  box(0,L,3.54,3.61,-.015,.094,grey);
  if(i===1){
    // U=6.7..23.2 in the lower pass, relative to the corner at 1.92.
    // The soffit projects about 1.4 m beyond the shop wall.
    box(4.8,21.28,3.55,3.72,.094,1.39,silver);
    face(4.8,21.28,3.55,3.66,1.407,dark);
  }else if(i===3){
    // Keep the name above the actual doors. No green location plaque on
    // the perpendicular wall, where only the red strip was measured.
    box(-1.41,L+.21,3.69,5.1,-1.09,.03,ivory);
    box(-1.4,L+.2,4,4.8,.03,.164,red);
    if(lettering(mats))face(-1.39,L+.19,4.01,4.79,.179,undefined,badge);
  }
  return true;
}

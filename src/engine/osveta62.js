import {CanvasTexture,Color,MeshStandardMaterial,SRGBColorSpace} from 'three';
import {localFacade47} from './retail47.js';
import {historicElevation} from './historicFronts.js';
import {buildElevation} from './squareMasonry.js';
import {renderPublicFace51} from './publicFaces51.js';

// Jesenského 340/5. SRF1, U from p[11], V into the footprint.
// The auditorium eave is at 8.08, its ridge near V=4.55 at 11.84.
// The cross range at U=27.1 rises to 13.2, with a much narrower high
// return over U=27.7, V=4.4. Keep that peak separate from the roof tiles.
// Reference eave and maximum in the building register stay unchanged.
export const osvetaProfile62={
  floor:7.74,
  wallLevels:[9.27,9.27,7.74,7.74,7.74,7.74,7.74,7.74,7.74,7.74,7.74,8.08],
  wings:[
    [[0,.826,8.08],[0,-.77,15.34],[-6,0,6*22.4+7.74]],
    [[.794,0,13.2-.794*27.1],[-.815,0,13.2+.815*27.1],[0,.493,11.44],[0,-.68,22.34]],
    [[0,0,14.49],[17,0,14.49-17*27.48],[-17,0,14.49+17*27.94],
      [0,17,14.49-17*4.15],[0,-17,14.49+17*4.73]]
  ]
};
const paint=s=>new Color('#'+s).toArray();
const pale=paint('eadbb9'),cream=paint('f9efd6'),sage=paint('87a494'),timber=paint('6a3e32');
const stone=paint('908985'),rust=paint('a74029'),grey=paint('6f6b6a'),dark=paint('493533');
const key='osvetaLetters62';

function lettering(mats){
  if(!mats||typeof document==='undefined')return false;
  if(Object.hasOwn(mats,key))return !!mats[key]?.map;
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=64;
  const ctx=canvas.getContext?.('2d');
  if(!ctx)return false;
  ctx.fillStyle='#779383';ctx.fillRect(0,0,1024,64);
  ctx.fillStyle='#f8efd9';ctx.font='bold 54px Georgia, serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  Array.from('DOM OSVETY').forEach((ch,j)=>ctx.fillText(ch,60+j*100.5,35));
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  mats[key]=new MeshStandardMaterial({map,roughness:.72});
  return true;
}

export function renderOsvetaWall62(b,i,builder,base,dem,mats){
  const r=b.publicRoof51;
  if(b.i!==4733||b.p.length!==12||b.zbgis||!r?.wallLevels)return false;
  const {L,a,c,x,z,n,at,box,face}=localFacade47(b,i,builder,base);
  const height=r.wallLevels[i],h=b.h+(height-r.eave)*Math.min(1,Math.max(0,b.h-1)/(r.eave-r.floor));
  if(i===1)return renderPublicFace51({...b,h},i,builder,base,dem);
  const y=v=>v*h/height;
  const block=(l,t,s,u,d,col,back=-.012)=>box(l,t,y(s),y(u),back,d,col);
  const strip=(l,t,s,u,d,col)=>face(l,t,y(s),y(u),d,col);
  const draw=(plan,l=0,t=L)=>{
    const ground=v=>dem.surfaceAt(x+(v+l)*a,z+(v+l)*c)-base;
    buildElevation(builder,plan,b.i,at(l,0),[a,c],n,t-l,base,h,ground);
  };
  if(i!==0&&i!==11){
    // Lower yard range. Paired bands of recesses on returns 5, 7 and 9.
    // Unobserved sections of the two outer rows use the adjoining pitch.
    const axes={5:[.65,2.83,5.13],7:[.65,3.13],9:[.65,3.09,5.6]}[i]??[];
    draw({style:'house',eave:height,color:'#acb5a4',trim:'#ded5bf',casement:'#6c5043',
      floors:axes.length?[[2.6,4.05],[5.41,6.97]].map(([bottom,top])=>({bottom,top,
        openings:axes.map(x=>({x,w:1.04,type:'window'}))})):[]});
    return true;
  }
  const plan=historicElevation(b,i);
  if(!plan)return false;
  const lower=plan.floors[0].openings;
  const panel=(mid,w,s,u)=>{
    block(mid-w/2,mid+w/2,s,u,.047,pale);
    strip(mid-w/2+.088,mid+w/2-.088,s+.069,u-.069,.053,sage);
    for(const z of [s+.066,u-.127])strip(mid-.17,mid+.17,z,z+.064,.066,pale);
  };
  if(i===0){
    draw(plan);
    block(.01,L-.01,.01,1.31,.069,stone);
    for(const top of [2.171,4.381,5.933,8.01])block(.01,L-.01,top-.037,top+.018,.084,pale);
    for(const {x} of lower){
      for(const u of [x-.938,x+.783])block(u,u+.155,1.32,9.01,.058,pale);
      panel(x,1.53,4.53,5.77);
    }
    for(const x of [8.44,11.68,14.3]){
      block(x-.31,x+.31,.56,.873,.094,dark);
      for(let j=-2;j<=2;j++)strip(x+j*.11-.013,x+j*.11+.013,.57,.862,.109,grey);
    }
    return true;
  }

  // Split the 31.9 m mapped edge into a sage hall and yellow vestibule.
  // Both share the same collision polygon. The entrance threshold follows
  // its absolute distance along the original surveyed wall.
  const cut=22.26;
  for(const right of [false,true]){
    const offset=right?cut:0;
    const floors=plan.floors.map(row=>({...row,openings:row.openings
      .filter(o=>(o.x>=cut)===right).map(o=>({...o,x:o.x-offset}))})).filter(row=>row.openings.length);
    draw({...plan,floors,color:right?'#efdeb7':plan.color,divisions:right?2:3},offset,right?L:cut);
  }
  block(.01,cut,.01,.597,.069,stone);
  for(const {x,w} of lower.slice(0,6)){
    for(const u of [x-w/2-.243,x+w/2])block(u,u+.243,.594,6.66,.08,pale);
    block(x-1.11,x+1.11,1.433,1.508,.183,timber);
    panel(x,2.043,5.18,6.34);
    for(let j=-3;j<=3;j++){
      const u=x+j*.22;
      block(u-.045,u+.045,5.051,5.14,.11,cream);
    }
    for(const u of [x-w/6,x+w/6])block(u-.03,u+.03,4.06,4.957,-.085,timber,-.136);
  }
  block(.006,cut,6.48,6.615,.127,pale);
  block(.006,cut,6.693,6.803,.227,timber);
  block(.006,cut,7.36,7.47,.229,pale);
  if(lettering(mats))face(6.77,15.64,y(6.807),y(7.352),.086,undefined,key);
  const door=lower[6],mid=door.x,left=mid-door.w/2,right=mid+door.w/2;
  for(const [a,c] of [[cut,left],[right,L]])block(a,c,.021,.627,.073,stone);
  for(const u of [left-.224,right])block(u,u+.224,.062,4.52,.146,cream);
  block(left-.389,right+.389,4.463,4.628,.276,stone);
  block(left-.065,right+.065,4.641,5.063,.092,pale);
  for(const u of [left+.058,mid,right-.058])block(u-.052,u+.052,.042,3.259,-.122,rust,-.19);
  block(left,right,.034,.907,-.134,rust,-.196);
  block(left,right,3.055,3.237,-.134,rust,-.196);
  block(right+.326,right+.887,2.51,3.032,.121,timber);
  block(right+.354,right+.855,2.029,2.455,.1,stone);
  return true;
}

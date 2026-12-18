import {CanvasTexture,Color,MeshStandardMaterial,SRGBColorSpace} from 'three';
import {localFacade47} from './retail47.js';

// Coordinates run from p[edge] to p[edge+1]. The rectified image establishes
// the form and lettering. SRF1 returns give the depth and the heights above
// yg + .14. Scale the Y coordinates with the same eave as the cut openings.
const paint=s=>new Color('#'+s).toArray();
const stone=paint('ede3d2'),shadow=paint('ab9485'),cream=paint('f9edda');
const iron=paint('463c3b'),rust=paint('995746'),coral=paint('c67e63');

// The return in the yard has a continuous ground-floor wall, confirmed by
// the section under the sloping roof on 4559_4. The small patch at roof
// level is indistinct. Do not copy it down as two residential windows.
const yard={eave:4.09,style:'house',color:'#b8b4b1',trim:'#ddd6cb',floors:[]};
export function courtFacade59(b,i){
  return b.i===4559 && i===4 && b.p.length===5 && !(b.f[i]&1) &&
    Math.hypot(b.p[i][0]+403.4,b.p[i][1]+162.9)<.12 && !b.zbgis ? yard : null;
}

// Readable permanent signs only. One small atlas for the entire row, with
// plain type set from the letters in the scans, no imported street imagery.
const boards={
  '2190_0':[5.2,9.98,3.54,4.41,'64281f','f5cd73',['KNÍHKUPECTVO','KÖNYVESBOLT']],
  '2020_6':[1.26,9.56,4.04,4.98,'f5f2eb','212632',['KVETY   •   VIRÁG']],
  '2392_5':[3.82,6.12,3.28,3.86,'f4f3ec','343735',['Jedáleň']],
  '2167_8':[2.05,3.98,3.05,3.58,'135995','f4fbfc',['ČSOB']],
};
const boardList=Object.values(boards),key='squareLetters59';
function letters(mats){
  if(!mats||typeof document==='undefined')return false;
  if(Object.hasOwn(mats,key))return !!mats[key]?.map;
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const ctx=canvas.getContext?.('2d');
  if(!ctx)return false;
  ctx.textAlign='center';ctx.textBaseline='middle';
  boardList.forEach(([l,r,b,t,bg,ink,lines],index)=>{
    ctx.fillStyle='#'+bg;ctx.fillRect(0,index*128,1024,128);
    ctx.save();ctx.translate(512,index*128+66);ctx.scale(8*(t-b)/(r-l),1);
    ctx.fillStyle='#'+ink;
    ctx.font=lines.length===2?'bold 53px Georgia, serif':
      index===1?'italic bold 102px Georgia, serif':index===2?'italic bold 91px Arial, sans-serif':'bold 92px Arial, sans-serif';
    for(const [j,line] of lines.entries())ctx.fillText(line,0,(j-(lines.length-1)/2)*54,116*(r-l)/(t-b));
    ctx.restore();
  });
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  mats[key]=new MeshStandardMaterial({map,roughness:.65});
  return true;
}

const edges=new Set([
  '2020_6','2094_0','2167_1','2167_3','2167_4','2167_8','2167_12',
  '2188_7','2189_5','2190_0','2191_6','2392_5','2393_2','2393_6','3124_1',
]);
export function renderSquareDetails59(b,i,builder,base,plan,mats){
  const k=b.i+'_'+i;
  if(!edges.has(k))return;
  const f=localFacade47(b,i,builder,base),{L,p,n}=f;
  const scale=b.h/plan.eave,y=v=>v*scale;
  const box=(l,r,s,t,d,col,back=-.012)=>f.box(l,r,y(s),y(t),back,d,col);
  const strip=(l,r,s,t,d,col)=>f.face(l,r,y(s),y(t),d,col);
  const upper=plan.floors[1].openings;
  const board=boards[k];
  if(board){
    const [l,r,s,t,bg]=board;
    box(l,r,s,t,.207,paint(bg));
    if(letters(mats)){
      const v=1-boardList.indexOf(board)*.25;
      builder.addQuad(key,p(l,y(s),.215),p(r,y(s),.215),p(r,y(t),.215),p(l,y(t),.215),
        [.002,v-.246],[.998,v-.246],[.998,v-.004],[.002,v-.004],n);
    }
  }
  // Nos. 18 and 19 share an eave. The first has stone balusters at the
  // outside windows and a projecting centre balcony, the second has four
  // flat spandrel panels. Keep the end doors clear of the salmon base.
  if(k==='2189_5'||k==='2191_6'){
    const left=k==='2189_5',bottom=plan.floors[0];
    let start=.01;
    for(const o of bottom.openings.filter(o=>o.type==='door')){
      box(start,o.x-o.w/2-.055,.01,1.08,.097,coral);
      start=o.x+o.w/2+.055;
    }
    if(start<L-.02)box(start,L-.01,.01,1.08,.097,coral);
    for(const [j,o] of upper.entries()){
      if(left && (j===1||j===2))continue;
      const a=o.x-.72,c=o.x+.72;
      box(a,c,5.95,6.06,.201,rust);
      if(left){
        strip(a,c,5.31,5.95,.092,shadow);
        for(let v=a+.12;v<c-.06;v+=.237){
          box(v-.046,v+.046,5.32,5.95,.144,cream,.077);
          box(v-.078,v+.078,5.51,5.71,.172,cream,.099);
        }
      }else{
        box(a+.055,c-.055,5.38,5.82,.065,shadow);
        box(a+.103,c-.103,5.44,5.8,.084,stone);
        box(o.x-.106,o.x+.106,5.36,5.64,.12,cream);
      }
    }
    box(.01,L-.01,9.48,9.61,.146,stone);
    box(.01,L-.01,9.61,9.67,.192,shadow);
  }
  if(k==='2188_7'){
    // Unreadable centre plaque, with a square opening underneath.
    box(4.38,6.46,3.74,4.29,.19,iron);
    for(const [a,c] of [[.02,3.87],[6.99,L-.02]]){
      box(a,c,5.88,5.96,.183,shadow);
      box(a,c,5.96,6.08,.204,cream);
    }
  }
  if(k==='2190_0'){
    // Dark coping between the two storeys, recessed panels on both sides
    // of the shop entrance, and the wide opening's stone springers.
    box(.01,L-.01,4.61,4.69,.2,iron);
    for(const x of [.67,4.02])box(x-.18,x+.18,2.27,2.43,.17,stone);
    for(const [a,c] of [[4.46,6.87],[8.29,L-.02]])box(a,c,.03,.87,.084,shadow);
  }
  if(k==='2020_6'){
    box(2.93,7.88,3.81,3.94,.76,stone);
    box(2.88,7.93,3.94,4.01,.81,cream);
    for(const u of [3.42,7.37])box(u-.053,u+.053,3.58,3.81,.49,shadow);
    for(const u of [2.28,5.42,8.56])box(u-.89,u+.89,2.51,2.61,-.064,paint('7c2927'),-.17);
  }
  if(k==='2094_0'||k==='2392_5'){
    const west=k==='2094_0',head=plan.floors[1].top;
    for(const o of upper){
      // The window caps step out over the lighter architraves.
      box(o.x-.79,o.x+.79,head+.21,head+.29,.158,shadow);
      box(o.x-.83,o.x+.83,head+.29,head+.41,.214,cream);
      if(west){
        for(const x of [o.x-.64,o.x+.64]){
          box(x-.104,x+.104,head+.4,head+.68,.136,stone);
          box(x-.071,x+.071,head+.46,head+.6,.181,cream);
        }
      }
    }
    if(west){
      box(.015,L-.015,4.52,4.64,.202,shadow);
      for(const x of [1.32,3.28,5.15,7.06,8.95]){
        box(x-.59,x+.59,4.82,5.46,.079,shadow);
        box(x-.52,x+.52,4.91,5.38,.093,stone);
      }
    }else{
      box(.01,L-.01,4.05,4.19,.202,shadow);
      box(.01,L-.01,4.19,4.31,.24,cream);
    }
  }
  if(k==='3124_1'){
    // Horizontal cornice above the wooden entrance, terracotta mouldings
    // under each set of four blind attic arches.
    for(const o of upper)box(o.x-.88,o.x+.88,9.64,9.79,.187,rust);
    box(.01,6.83,4.23,4.33,.131,stone);
  }
  if(k==='2393_2'||k==='2393_6'){
    const o=plan.floors[0].openings.find(q=>q.type==='shop');
    const l=o.x-o.w/2,r=o.x+o.w/2;
    box(l-.08,r+.08,.39,.62,.102,coral);
    box(l-.06,r+.06,3.18,4.16,.154,paint('eae8df'));
    box(l-.06,r+.06,4.16,4.22,.195,iron);
  }
  if(k==='2167_3'){
    for(const x of [1.02,19.41]){
      box(x-.073,x+.073,.01,7.07,.211,paint('767e7c'));
      for(const h of [.73,3.86,6.06])box(x-.1,x+.1,h,h+.044,.243,iron);
    }
  }
  if(k==='2167_1'){
    // Raised salmon bay in the courtyard. The scan has a dark central
    // field above the entrance. The two outer blinds stop on either side.
    const red=paint('c97663');
    for(const [a,c] of [[.03,4.16],[7.31,L-.03]]){
      box(a,c,2.85,3.04,.59,red);
      box(a,c,3.04,3.11,.61,rust);
    }
    for(const a of [4.1,6.92])box(a,a+.29,3.3,9.22,.376,red,-.27);
    box(4.1,7.21,8.39,9.42,.373,red,-1.23);
    box(4.04,7.27,9.42,9.64,.517,paint('9d2f29'),-1.27);
    box(4.39,6.92,3.63,8.39,.315,paint('605760'),-.32);
    for(const h of [3.62,4.56,7.88,8.28])box(4.39,6.92,h,h+.1,.351,iron,.29);
    for(const a of [5.17,6.07])box(a,a+.055,4.66,7.88,.342,iron,.29);
    box(4.1,7.21,3.29,3.63,.439,red);
  }
  if(k==='2167_4'||k==='2167_8'||k==='2167_12'){
    const l=k==='2167_4' ? .44 : .09;
    box(l,L-.03,2.92,3.04,.412,paint('9e5139'));
    box(l,L-.03,2.88,2.92,.441,iron);
    box(.01,L-.01,6.4,6.49,.199,paint('598374'));
  }
}

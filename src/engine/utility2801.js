import {Color} from 'three';
import {localFacade47} from './retail47.js';

const ring=[[106.4,425.4],[100.7,422.5],[98,427.3],[103.8,430.5]];
const same=b=>b?.i===2801&&!b.zbgis&&!b.ho?.length&&!b.airborneRoof&&
  b.p?.length===4&&ring.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z);

export function prepareUtility2801(models){
  const b=models.find(q=>q.i===2801);
  if(!same(b))return;
  if(!(b.c==='house'&&b.h===9.26&&b.rf?.m==='hip')&&!b.utility2801)return;
  // Two registered pavement levels, -3.44 and -2.32. The corresponding
  // wall tops are +0.72 and +1.84, not the top of the tree at the rear.
  b.utility2801=true;
  b.c='industrial';
  b.h=4.16;
  b.r='roofBitumen';
  b.rf={m:'flat'};
  b.calibrated=false;
  b.estimate={source:'scan',h:b.h};
}

const paint=hex=>new Color('#'+hex).toArray();
const plaster=paint('d4cbbd'),basecoat=paint('a6978f'),metal=paint('414142'),dark=paint('2b292a');
const blue=paint('7897a6'),teal=paint('557271'),red=paint('9a342c'),cream=paint('d1c9be');

// Mlynská, súp. č. 2425. XGRIDS 1778490768.885340 and 1778490765.787268
// show two different steel doors and the banner. 1776946934.203855 and
// 1778490787.973465 show the louvre, cabinet and cable on the other end.
// Only the visible route of the cable is represented. No guessed rear door.
export function renderUtility2801(b,builder,base,key,rgb,grid){
  if(!same(b)||!b.utility2801||b.c!=='industrial'||b.rf?.m!=='flat'||b.h!==4.16)return false;
  const f=i=>localFacade47(b,i,builder,base);
  for(let i=0;i<4;i++){
    const s=f(i),darkCap=i===0;
    s.face(0,s.L,-1.2,.09,0,dark);
    s.face(0,s.L,.09,.63,0,basecoat);
    s.face(0,s.L,.63,3.8,0,plaster);
    s.face(0,s.L,3.8,4.12,0,darkCap?paint('503639'):cream);
    s.box(-.034,s.L+.034,4.12,4.16,-.05,.034,metal);
  }
  const top=b.p.map(([x,z])=>[x,base+4.16,z]);
  builder.addQuad(key,...top,...b.p.map(([x,z])=>[x/3,z/3]),[0,1,0],rgb);

  const west=f(1);
  function entry(l,r,t,panes,col){
    west.box(l,r,-.12,t,.002,.023,metal);
    for(let i=0;i<panes;i++){
      const left=l+(r-l)*i/panes,right=left+(r-l)/panes;
      west.box(left+.03,right-.03,.042,t-.041,.022,.039,col);
      west.box(left+.02,right-.02,.904,.932,.038,.06,metal);
    }
    const latch=panes===2?(l+r)/2:r-.11;
    west.box(latch-.023,latch+.023,.79,1.08,.04,.102,dark);
    west.box(latch-.09,latch+.022,.98,1.01,.094,.129,dark);
    // Red safety plates. Lettering is below the available resolution.
    west.box(r-.314,r-.08,t-.39,t-.085,.038,.047,red);
  }
  entry(2.07,3.04,1.97,1,blue);
  entry(3.35,5.06,2.29,2,teal);
  const east=f(3);
  east.face(1.7,3.11,2.24,2.88,.006,dark);
  for(let i=0;i<6;i++)east.box(1.73,3.08,2.26+i*.102,2.296+i*.102,.004,.064,metal);
  east.box(.67,1.38,-.16,1.17,.003,.34,paint('928e88'));
  east.box(.64,1.41,1.17,1.21,.003,.37,metal);
  east.box(.926,.968,1.18,3.51,.01,.055,dark);
  east.box(.932,4.86,3.49,3.535,.01,.055,dark);
  east.box(4.82,4.86,3.50,4.14,.02,.067,dark);
  grid?.addPolygon?.([east.at(.66,0),east.at(.66,.36),east.at(1.39,.36),east.at(1.39,0)]);
  return true;
}

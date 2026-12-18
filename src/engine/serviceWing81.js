import {Color} from 'three';
import {schoolFace} from './schoolFronts.js';

// The 9 m extension and 2087 share an edge. On the street side, the
// four storeys and green fascia continue across it. In SRF1 the green
// band on the end wall occurs twice, 5 m apart vertically. The fourth
// register on the street and the lower parapet trace agree with 2087.
// Its deck is 15.18 m above a datum 0.28 m higher than ours. Preserve
// the independent cadastral IDs, outlines, original heights and BU use.
export function prepareServiceWing81(models){
  const b=models.find(q=>q.i===2015);
  if(!b||b.p?.length!==4||b.rf?.m!=='flat'||!(b.f?.[3]&1)||
    (b.c!=='cinziak'&&!b.serviceWing81))return;
  b.serviceWing81={end:'2015_1',street:'2015_2',inferred:[0]};
  b.c='modern_office';
  b.w='commercial';
  b.x='#e6e3da';
  b.h=15.46;
  b.estimate={source:'scan',h:b.h};
  b.calibrated=false;
}

const tint=hex=>new Color('#'+hex).toArray();
const pale=tint('e6e3da'),stone=tint('afa19c'),gray=tint('79797c'),green=tint('138b55');
const patch=(color,l,r,b,t)=>({color,l,r,b,t});
const lite=(x,w,b,t,depth)=>({x,w,b,t,depth});
const levels=[[2.80,4.39],[6.04,7.62],[9.30,10.90],[12.63,14.24]];
const axes=[1.34,3.49,5.63,7.69];
const offices=xs=>levels.flatMap(([b,t])=>xs.map(x=>lite(x,1.42,b,t,.25)));

// 2015_2 covers three main rows and six short basement lights. All
// sixteen main openings, including the row above the crop, have deep
// returns. The matching edge of 2087 has no continuation of the plinth.
const street={
  color:pale,
  cells:[...offices(axes),...[1.20,2.38,3.46,5.48,6.54,7.66].map(x=>lite(x,.88,.79,1.32,.32))],
  bands:[patch(stone,0,2.73,0,12.59),patch(gray,0,9,12.59,15.46),
    patch(green,2.73,9,10.94,12.59)]
};
// End projection 2015_1. The dark core is off centre. Four pairs of
// narrow recessed lights flank pale, flush panels. Below ca. 2.2 m the
// scan is occluded. No street-level door can be located on this end.
const end={
  color:pale,
  cells:levels.flatMap(([b,t])=>[3.79,7.53].map(x=>lite(x,1.16,b,t,.19))),
  bands:[patch(gray,0,12.5,12.59,15.46),patch(green,0,3.15,10.94,12.59),
    patch(green,8.17,12.5,10.94,12.59),patch(tint('424657'),3.15,8.17,2.23,14.58),
    ...[3.65,6.93,10.21,13.49].map(y=>patch(tint('d1d6dc'),4.47,6.82,y,y+.94))]
};
// No registered view behind this short wing. Continue only the floor
// rhythm in reverse here. Neither a basement nor an entrance is inferred.
const rear={color:pale,cells:offices(axes.map(x=>9.39-x)),bands:[patch(gray,0,9.4,12.59,15.46)]};
export function renderServiceWing81(b,i,builder,base,dem){
  if(b.i!==2015||!b.serviceWing81||i<0||i>2||b.f[i]&1)return false;
  return schoolFace(b,b.i+'_'+i,builder,base,dem,null,b.p[i],b.p[i+1],[rear,end,street][i]);
}

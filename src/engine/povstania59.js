import {roofBox} from './rimava.js';

// Povstania 437/7. The main slab is at 7.48 m. SRF1 tile t_-2_-3
// shows two distinct vertical terminations above the parapet. The wider
// enclosure on the west wing is also outlined in the GKÚ/NLC orthophoto.
// Measure the unseen west edge there. The second return is only 0.9 m
// deep at the east corner. Preserve the existing roof and cadastral ring.
const frame={x:-121.12736,z:-196.54558,dx:.829489212,dz:-.558522736};
const boxes=[
  // U and V in metres in the survey frame. Height is above the pavement.
  [-9.16,-3.22,-6.42,-3.74,10.43],
  [14.61,15.43,-10.07,-7.86,10.04],
];
export function povstaniaRoof59(b,builder,top){
  if(b.i!==4739 || b.c!=='commercial' || b.rf?.m!=='flat' || b.h!==7.48 ||
    b.zbgis || b.airborneRoof || b.ho?.length || b.p.length!==9 ||
    Math.hypot(b.p[2][0]+125.5,b.p[2][1]+201.8)>.01 ||
    Math.hypot(b.p[7][0]+114.8,b.p[7][1]+214.8)>.01)return false;
  for(const [l,r,s,t,h] of boxes){
    const u=(l+r)/2,v=(s+t)/2,y=top-b.h+h;
    roofBox(builder,frame,u,v,top+.035,y-.074,r-l,t-s,'plasterClean',[.58,.59,.63]);
    roofBox(builder,frame,u,v,y-.09,y,r-l+.06,t-s+.06,'roofFlatWhite');
  }
  return true;
}

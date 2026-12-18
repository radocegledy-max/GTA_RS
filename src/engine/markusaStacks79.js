import {roofBox} from './rimava.js';

// A. Markuša. Rectangular sections clustered independently from the
// street raster. Coordinates of each stack are in the registered SRF1
// frame. Width, depth and cap level are local to the individual house.
// Bottoms occluded by parapets continue vertically down to the deck.
// A return does not distinguish an air vent from a flue. Cap lips,
// materials and gauges are approximate. No guessed stacks between units.
const stacks={
  5078:[6.28,11,[[-510.20,-1023.44,.59,.44,7.66]]],
  5079:[8.68,10,[[-147.23,-968.45,.51,.71,10.43],[-146.37,-970.91,.4,.55,9.95]]],
  5080:[5.78,10,[]],
  5082:[5.68,11,[[-353.27,-1004.14,.33,.46,8.54]]],
  5086:[8.38,11,[[-116.05,-965.76,.54,1.12,9.76],[-114.61,-963.86,.52,.56,9.60]]],
  5093:[8.78,12,[[-131.75,-968.09,.55,.99,9.99],[-130.24,-965.86,.3,.44,9.83]]],
  5096:[6.68,12,[[-267.42,-960.52,.47,.59,8.05]]],
  5097:[7.28,12,[[-282.35,-965.22,.58,.95,8.68],[-282.39,-963.45,.34,.41,8.52]]],
  5101:[7.48,12,[[-295.10,-967.88,.59,.71,8.89]]],
  5105:[6.68,10,[[-375.04,-959.16,.66,.57,9.14,.16],[-375.1,-960.98,.59,.66,8.18]]],
  5114:[6.98,10,[[-390.70,-961.80,.61,.55,8.17],[-390.16,-963.63,.52,.68,8.01]]]
};
const rings={
  5078:[[-507.6,-1016.9],[-505.4,-1028.2],[-515.7,-1030.2],[-517.9,-1019]],
  5079:[[-154.6,-964.2],[-142.3,-962.1],[-141.6,-966.7],[-142.6,-966.7],[-141.7,-971.8],[-151.4,-973.6],[-152.2,-968.9],[-153.7,-969.2]],
  5080:[[-289.9,-999.3],[-298.8,-1000.8],[-300.5,-991.5],[-291.7,-989.8]],
  5082:[[-354.9,-1010.8],[-356.9,-1001],[-347.9,-999.2],[-346,-1008.9]],
  5086:[[-111.8,-956.6],[-110.6,-963.4],[-112.6,-963.7],[-111.7,-968.4],[-122,-970.3],[-122,-969.8],[-123.9,-959]],
  5093:[[-137.6,-971.4],[-139.6,-961.7],[-128.6,-959.3],[-126.4,-969.1]],
  5096:[[-270,-966.9],[-272.2,-955.9],[-263,-954],[-260.7,-964.9]],
  5097:[[-284.1,-969.8],[-286.5,-958.9],[-277.9,-957],[-275.5,-967.9]],
  5101:[[-287.9,-970.1],[-297.7,-972.1],[-300,-961.3],[-290.2,-959.3]],
  5105:[[-379.5,-954.5],[-368.8,-952.6],[-366.8,-963.3],[-377.5,-965.3]],
  5114:[[-382.9,-965.1],[-392,-966.7],[-394,-955.3],[-384.9,-953.6]],
};
const steel=[.41,.44,.49],slate=[.14,.16,.19],stone=[.42,.39,.35];

export function markusaStacks79(b,builder,top){
  const ring=rings[b.i];
  if(!ring||b.c!=='house'||b.zbgis||b.west||b.ho?.length||b.airborneRoof||
     b.rf?.m!=='flat'||b.p?.length!==ring.length||
     !ring.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z))return;
  const [h,angle,parts]=stacks[b.i],base=top-h;
  const box=(x,z,a,w,d,lo,hi,col,key='anthraciteMetal',shift=0)=>{
    const t=a*Math.PI/180;
    roofBox(builder,{x,z,dx:Math.cos(t),dz:Math.sin(t)},0,shift,base+lo,base+hi,w,d,key,col);
  };
  for(const [x,z,width,depth,cap,offset=0] of parts){
    const seam=cap-(offset ? .31:.102);
    box(x,z,angle,width,depth,h+.048,seam,stone,'plasterClean');
    box(x,z,angle,width+(offset ? .26:.106),depth+.12+2*offset,seam,cap,slate,'anthraciteMetal',offset);
  }
  if(b.i===5093)box(-131.78,-967.8,angle,.17,.18,9.97,10.47,steel);
  if(b.i===5101)box(-295.1,-967.88,angle,.34,.38,8.87,9.49,steel);

  if(b.i===5080||b.i===5086){
    builder.antennaPass?.(true);
    if(b.i===5080){
      box(-291.83,-992.56,0,.074,.074,h+.048,8.15,steel);
      box(-292.32,-992.43,-15,1.04,.076,7.55,7.64,steel);
      box(-292.74,-992.32,-15,.056,.39,7.58,7.66,slate);
      box(-292.09,-992.49,-15,.058,.42,7.58,7.66,slate);
    }else{
      box(-115.89,-966.32,0,.077,.077,9.70,12.16,steel);
    }
    builder.antennaPass?.(false);
  }
}

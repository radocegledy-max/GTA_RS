import {roofAerial66} from './roofAerials66.js';
import {roofBox} from './rimava.js';

// Registered SRF1 roof sections. The photos are wall crops and end
// below the masts. For each distinct upright we measured a centre in
// XZ and the height above the street, then traced the transverse runs.
// [x,z,original eave,tip,[[level,yaw°,lateral offset,start,end],...]]
// Tube sections and the short clamps are approximations. Wire drops,
// foliage and isolated points outside the supported runs are omitted.
const aerials={
  823:[-1006.37,193.28,4.30,11.82,[
    [9.42,84,-.74,-1.03,1.58],[10.38,-85,-.24,-.99,1.52],[10.86,-77,.44,-1.38,.79]]],
  1096:[-961.57,318.24,3.8,11.72,[
    [10.76,69,.33,-1.3,.03],[11.24,-75,-.62,-.67,1.41]]],
  1128:[-977.89,353.28,4.34,10.26,[
    [8.18,-85,-.78,-1.83,1.06],[9.14,85,.58,-1.66,.84]]],
  1143:[-1146.21,549.76,3.93,10.33,[[9.05,77,.02,-1.44,1.67]]],
  1393:[-923.17,447.04,7.43,12.29,[[12.29,-25,.19,-.97,1.04]]],
  1646:[-1271.32,724.31,4.27,12.63,[
    [10.87,-76,-.10,-.13,1.96],[12.19,-81,0,-1.33,.82]]],
  1684:[-1101.86,839.95,3.05,10.78,[[10.56,-87,.21,-.44,.65]]],
  2147:[100.99,485.92,8.36,13.42,[
    [10.54,86,.76,-1.02,2.0],[12.14,-49,-.06,-1.4,1.18]]],
  2653:[406.59,601.92,3.9,10.62,[
    [9.66,-70,-.83,-1.45,.98],[10.14,-77,-.75,-1.19,1.1]]],
  2770:[88.19,555.84,3.93,11.61,[
    [8.89,-8,.10,-.73,.86],[9.85,86,.47,-.99,1.4],[10.49,-85,.41,-1.09,1.32]]],
  2913:[214.27,87.52,4.42,12.62,[
    [11.18,7,-.04,-.81,.87],[12.14,-49,-.54,-1.89,.85]]],
  2920:[133.79,161.12,5.21,12.09,[
    [10.81,-73,.09,-1.04,.86],[11.29,-66,.12,-.86,.85]]],
  2942:[100.06,78.72,4.33,11.99,[
    [9.25,3,.1,-1.16,.73],[11.89,82,.02,-1.6,.55]]],
  3920:[-704.29,-525.92,5.35,12.63,[
    [10.87,-30,-.06,-1.24,1.25],[12.47,85,.39,-1.32,1.39]]],
  4486:[-487.8,-423.17,4.99,11.37,[
    [9.39,-72,.66,-.74,1.25],[10.82,-5,.05,-.87,.84]]],
  4636:[-534,-430.98,6.06,13.65,[[13.09,79,.56,-1.47,.95]]],
  4749:[4.03,-442.88,7.50,15.42,[
    [12.86,24,.10,-1.15,.65],[13.5,26,-.04,-.90,.65],[15.42,87,.10,-1.54,.48]]],
  4751:[15.39,-431.52,5.23,12.75,[[12.59,19,-.19,-1.8,.45]]],
  4772:[-94.53,-528.64,4.54,13.50,[
    [12.22,32,-.03,-.92,.98],[13.50,23,-.12,-.99,1.05]]],
  5111:[-355.97,-955.2,7.78,14.23,[
    [10.07,64,.01,-1.0,.79],[11.03,-71,.16,-1.13,.03]]],
};

function inside(p,x,z){
  let hit=false;
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const [a,c]=p[i],[u,v]=p[j];
    if((c>z)!==(v>z)&&x<a+(u-a)*(z-c)/(v-c))hit=!hit;
  }
  return hit;
}

const steel=[.42,.45,.50],bracket=[.17,.19,.22];
export function renderHouseAerials61(b,builder,top){
  const entry=(b.c==='house'&&aerials[b.i])||roofAerial66(b);
  if(!entry||b.ho?.length||b.airborneRoof)return;
  const [x,z,h,tip,arms]=entry;
  if(!inside(b.p,x,z))return;
  // Follow the eave when the building's height is changed in the editor.
  const base=top-h;
  const frame={x,z,dx:1,dz:0},key='anthraciteMetal';
  builder.antennaPass?.(true);
  roofBox(builder,frame,0,0,top-.12,base+tip,.076,.076,key,steel);
  for(const [level,yaw,offset,l,r] of arms){
    const y=base+Math.min(level,tip-.045),a=yaw*Math.PI/180;
    frame.dx=Math.cos(a);
    frame.dz=Math.sin(a);
    roofBox(builder,frame,0,offset/2,y-.04,y+.04,.085,Math.abs(offset)+.09,key,bracket);
    roofBox(builder,frame,(l+r)/2,offset,y-.024,y+.024,r-l,.048,key,steel);
  }
  // Separate unbraced shafts recorded on the same roof.
  for(const [u,v,t] of entry[8]??[]){
    if(inside(b.p,u,v))roofBox(builder,{x:u,z:v,dx:1,dz:0},0,0,top-.12,base+t,.076,.076,key,steel);
  }
  builder.antennaPass?.(false);
}

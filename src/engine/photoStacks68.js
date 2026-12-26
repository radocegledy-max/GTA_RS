import {roofBox} from './rimava.js';

// Registered wall views and clusters of SRF1 returns in each roof frame.
// u runs along the wall, v is positive towards the street. Roof datums
// differ from raw sensor Z. Match the silhouette in the corresponding
// photograph at the measured plan depth. Cap thickness is an estimate.
const brick=[.205,.112,.085],grey=[.23,.222,.21],cream=[.67,.54,.45];
const rim=[.084,.078,.073],soot=[.024,.021,.022];
// edge, first corner, measured eave, [centre, depth, width, thickness,
// shaft foot, cap top, terminal height, masonry colour].
const layouts={
  // 46 SRF1 returns at the eastern stack. Two dark marks farther west
  // are visible only from above, with no top or shaft measurements.
  4655:[0,-365.9,-545,5.76,[[2.84,-6.49,.78,.54,9.81,11.69,0,grey]]],
  2709:[4,377,701.3,4.11,[[3.90,-4.74,.51,.45,5.25,8.2,.43,grey],[6.93,-4.78,.65,.56,4.8,8.36,0,brick]]],
  2672:[0,327.7,745.1,3.8,[
    [4.52,-5.30,.51,.46,5.56,8.54,.46,grey],
    [7.71,-5.33,.55,.49,5.12,8.56,0,grey]]],
  2685:[0,263.4,758,3.65,[
    [2.59,-4.57,.45,.48,5.24,7.85,0,cream],
    [5.26,-4.63,.43,.50,4.06,7.94,.12,cream]]],
  2850:[6,223.2,759.4,4.16,[
    [5.74,-5.92,.59,.48,5.10,8.02,0,grey],
    [8.78,-5.83,.64,.50,4.68,8.04,.24,brick]]],
  2666:[3,344.1,717.5,4.08,[[5.62,-5.47,.56,.52,6.12,9.30,0,brick]]],
  2718:[0,401.8,660.1,3.86,[[3.28,-5.54,.48,.46,4.08,7.98,0,grey]]],
  2726:[1,242.7,483,3.74,[[6.87,-3.39,.53,.58,5.48,9.99,0,cream]]],
  // The left stack stands on the side pitch. 1776945965.606745
  // separates the two caps, whose 98th percentile heights differ by 26 cm.
  2729:[0,163.4,656.6,3.89,[
    [2.53,-5.24,.49,.48,6.27,8.47,0,brick],
    [6.05,-5.26,.49,.54,6.42,8.21,0,cream]]],
  // Tržná 993/6. The lower shaft is visible in 2751_10. SRF1 returns
  // span u=12.75..13.30 and v=-1.39..-.53 m above the street pitch.
  2751:[10,212.2,500,3.77,[[13.01,-.96,.5,.8,4.52,6.73,0,grey]]]
};
export function photoStacks68(b,builder,top){
  const row=layouts[b.i];
  if(!row||b.c!=='house'||b.airborneRoof||b.ho?.length||b.zbgis||b.west)return;
  const [i,x,z,eave,list]=row;
  if(b.p[i]?.[0]!==x||b.p[i]?.[1]!==z||Math.abs((b.was73??b.h)-eave)>.0001)return;
  const [a,c]=b.p[(i+1)%b.p.length],len=Math.hypot(a-x,c-z);
  const f={x,z,dx:(a-x)/len,dz:(c-z)/len},base=top-b.h;
  for(const [u,v,w,d,foot,cap,tip,colour] of list){
    const box=(s,t,l,r,paint,metal=false)=>roofBox(builder,f,u,v,base+s,base+t,l,r,
      metal?'anthraciteMetal':'plasterClean',paint);
    box(b.was73?foot-1.5:foot,cap-.069,w,d,colour); // v73: down to the measured roof
    box(cap-.108,cap-.065,w+.046,d+.046,colour);
    box(cap-.07,cap,w+.102,d+.102,rim,true);
    if(tip){
      box(cap,cap+tip,.12,.12,rim,true);
      box(cap+tip-.036,cap+tip,.16,.16,soot,true);
    }else box(cap,cap+.008,w*.61,d*.53,soot,true);
  }
}

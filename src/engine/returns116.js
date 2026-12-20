// XGRIDS frames projected on the oriented cadastral edge. The camera
// sometimes sees a nearer house at one end. The SRF1 depth sections and
// intervening footprints distinguish those windows from this address.
import {Color} from 'three';
const rgb=hex=>new Color('#'+hex).toArray();
export const returns116={
  // Nová 15. Two high ventilation windows immediately under the gutter.
  '2710_7':{image:'1776946254.726770',p:[388.6,681.6,395.4,685.8],h:3.94,
    paint:rgb('f2aeb4'),bays:[[2.79,3.28,.47,5.83,7.26]]},
  // Mládeže 5. The second cellar light is obscured by #2659 in the
  // image. SRF1 has a second group at the same height under the brick.
  '2658_2':{image:'1776946387.144351',p:[327.2,558.4,336.2,563.9],h:5.24,
    paint:rgb('f4bb98'),bays:[[.75,1.31,.84,3.15,8.19]]},
  // Mládeže 14. Only the top of the cellar light is exposed past the
  // fence. Its lower edge and the obscured part of the frame are estimates.
  '2638_6':{image:'1776946374.951922',p:[282.4,575.1,290.6,580.1],h:4.56,
    paint:rgb('f3c7ac'),reveal:.065,bays:[[.36,.91,1.37,8.50]]},
  // Mládeže 23. The narrow light is partly crossed by a clothesline.
  // Neither shallow frame is resolved in depth at the scan spacing.
  '2668_0':{image:'1776946352.865672',p:[267.1,677.7,258.7,672.5],h:3.87,
    paint:rgb('f8d6b3'),reveal:.065,bays:[[2.56,3.36,.46,3.67]]},
  // Mládeže 24. The dark window on the right is on #2738, eight
  // metres closer to the camera. The surveyed wall itself is unbroken.
  '2735_0':{image:'1776946363.259199',p:[257.766,635.586,248.266,629.886],h:4.75,
    paint:rgb('d8b8a5'),bays:[]},
  // Tržná 13 and 10. One tall light behind the tree, and the timber
  // vehicle gate with a glazed transom and the smaller side light.
  '2747_1':{image:'1776946651.679696',p:[205.5,530.5,216.3,536.5],h:5.38,
    paint:rgb('f0c9a7'),bays:[[2.17,4.11,1.58,7.65]]},
  '2754_9':{image:'1776946650.080692',p:[187.7,523.8,192.1,516.2],h:4.38,
    paint:rgb('e9cca8'),bays:[[null,3.2,2.52,2.62],[1.61,3.15,1.16,4.95]]}
};
export function fits116(b,i,profile){
  const pair=[...b.p[i],...b.p[(i+1)%b.p.length]];
  return !b.west&&!b.zbgis&&!b.ho?.length&&Math.abs(b.h-profile.h)<.01&&
    pair.every((v,n)=>Math.abs(v-profile.p[n])<.002);
}
const mortar=rgb('bb7c68'),oak=rgb('704432'),shade=rgb('4e332a');
const brick=['c87254','cf785c','c57560','cb775c'].map(rgb);
function clearSpans(l,r,y,t,bays,draw){
  let start=l;
  for(const q of bays){
    if(q.b>=t||q.t<=y||q.r<=l||q.l>=r)continue;
    if(q.l>start+.001)draw(start,q.l);
    start=Math.max(start,q.r);
  }
  if(r>start+.001)draw(start,r);
}
export function finish116(id,L,bays,face,strip){
  if((id===2658||id===2638)&&bays.length){
    const high=id===2658?1.93:1.55,base=id===2658?mortar:rgb('ac8980');
    // Keep the outside finish clear of the actual cellar openings.
    for(const [a,b]of [[0,bays[0].b],[bays[0].b,bays[0].t],[bays[0].t,high]])
      clearSpans(0,L,a,b,bays,(l,r)=>face(base,l,r,a,b,.018));
    if(id===2658){
      // Stagger the short facing-brick courses, clipping at the jambs.
      for(let j=0;j<20;j++){
        const y=j*high/20+.006,t=(j+1)*high/20-.005;
        for(let i=0;i<34;i++){
          const x=(i-(j%2)*.5)*.331;
          const start=Math.max(0,x+.005),end=Math.min(L,x+.326);
          if(end>start+.01)clearSpans(start,end,y,t,bays,
            (l,r)=>face(brick[(3*i+j)%4],l,r,y,t,.023));
        }
      }
    }
  }
  if(id===2710)face(rgb('a6857b'),0,L,0,1.11,.018);
  if(id===2668)face(rgb('bd9176'),0,L,0,1.11,.018);
  if(id===2735)strip(rgb('553932'),.22,.31,.06,4.67,.115);
  if(id===2754&&bays[0]?.kind==='gate'){
    const {l,r,b,t}=bays[0],x=(l+r)/2;
    face(oak,l,r,b,t,-.245);
    face(shade,x-.018,x+.018,b,2.57,-.215);
    for(const [a,c]of [[l+.07,x-.04],[x+.04,r-.07]]){
      face(rgb('79706a'),a,c,2.61,t-.065,-.218,'winGlassModern');
      for(let k=1;k<7;k++){
        const u=a+(c-a)*k/7;
        face(shade,u-.006,u+.006,b,2.57,-.214);
      }
    }
    strip(shade,l-.06,l,.04,t+.02,.05);
    strip(shade,r,r+.06,.04,t+.02,.05);
    strip(shade,l-.06,r+.06,t,t+.06,.05);
  }
}

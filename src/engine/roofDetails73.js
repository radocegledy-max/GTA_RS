import {roofBox} from './rimava.js';

// Registered SRF1 returns. The section profiles and heights are measured.
// Tube diameter, finish, cappings and slender support brackets are estimates.
const plans={
  2912:['house',5.73,[[206.5,106.5],[210.1,101.6],[201.3,94.9],[195.2,102.9],[199.1,105.9],[198.3,107],[200,108.4],[200.8,107.2],[204,109.6]]],
  3922:['house',5.92,[[-746.8,-521],[-740,-514],[-737.4,-516.4],[-736.7,-515.7],[-734.6,-517.7],[-735.3,-518.4],[-732,-521.6],[-739,-528.8]]],
  5098:['house',7.48,[[-318,-976.1],[-328.7,-978.3],[-330.8,-967.9],[-320.1,-965.8]]],
  5589:['industrial',3.83,[[614.2,-916.2],[613.9,-899.2],[617.2,-899],[617.2,-898.3],[619.3,-898.1],[619.3,-899],[620.7,-899],[621,-916.2]]]
};
function footprint(b){
  const ring=plans[b.i]?.[2];
  return ring&&ring.length===b.p?.length&&!b.ho?.length&&!b.zbgis&&!b.west&&!b.airborneRoof&&
    ring.every(([x,z],i)=>x===b.p[i][0]&&z===b.p[i][1]);
}

export function prepareMeasured73(models){
  // Súpisné číslo 3250, parcel 3220/7. BU use is industrial. Run 18
  // has ground at +0.07, both end walls and the east parapet at +4.25.
  const b=models.find(q=>q.i===5589);
  if(!b||b.c!=='house'||b.use!=='industrial'||b.rf?.m!=='flat'||b.h!==2.43||!footprint(b))return;
  b.c='industrial';
  b.w='svCommercial';
  b.r='roofBitumen';
  b.h=3.83;
  b.calibrated=false;
  b.estimate={source:'scan',h:b.h};
  b.plant73=true;
}

export function plantBays73(b,i){
  if(!b.plant73||b.c!=='industrial'||b.rf?.m!=='flat'||b.h!==3.83||!footprint(b))return null;
  // The north face has one probable recessed opening. Its head and
  // sill are bounded by continuous rows. Other elevations are sparsely
  // sampled; do not generate a loading gate on an arbitrary wall.
  return i===7?[{kind:'window',l:5.02,r:6.16,b:1.93,t:3.47,source:'survey'}]:[];
}

const metal='anthraciteMetal',body='plasterClean';
const steel=[.44,.47,.49],clamp=[.19,.21,.23],slate=[.22,.24,.28];
function local(builder,x,z,base,angle=0){
  const rad=angle*Math.PI/180;
  const frame={x,z,dx:Math.cos(rad),dz:Math.sin(rad)};
  return (u,v,lo,hi,w,d,col=steel,material=metal)=>
    roofBox(builder,frame,u,v,base+lo,base+hi,w,d,material,col);
}

export function roofDetails73(b,builder,top){
  const entry=plans[b.i];
  if(!entry||b.c!==entry[0]||!footprint(b))return;
  const base=top-entry[1];
  if(b.i===5589){
    if(!b.plant73||b.rf?.m!=='flat')return;
    // Run 18 resolves a 1.76 by 1.32 m rectangular enclosure on nine
    // levels. Its offset from the east and north walls is retained.
    const box=local(builder,617.52,-903.77,base,1);
    box(0,0,3.8,6.14,1.72,1.28,[.39,.42,.45],body);
    box(0,0,6.14,6.23,1.82,1.39,slate);
    return;
  }
  if(b.i===3922){
    if(b.rf?.m!=='hip'||b.roof46?.crest!==9.9507)return;
    const west=local(builder,-742.2,-521.46,base,46);
    west(0,0,7.24,11.72,1.02,.58,[.32,.34,.37],body);
    west(0,0,11.72,11.84,1.15,.71,slate);
    const ridge=local(builder,-739.16,-522.1,base,46);
    ridge(0,0,9.21,11.59,.43,.42,[.34,.35,.37],body);
    ridge(0,0,11.59,11.68,.54,.53,slate);
    return;
  }
  if(b.rf?.m!==(b.i===2912?'hip':'flat'))return;
  builder.antennaPass?.(true);
  if(b.i===2912){
    // Fučíkova 14. Fifteen consecutive vertical levels from 9.96 to
    // 12.20. Two parallel lower bars and an upper transverse assembly.
    const box=local(builder,201.21,103.72,base);
    box(0,0,8.07,12.2,.079,.079);
    box(-.04,0,10.01,10.08,1.27,.064,clamp);
    box(-.61,.12,10.015,10.075,.046,1.92);
    box(.51,.11,10.015,10.075,.046,.68);
    box(-.055,0,11.405,11.47,1.26,.072);
    box(.025,.51,11.41,11.46,.06,1.15);
  }else{
    // A. Markuša 25. One dominant inclined axis in plan plus the short
    // branch concentrated on the west side. No isolated upper points.
    const box=local(builder,-325.17,-969.25,base,25);
    box(0,0,7.44,10.96,.08,.08);
    box(-.025,0,10.605,10.665,1.98,.058);
    box(-.63,.19,10.635,10.69,.06,.47,clamp);
    box(-.63,.385,10.65,10.715,.065,.66);
  }
  builder.antennaPass?.(false);
}

import {roofBox} from './rimava.js';

// U is parallel to the longest building wall, V points to its left.
// Locations in metres from the minima of the two projections.
export function equipmentFrame56(b,i){
  const [x,z]=b.p[i],[a,c]=b.p[i+1],len=Math.hypot(a-x,c-z);
  const dx=(a-x)/len,dz=(c-z)/len;
  const u=Math.min(...b.p.map(([x,z])=>x*dx+z*dz));
  const v=Math.min(...b.p.map(([x,z])=>z*dx-x*dz));
  return {x:u*dx-v*dz,z:u*dz+v*dx,dx,dz};
}

const rim=[.63,.67,.67],glass=[.045,.084,.109];
// GKÚ Ortofoto HRES, Družstevná 832/3. Five independent runs, with
// a gap for the equipment between the last two. The bright dividers repeat
// every 2.30 m and the dark rectangles beyond the rear rails are shadows.
// Elevation of the rails and panel tilt are estimates.
const rows=[[4.33,3,4],[23.83,3,9],[36,5.5,4],[15,10.33,6],[35.83,10.33,4]];
function panels(builder,f,top){
  const depth=1.16,rise=.315,k=rise/depth,len=Math.hypot(1,k);
  const normal=[k*f.dz/len,1/len,-k*f.dx/len];
  for(const [u,v,count] of rows){
    const span=count*2.30;
    for(const d of [.1,depth-.1]){
      roofBox(builder,f,u+span/2,v+d,top+.08,top+.165+k*d,span-.16,.06,'anthraciteMetal');
    }
    const p=(a,d,y)=>[f.x+(u+a)*f.dx-(v+d)*f.dz,top+y+k*d,f.z+(u+a)*f.dz+(v+d)*f.dx];
    const face=(a,b,c,d,dir,color)=>builder.addQuad('plasterClean',a,b,c,d,
      [0,0],[1,0],[1,1],[0,1],dir,color);
    const sheet=(a,b,d,e,y,n,color)=>face(p(a,d,y),p(b,d,y),p(b,e,y),p(a,e,y),n,color);
    sheet(0,span,0,depth,.16,normal.map(x=>-x),rim);
    sheet(0,span,0,depth,.216,normal,rim);
    for(const a of [0,span]){
      const s=a?1:-1;
      face(p(a,0,.16),p(a,depth,.16),p(a,depth,.216),p(a,0,.216),[s*f.dx,0,s*f.dz],rim);
    }
    for(const d of [0,depth]){
      const s=d?1:-1;
      face(p(0,d,.16),p(span,d,.16),p(span,d,.216),p(0,d,.216),[-s*f.dz,0,s*f.dx],rim);
    }
    for(let i=0;i<count;i++){
      const left=i*2.30;
      for(const [a,b] of [[.045,1.138],[1.162,2.255]])
        sheet(left+a,left+b,.05,depth-.05,.23,normal,glass);
    }
  }
}

export function civicEquipment56(b,builder,top){
  if(b.c!=='commercial'||b.rf?.m!=='flat'||b.ho?.length||b.airborneRoof)return;
  if(b.i===2774&&b.p.length===16){
    // Rear wing. Two SRF1 returns at U=12.8 and U=15.4 extend ~2.1 m
    // above the parapet. The pale square lid is visible on the ortho.
    const f=equipmentFrame56(b,14);
    roofBox(builder,f,14.1,25.53,top+.08,top+2.42,2.56,2.51,'plasterClean',[.66,.59,.56]);
    roofBox(builder,f,14.1,25.53,top+2.42,top+2.55,2.70,2.63,'plasterClean',[.83,.84,.79]);
    // Only the very thin return at U=13.3, V=24.2 continues up to 14 m.
    builder.antennaPass?.(true);
    roofBox(builder,f,13.32,24.3,top+2.55,top+5.54,.095,.095,'anthraciteMetal');
    builder.antennaPass?.(false);
  }else if(b.i===3668&&b.p.length===8){
    panels(builder,equipmentFrame56(b,0),top);
  }
}

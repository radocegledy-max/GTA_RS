import {Color} from 'three';
import earcut from 'earcut';
import {localFacade47} from './retail47.js';
import {roofBox} from './rimava.js';

// Registered SRF1 cross-sections, GKÚ/NLC aerial image and the existing
// street wall atlas. Do not rescale the measured lower floor. The front
// verge and attic are cut separately above the original survey datum.
// [street edge, reference height, vertex heights, street profile,
//  roof points on the other edges, interior points, triangles, openings]
// Coordinates in the interior are along the street edge and inwards.
const profiles={
  1560:{
    start:[-957.6,769.5],edge:0,h:3.49,
    corners:[3.84,4.02,3.82,3.85,4.05,4.05,5.16,3.91,3.86,4.26],
    front:[[1.15,4.56],[6.1,4.53],[8.33,6.24]],
    sides:[[1,12.10,3.97]],
    inner:[[6,4.63,7.88],[5.94,7.25,7.93],[8.33,2.50,6.24],[8.30,11.96,4.15],[1.10,1.8,5.25]],
    t:[[0,10,9],[9,10,18],[10,11,14],[10,14,18],[11,12,16],[11,16,14],
      [12,1,16],[1,14,16],[1,13,14],[13,17,14],[17,15,14],[17,4,15],
      [13,2,17],[2,3,17],[3,4,17],[4,5,6],[4,6,15],
      [6,7,15],[7,8,15],[8,18,15],[8,9,18],[18,14,15]],
    windows:[[7.89,8.98,4.62,5.16]]
  },
  2470:{
    start:[348.43,-124.7],edge:2,h:4.36,
    corners:[5.05,5.08,5.14,5.07],
    front:[[3.48,5.14],[4.09,6.62],[6.24,7.56],[8.36,6.68],[8.97,5.08]],
    sides:[[1,7.98,6.83],[1,4.87,7.81],[1,1.78,6.77],[3,1.80,6.72],[3,4.95,7.80],[3,8.00,6.73]],
    inner:[[4.09,1.8,6.63],[6.23,4.90,7.62],[8.36,1.8,6.65]],
    t:[[0,1,11],[0,11,14],[11,10,16],[11,16,14],[14,16,13],
      [10,9,15],[10,15,16],[16,17,12],[16,12,13],[2,4,15],[2,15,9],
      [4,5,15],[5,6,16],[5,16,15],[6,7,17],[6,17,16],[7,8,17],
      [8,3,12],[8,12,17]],
    windows:[[5.36,5.97,5.23,6.08],[6.44,7.01,5.23,6.08]]
  }
};

function onEdge(b,edge,u,height){
  const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length],t=u/Math.hypot(a-x,c-z);
  return [x+t*(a-x),z+t*(c-z),height];
}
export function prepareFoldedRoofs60(models){
  for(const b of models){
    const s=profiles[b.i];
    if(!s||b.c!=='house'||b.zbgis||b.west||b.ho?.length||b.sectionEave||b.airborneRoof||
       b.p.length!==s.corners.length||Math.abs(b.h-s.h)>.001||
       Math.hypot(b.p[0][0]-s.start[0],b.p[0][1]-s.start[1])>.015)continue;
    const f=localFacade47(b,s.edge,null,0);
    const v=b.p.map(([x,z],i)=>[x,z,s.corners[i]]);
    for(const [u,h] of s.front)v.push(onEdge(b,s.edge,u,h));
    for(const q of s.sides)v.push(onEdge(b,...q));
    for(const [u,d,h] of s.inner)v.push([...f.at(u,-d),h]);
    b.sectionEave=s.h;
    b.surveyRidge=Math.max(...v.map(q=>q[2]));
    b.rise=b.surveyRidge-b.h;
    b.rf={m:'hip',e:b.p};
    b.roof46={h:s.h,crest:b.surveyRidge,v,t:s.t};
    b.foldedRoof60=true;
  }
}

const paint=hex=>new Color('#'+hex).toArray();
const oak=paint('634335'),stone=paint('b9aca4'),slate=paint('756b64'),trim=paint('ded5cc');
function attic(f,s,b,wall){
  const {edge,h,windows}=s;
  const xy=[0,h,f.L,h,f.L,s.corners[(edge+1)%b.p.length],...s.front.slice().reverse().flat(),0,s.corners[edge]];
  const holes=[];
  for(const [l,r,lo,hi] of windows){
    holes.push(xy.length/2);
    xy.push(l,lo,l,hi,r,hi,r,lo);
  }
  const pos=[],uv=[];
  for(let j=0;j<xy.length;j+=2){
    pos.push(f.p(xy[j],xy[j+1],0));
    uv.push([xy[j]/4.2,xy[j+1]/4.2]);
  }
  const index=earcut(xy,holes);
  const tint=wall.tint??new Color(b.x).toArray();
  if(f.builder.addPanel)f.builder.addPanel('plasterClean',pos,uv,index,f.n,tint);
  else for(let j=0;j<index.length;j+=3){
    const [a,c,d]=index.slice(j,j+3);
    f.builder.addTri('plasterClean',pos[a],pos[c],pos[d],uv[a],uv[c],uv[d],f.n,tint);
  }
  for(const [l,r,lo,hi] of windows){
    f.face(l,r,lo,hi,-.15,undefined,'winGlassModern');
    f.side(l,lo,hi,-.15,0,1,stone);
    f.side(r,lo,hi,-.15,0,-1,stone);
    f.slab(l,r,lo,-.15,0,[0,1,0],stone);
    f.slab(l,r,hi,-.15,0,[0,-1,0],stone);
    for(const x of [l,r])f.box(x-.031,x+.031,lo,hi,-.15,-.06,oak);
    for(const y of [lo,hi])f.box(l,r,y-.033,y+.033,-.15,-.06,oak);
    f.box(l-.075,r+.075,lo-.064,lo+.01,-.15,.095,trim);
  }
}

// Register the new front with closeGables. The remaining roof and all
// other elevations still pass through the normal house section renderer.
export function foldedAttic60(b,yTop,builder,walls){
  if(!b.foldedRoof60||!walls)return;
  const s=profiles[b.i],base=yTop-s.h;
  const f=localFacade47(b,s.edge,builder,base);
  const wall=walls[s.edge]??={exposed:true,street:true};
  attic(f,s,b,wall);
  wall.cutStrip=()=>true;
  const frame={x:f.x,z:f.z,dx:f.a,dz:f.c};
  const box=(u,d,y,h,w,z,mat,color)=>roofBox(builder,frame,u,-d,base+y,base+h,w,z,mat,color);
  if(b.i===2470){
    // The full SRF1 section resolves two separate flues behind the dormer.
    for(const u of [5.82,6.37]){
      box(u,4.72,7.18,8.94,.39,.59,'plasterClean',stone);
      box(u,4.72,8.94,9.07,.49,.69,'plasterClean',slate);
    }
  }else{
    // One mast and crossed roof aerial. Keep it separate from the
    // structure used for registry comparisons and from the roof mesh.
    builder.antennaPass?.(true);
    box(5.79,5.54,7.50,9.97,.062,.062,'anthraciteMetal');
    box(5.79,5.54,9.74,9.79,.055,2.10,'anthraciteMetal');
    box(5.92,5.54,9.88,9.93,2.24,.055,'anthraciteMetal');
    builder.antennaPass?.(false);
  }
}

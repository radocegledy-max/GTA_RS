import {Color} from 'three';
import {localFacade47,inset} from './retail47.js';
import {perforatedWall} from './facadePlan.js';
import {roofBox} from './rimava.js';
import {equipmentFrame56} from './civicEquipment56.js';

const grey=new Color('#979a9f').toArray(),red=new Color('#bd3935').toArray();
const up=[0,1,0],down=[0,-1,0],soffit=[.37,.37,.38],felt=[.24,.27,.29];

// Okružná 1884/118. The SRF1 strip outside edge 9 shows three planes,
// at U=32.5 (red centre), 33.75 (gates) and 35.6 (projecting wings).
// The six doors and the recessed central pair are from panorama 1_9.
// Four more window reveals can be followed at U=35.3, 0.3 m back
// from the wings. Heights relative to the existing door-head datum.
export function renderDepotFront57(b,f,base,dem,grid,cells){
  if(b.i!==1||b.c!=='commercial'||b.p.length!==13||b.h<7.8||b.rf?.m!=='flat'||f.L<29.3)return false;
  const {builder,at,L}=f,door=1.38,depth=3.1,beam=4.23,ledge=4.98,cap=b.h+.42;
  function wall(l,r,d,s,t,cuts,color){
    const w=localFacade47({p:[at(l,d),at(r,d)]},0,builder,base);
    const openings=cuts.map(cell=>({...cell,l:cell.l-l,r:cell.r-l}));
    perforatedWall(builder,[w.x,w.z],[w.a,w.c],w.n,r-l,base,s,t,openings,color);
    for(const cell of openings)inset(w,cell,b.i);
  }
  const floor=(l,r,v,e)=>[at(l,v),at(r,v),at(r,e),at(l,e)];
  const doors=cells.filter(c=>c.kind==='gate').map(c=>({
    ...c,b:dem.surfaceAt(...at((c.l+c.r)/2,door))-base-.04
  }));
  wall(0,L,door,-3,beam,doors,grey);
  f.side(0,-3,beam,0,door,-1,grey);
  f.side(L,-3,beam,0,door,1,grey);
  grid?.addPolygon?.(floor(0,L,0,door));
  grid?.addCeiling?.(floor(0,L,door,depth),base+beam);
  f.slab(0,L,beam,door,depth,down,soffit);
  const a=10.49,c=19.83;
  wall(a,c,0,ledge,b.h,cells.filter(cell=>cell.kind!=='gate'),red);
  f.face(a,c,beam,ledge,depth,grey);
  f.slab(a,c,ledge,0,depth,up,felt);
  for(const [l,r,centres] of [[0,a,[2.67,7.88]],[c,L,[22.1,27.28]]]){
    wall(l,r,depth,beam,b.h,centres.map(x=>({l:x-1.21,r:x+1.21,b:5.86,t:7.45})),grey);
    f.side(l,beam,cap,0,depth,-1,grey);
    f.side(r,beam,cap,0,depth,1,grey);
    f.face(l,r,b.h,cap,depth,undefined,'anthraciteMetal');
    f.slab(l,r,cap,0,depth,up,felt);
  }
  // The red piers carry the cantilever. Keep the two middle doors clear.
  for(const [u,t] of [[5.04,b.h],[9.90,b.h],[19.65,ledge],[24.52,b.h]]){
    f.box(u-.154,u+.154,-2,beam,door,depth+.065,red);
    f.box(u-.154,u+.154,beam,t,depth-.01,depth+.065,red);
    grid?.addPolygon?.(floor(u-.154,u+.154,door,depth+.065));
  }
  return true;
}

// The ortho shows two square recesses and a 2 by 2 bank of skylights
// in each. The interior decks are hidden from the street scanner so
// their vertical position is estimated from the lower roof at 1_9.
export function depotRecesses57(b,builder,top){
  if(b.i!==1||b.c!=='commercial'||b.p.length!==13||b.h<7.8||b.rf?.m!=='flat'||b.ho?.length)return b.ho||[];
  const f=equipmentFrame56(b,6),{x,z,dx,dz}=f;
  const map=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v];
  const base=top-b.h+4.98;
  return [14.85,34.36].map(v=>{
    const corners=[[13.2,v-4.54],[23.74,v-4.54],[23.74,v+4.54],[13.2,v+4.54]].map(p=>map(...p));
    for(let i=0;i<4;i++){
      const a=corners[i],c=corners[(i+1)%4],len=Math.hypot(c[0]-a[0],c[1]-a[1]);
      const pt=(p,y)=>[p[0],y,p[1]];
      builder.addQuad('plasterClean',pt(a,base),pt(c,base),pt(c,top+.08),pt(a,top+.08),
        [0,0],[len/4,0],[len/4,1],[0,1],[(a[1]-c[1])/len,0,(c[0]-a[0])/len],grey);
    }
    const box=(u,v,w,d,lo,hi,k,col)=>roofBox(builder,f,u,v,base+lo,base+hi,w,d,k,col);
    box(18.47,v,10.54,9.08,-.14,0,'plasterClean',felt);
    for(const u of [15.51,21.43])for(const offset of [-1.24,1.24]){
      box(u,v+offset,1.38,1.98,0,.26,'anthraciteMetal');
      box(u,v+offset,1.2,1.78,.26,.34,'winGlassModern');
    }
    return corners;
  });
}

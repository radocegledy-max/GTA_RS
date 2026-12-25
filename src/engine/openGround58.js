// v58. The sixteen "open ground" sites of extraSites102 (a registered
// footprint where every orthophoto cycle shows only lawn or yard) were drawn
// as flat patches of the grass or asphalt material. Their tint is ignored by
// the shared ground materials and the terrain around them is the orthophoto
// itself, so each one showed up as a dark rectangle (5407 and the rest).
// The evidence at every site is that the ground simply continues, and the
// photographed terrain already shows that ground. The site records, their
// rings and the draped geometry stay as they are; only the patch triangles
// are left out of the drawn mesh, so the terrain is what is seen there.
import {extraSites102} from './extraSites102.js';

const IDS=[48,1212,1660,1706,3184,3951,3960,4600,5407,5755,5814,5937,6062,6324,6422,6425];
const KEYS=['roadPlain','grass','parkLawn'];
const PAD=.75;

function distSq(x,z,[ax,az],[bx,bz]){
  const dx=bx-ax,dz=bz-az,t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
  return (x-ax-t*dx)**2+(z-az-t*dz)**2;
}
function near(ring,x,z){
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [xi,zi]=ring[i],[xj,zj]=ring[j];
    if((zi>z)!==(zj>z)&&x<(xj-xi)*(z-zi)/(zj-zi)+xi)inside=!inside;
    if(distSq(x,z,ring[i],ring[j])<PAD*PAD)return true;
  }
  return inside;
}

// models: the building list actually built (a site counts only while its
// footprint still is the registered ring). Returns the number of triangles removed.
export function hideOpenGround58(builder,models){
  const rings=[];
  for(const id of IDS){
    const ring=extraSites102[id]?.ring,b=models?.find(m=>m.i===id);
    if(!ring||!b||b.p?.length!==ring.length||ring.some(([x,z],i)=>b.p[i][0]!==x||b.p[i][1]!==z))continue;
    const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
    rings.push({ring,x0:Math.min(...xs)-PAD,x1:Math.max(...xs)+PAD,z0:Math.min(...zs)-PAD,z1:Math.max(...zs)+PAD});
  }
  let removed=0;
  if(!rings.length)return removed;
  for(const key of KEYS){
    const bucket=builder.buckets.get(key);
    if(!bucket)continue;
    const {pos,idx}=bucket,keep=[];
    for(let t=0;t<idx.length;t+=3){
      const a=3*idx[t],b=3*idx[t+1],c=3*idx[t+2];
      const x=(pos[a]+pos[b]+pos[c])/3,z=(pos[a+2]+pos[b+2]+pos[c+2])/3;
      // all three corners, so that nothing merely crossing a site is cut
      const hit=rings.some(r=>x>r.x0&&x<r.x1&&z>r.z0&&z<r.z1&&
        [a,b,c].every(v=>near(r.ring,pos[v],pos[v+2])));
      if(hit)removed++;else keep.push(idx[t],idx[t+1],idx[t+2]);
    }
    bucket.idx=keep;
  }
  return removed;
}

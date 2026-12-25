// v53: paved apron beside a wall that follows the ground.
// One quad between the four corner heights used to be enough while the
// ground under a building was a single 15.75 m plane. The airborne scan now
// gives the ground every 3.94 m, and a 40 m quad cut through it: the
// paving and its parking bays sank below the terrain beside the halls.
// The strip is sampled every 2 m at the most along the wall and in two
// rows across, and never lies below the terrain triangle underneath.
import aprons from '../data/aprons53.json' with {type:'json'};

const STEP=2,ROWS=2,FIRST=new Set(aprons.ids);
// These buildings had their apron in v52: pave before the roof stage, so
// that a roof renderer leaving the building early cannot skip it.
export const apronFirst53=id=>FIRST.has(id);
export function ground53(dem,x,z){
  // Highest of the smooth field and the rendered 3.94 m triangle.
  const s=15.75/4,a=Math.floor(x/s)*s,b=Math.floor(z/s)*s,u=(x-a)/s,v=(z-b)/s;
  const tri=dem.heightAt(a,b)*(1-Math.max(u,v))+dem.heightAt(a+s,b+s)*Math.min(u,v)
    +Math.abs(u-v)*(u>v?dem.heightAt(a+s,b):dem.heightAt(a,b+s));
  return Math.max(dem.heightAt(x,z),tri);
}
export function apronStrip53(builder,dem,mat,[x0,z0],[x1,z1],nx,nz,width,seg){
  const n=Math.max(1,Math.ceil(seg/STEP));
  const at=(i,j)=>{
    const t=i/n,w=width*j/ROWS,x=x0+(x1-x0)*t+nx*w,z=z0+(z1-z0)*t+nz*w;
    return [x,ground53(dem,x,z)+.125-.013*j/ROWS,z];
  };
  for(let i=0;i<n;i++)for(let j=0;j<ROWS;j++){
    const u0=seg*i/n/5,u1=seg*(i+1)/n/5,v0=width*j/ROWS/5,v1=width*(j+1)/ROWS/5;
    builder.addQuad(mat,at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1),[u0,v0],[u1,v0],[u1,v1],[u0,v1],[0,1,0]);
  }
}

// The apron rule of the building loop, unchanged: which buildings, which
// walls, how wide and of what; only the strip itself follows the ground.
export function buildingApron53(b,idx,cat,pts,flags,portal,dem,builder,narcisovaApron){
  const yard=cat==='commercial'||cat==='supermarket'||cat==='industrial';
  if(!yard&&!((cat==='tower'||cat==='cinziak')&&b.h>=10.5))return;
  const width=yard?4.2:2.4,mat=cat==='industrial'||cat==='supermarket'?'parkingLot':'sidewalk';
  for(let i=0;i<pts.length;i++){
    if(((flags[i]||0)&1)!==0||portal?.limits(i))continue;
    const [x0,z0]=pts[i],[x1,z1]=pts[(i+1)%pts.length],seg=Math.hypot(x1-x0,z1-z0);
    if(seg<.8)continue;
    const nx=-(z1-z0)/seg,nz=(x1-x0)/seg;
    if(dem.narcisovaGround&&[5260,5267,5273].includes(idx))narcisovaApron(builder,dem,idx,i,mat,[x0,z0],[x1,z1],nx,nz,seg);
    else apronStrip53(builder,dem,mat,[x0,z0],[x1,z1],nx,nz,width,seg);
  }
}

// v54. Pavement strips generated along streets, checked one by one against
// building footprints, fences seen by the airborne lidar and the 2024
// orthophoto (scripts/roads54/sidewalk_cuts54.py). An entry either drops a
// side where the photo shows a verge, or limits the width on a stretch.
// Stretches are in metres along the subdivided axis of the street.
import data from '../data/sidewalk-cuts54.json' with {type:'json'};

export function sidewalkCuts54(roadIdx,road,pts,along){
  const entry=data.roads[roadIdx];
  // An entry measured on another geometry of this index does not apply.
  if(!entry||!road?.p?.length||Math.hypot(road.p[0][0]-entry.x,road.p[0][1]-entry.z)>.5)return null;
  const runs=side=>entry[side]?.runs||null;
  const limitAt=(side,s)=>{
    const list=runs(side);
    if(!list)return Infinity;
    let w=Infinity;
    for(const [a,b,max] of list)if(s>=a&&s<=b&&max<w)w=max;
    return w;
  };
  // Distance along the axis of the nearest point of the subdivided line.
  let last=0;
  function chainage(x,z){
    let best=Infinity,at=0;
    const from=Math.max(0,last-12),to=Math.min(pts.length-1,last+12);
    const scan=(a,b)=>{
      for(let i=a;i<b;i++){
        const [ax,az]=pts[i],[bx,bz]=pts[i+1],dx=bx-ax,dz=bz-az;
        const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz||1)));
        const d=(x-ax-t*dx)**2+(z-az-t*dz)**2;
        if(d<best){best=d;at=along[i]+t*(along[i+1]-along[i]);last=i;}
      }
    };
    scan(from,to);
    if(best>36)scan(0,pts.length-1);
    return at;
  }
  return {
    none:side=>!!entry[side]?.none,
    width:(side,s,w)=>{
      const max=limitAt(side,s);
      return max>0&&max<w?max:w;
    },
    blocked:(side,inner)=>{
      if(!runs(side)?.some(r=>r[2]===0))return inner;
      return (x,z,pad)=>inner(x,z,pad)||limitAt(side,chainage(x,z))===0;
    },
  };
}

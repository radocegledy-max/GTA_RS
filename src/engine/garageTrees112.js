// Orthophoto GKÚ/NLC, checked against registered SRF1 returns. The
// height is P99.5 of the returns >4.5 m above DEM in the given radius.
// The trunk axes, crown spreads and species are estimates. This layer
// must not determine either building status or building heights.
import rows from '../data/garage-trees112.json' with {type:'json'};

export const garageTrees=rows.map(([,x,z,top,r])=>{
  const h=top+.15; // city.js buries the base by 15 cm
  return [x,z,h,r/(h*.49)];
});

export function garageTreeCollisions(grid){
  for(const [x,z,h] of garageTrees)grid.addCircle(x,z,.30*h/9.5);
}

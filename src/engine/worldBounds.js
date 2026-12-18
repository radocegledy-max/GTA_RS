// The original 4032 m square has a further 40 DEM cells on the west and six on the south.
// Keep 96 m between vehicles and the last edge of the terrain mesh.
export const world={west:-3276,east:2016,north:-2016,south:2205};
export const westWidth=-2016-world.west;
export function clampToWorld(x,z){
  return [Math.max(world.west+96,Math.min(world.east-96,x)),
    Math.max(world.north+96,Math.min(world.south-96,z))];
}

export function inWorld(x,z,margin=96){
  return x>=world.west+margin && x<=world.east-margin && z>=world.north+margin && z<=world.south-margin;
}

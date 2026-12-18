import fronts from '../data/house-openings51.json' with {type:'json'};

// Local, oriented distances in metres from the first footprint vertex.
// A fully surveyed face with no openings is kept unperforated. The source
// and the oriented end points pin each measurement to the actual street side.
const byHouse=new Map();
for(const [key,wall] of Object.entries(fronts)){
  const [id,edge]=key.split('_').map(Number);
  if(!byHouse.has(id))byHouse.set(id,[]);
  byHouse.get(id).push([edge,wall]);
}

export function prepareHouseFronts51(models){
  for(const b of models){
    const walls=byHouse.get(b.i);
    if(!walls || b.c!=='house' || b.square || b.zbgis || b.west)continue;
    for(const [edge,wall] of walls){
      if(b.sectionWindows?.[edge] || Math.abs(b.h-wall[0])>.01 ||
          !b.p[edge] || (b.f?.[edge]&1))continue;
      const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length];
      if([x,z,a,c].some((v,i)=>Math.abs(v-wall[4][i])>.002))continue;
      const length=Math.hypot(a-x,c-z);
      if(wall[1].some(q=>q[2]>length-.13) || (wall[2]!=null && wall[2]>length-.68))continue;
      (b.sectionWindows??={})[edge]=wall;
    }
  }
}

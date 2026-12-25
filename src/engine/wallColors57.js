// v57 wall colours. v54 could correct only the photographed walls whose crop
// held a white window member; the others stayed at the one level the bake
// had given every wall, darker and greyer than the houses. Here they get
// the paint measured in the untouched crops of the survey panoramas
// (scripts/colors57/, src/data/wall-colors57.json): the plain render of the
// crop, its hue freed of the sky's blue, its light held near the level of
// the v54 walls unless the wall is plainly dark. A wall with no usable crop
// gets only the level corrected. Walls of v54 and the family houses that
// show a survey picture are not touched.
import data from '../data/wall-colors57.json' with {type:'json'};

// An entry applies only while the sample it was measured for is still the
// one in the file.
export function wallColors57(photoData){
  if(!photoData?.looks)return photoData;
  const looks={...photoData.looks};
  for(const q of Object.values(data.walls)){
    const list=looks[q.idx];
    if(list?.[q.at]?.c!==q.was)continue;
    looks[q.idx]=list.map((o,i)=>i===q.at?{...o,c:q.c}:o);
  }
  return {...photoData,looks};
}

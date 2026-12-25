// v54 wall colours. scripts/photo_facades.py exposed every survey crop to
// the same level and turned a weakly coloured wall to pure grey, so the
// paints of rs-photo-walls.json came out darker and greyer than the houses.
// src/data/wall-colors54.json holds one entry per photographed wall, each
// measured again in its own crop against the white members beside its
// windows (scripts/colors54/). A wall without such a reference is listed
// there under `left` with the reason and keeps its former paint, and so do
// the family houses that show a survey picture (photoPaint53.js).
import data from '../data/wall-colors54.json' with {type:'json'};

// The paints of the photographed sides, corrected. An entry applies only
// while the sample it was measured for is still the one in the file.
export function wallColors54(photoData){
  if(!photoData?.looks)return photoData;
  const looks={...photoData.looks};
  for(const q of Object.values(data.walls)){
    const list=looks[q.idx];
    if(list?.[q.at]?.c!==q.was)continue;
    looks[q.idx]=list.map((o,i)=>i===q.at?{...o,c:q.c}:o);
  }
  return {...photoData,looks};
}

// Západ. Distances are measured along each mapped edge, starting at p[i].
// Only include loggias supported by a stack of recessed or projecting
// decks in horizontal sections of the scan, not by the wall colour alone.
const stacks={
  // T. Vansovej, between the long runs on 45 and 53, decreasing station.
  927:{47:2.17,51:2.03},
  // Dr. V. Clementisa. The other two stacks are on 8 and 16.
  935:{10:1.55,14:1.73},
  // Česká. The split between edges 58 and 59 cuts through a loggia.
  // Neither edge alone has the width to carry its slab.
  936:{54:1.5,63:1.84,67:1.65,71:1.65,75:1.63,79:1.72,83:1.68}
};

export function westBays(id,edge,len){
  const center=stacks[id]?.[edge];
  if(center!==undefined && center>1.17 && len-center>1.17)
    return {windows:[[center,2.11]],balconies:[0]};
  if(id===936 && edge===0 && len>6.1)
    return {windows:[[1.46,1.48],[4.92,2.11]],balconies:[1]};
  if(id!==932)return;
  // J. Bodona 1721. The scanned wall starts about 2 m inside the map
  // outline. Its thirteen axes run left to right with edge 0. Keep the
  // measured 3.60 m pitch even at the wider margin of the mapped gable.
  if(edge===0 && len>49 && len<52){
    const balconies=[2,4,6,10,12];
    const windows=Array.from({length:13},(_,j)=>[
      4.31+3.6*j,balconies.includes(j)?2.11:1.64
    ]);
    return {windows,balconies};
  }
  // Opposite side, decreasing station. See 932_2, 932_9, 932_22 in
  // rs-scan-facades. The two middle runs repeat between the three cores.
  if(edge===2 && len>7.45)
    return {windows:[[3.14,2.08],[6.74,1.48]],balconies:[]};
  if((edge===9 || edge===15) && len>9.15)
    return {windows:[[len/2-3.6,1.48],[len/2,2.08],[len/2+3.6,1.48]],balconies:[]};
  if(edge===22 && len>6.2)
    return {windows:[[1.59,1.48],[5.19,1.48]],balconies:[]};
}

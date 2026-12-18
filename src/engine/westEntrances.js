// Coordinates in metres along the original footprint (p[i] to p[i+1]).
// Floor counts exclude the utility level. Repeat the residential grid
// through the tree cover, keeping stair and lift axes independent.
const bay=(windows=[],balconies=[])=>({windows,balconies});
const pearl=[.788,.80,.825];
const mint=[.466,.665,.446];
const apricot=[.696,.328,.175];

function rybarska(b){
  // The three roof returns sit directly over the rear entrance bays.
  // Widths and offsets use SRF1 projected onto edge 3. The parapet
  // is 18.80 m above the base and the plant room caps are at 21.19.
  const [x,z]=b.p[3], [ex,ez]=b.p[0];
  const length=Math.hypot(ex-x,ez-z),dx=(ex-x)/length,dz=(ez-z)/length;
  const rear=[9.1,23.5,41.5];
  const rooms=rear.map(u=>({
    x:x+dx*u+dz*3.64,z:z+dz*u-dx*3.64,dx,dz,w:4.04,d:3.98,rise:2.39
  }));
  b.h=18.38;
  b.rf={m:'flat'};
  b.r='roofBitumen';
  delete b.rise;
  delete b.surveyRidge;
  b.estimate={source:'scan',h:b.h};
  b.calibrated=false;
  // 920_0 / _2 show unbroken painted gables. On _1 the depths
  // alternate at the loggias. _3 has the recessed entry bays.
  const front=[2.92,6.52,10.12,13.72,17.32,20.92,24.52,28.12,31.72,35.32,38.92,42.52,46.12,49.72];
  const decks=[0,4,5,9,13];
  const back=front.map(x=>length-x).reverse();
  b.series={...b.series,family:'Rybárska 1630',floors:5,sill:4.39,pitch:2.84,
    tint:[pearl,pearl,pearl,pearl],basement:mint,rooms,
    edges:{
      0:bay(),2:bay(),
      1:bay(front.map((x,j)=>[x,decks.includes(j)?2.23:[2,7,11].includes(j)?1.35:1.75]),decks),
      3:bay(back.map((x,j)=>[x,[2,6,11].includes(j)?1.4:2.13]))
    },
    entrances:rear.map(x=>({edge:3,x,confirmed:true}))
  };
}

function kollara(b){
  // Two identical cores interrupt the 3.6 m grid. End 857_11 is
  // plain terracotta. The loggias are on the opposite side to the lifts.
  const edges=Object.fromEntries(b.p.map((p,j)=>[j,bay()]));
  Object.assign(edges,{
    0:bay([[1.69,2.2],[5.3,2.2]]),12:bay([[2.52,2.2],[6.13,2.2]]),
    18:bay([[1.47,1.48],[5.04,2.08],[8.61,2.08],[12.18,1.48]]),
    2:bay([[2.45,2.1],[6.04,1.65]],[0]),
    4:bay([[2.12,1.65]]),
    6:bay([[1.68,1.65],[5.26,2.1],[8.86,2.1],[12.44,1.65]],[1,2]),
    8:bay([[2.32,1.65]]),
    10:bay([[1.88,1.65],[5.48,2.1]],[1])
  });
  const tint=b.p.map((p,j)=>j===1||j===11||(j>=13&&j!==18)?apricot:pearl);
  // SRF1 identifies both cores. Vegetation hides the door jambs, so
  // centre the entrances on the cores. 'confirmed' allows ground-level
  // access through an otherwise windowless face in blockEntrance.
  b.series={...b.series,family:'S. Kollára 373',floors:6,sill:3.83,pitch:2.8,
    edges,tint,basement:[.59,.396,.314],loggia:[.425,.085,.088],
    entrances:[{edge:14,x:1.54,confirmed:true},{edge:20,x:1.31,confirmed:true}]};
}

export function prepareWestEntrances(models){
  for(const b of models){
    if(b.c!=='cinziak')continue;
    if(b.i===920&&b.p.length===4)rybarska(b);
    if(b.i===857&&b.p.length===24)kollara(b);
  }
}

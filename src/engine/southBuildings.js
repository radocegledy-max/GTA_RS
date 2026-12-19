import {inWorld} from './worldBounds.js';

// Dúžavská cesta and the two 90 m agricultural halls. The OSM rings
// straddle the old terrain edge at Z=2016. Keep the original building IDs,
// including the short shared wall between 37 and 42. Heights are GKÚ BU
// metres above the lowest point of each plan. #36 has only a partial match.
// [peak, street edges, roof colour multiplier in thousandths].
// Colours use the median within 1.5 m inset plans in the north/south
// orthophotos, with the same linear albedos as scripts/roofs_survey.py.
const records={
  36:[20,[11,13,14,16,18,19,21],[5363,4883,4291]],
  37:[12,[0,2,3,5,7,8,10],[5242,4076,3746]],
  38:[7,[4,6,8,14,19],[8618,5887,4812]],
  41:[13,[0,2,3,5,8,9,11,12],[5554,5054,4071]],
  42:[6,[1,2,4],[7211,4488,4065]],
  536:[5,[0,1],[808,798,672]],
  544:[4,[1,2],[959,1002,1045]]
};

// OSM entrance nodes 11822380985 and 11822381298–11822381308.
// Each marks the join of two short, nearly collinear wall segments.
// In the original 3D model of 44 the second join was already simplified.
// [door segments, rear wall, front wall between doors, front end pieces]
const slabs={
  44:[[2,7],11,5,0,9],     // 1519/1, 2
  43:[[4,15],9,0,7,11],   // 1540/3, 4
  39:[[4,15],9,0,7,11],   // 1541/5, 6
  41:[[2,11],7,0,5,9],     // 1542/7, 8
  37:[[2,7],13,5,0,10],    // 1543/9, 10
  36:[[18,13],3,16,11,21]  // 1603/12, 13
};

const palettes={
  44:{wall:[.85,.674,.38],accent:[.459,.094,.095],loggia:[.62,.20,.14],basement:[.64,.405,.206]},
  43:{wall:[.82,.77,.68],accent:[.82,.48,.16],loggia:[.78,.42,.15],basement:[.42,.33,.28]},
  39:{wall:[.79,.746,.688],accent:[.76,.50,.40],loggia:[.68,.38,.30],basement:[.38,.30,.28]},
  41:{wall:[.74,.78,.72],accent:[.34,.54,.38],loggia:[.28,.48,.32],basement:[.36,.40,.35]},
  37:{wall:[.846,.682,.437],accent:[.64,.24,.18],loggia:[.58,.22,.16],basement:[.46,.34,.26]},
  36:{wall:[.813,.787,.752],accent:[.578,.21,.124],loggia:[.56,.22,.14],basement:[.43,.18,.12]}
};

function apartment(b){
  const [doors,rear,middle,first,last]=slabs[b.i];
  const high=b.i===36;
  const pal=palettes[b.i]||palettes[43];
  const length=i=>{
    const [x,z]=b.p[i],[u,v]=b.p[(i+1)%b.p.length];
    return Math.hypot(u-x,v-z);
  };
  const entrances=doors.map(edge=>{
    const x=length(edge);
    if(b.i===44&&edge===7)return {edge,x:x*.53,confirmed:true};
    return {edge,x,span:x+length(edge+1),confirmed:true};
  });
  const rearEntrances=doors.map(edge=>{
    const x=length(edge);
    if(b.i===44&&edge===7)return {edge,u:x*.53};
    return {edge,u:Math.min(x*.5,Math.max(1.2,x-.5))};
  });
  const edges=b.p.map(()=>({windows:[],balconies:[],cellar:[]}));
  const tint={};
  for(let i=0;i<b.p.length;i++){
    const isCore=doors.includes(i)||doors.includes(i-1);
    tint[i]=isCore?pal.accent:pal.wall;
  }
  function row(edge,count,balc=[]){
    const L=length(edge), step=L/count;
    const windows=[], balconies=[], cellar=[];
    for(let j=0;j<count;j++){
      const c=(j+.5)*step;
      const hasBalc=balc.includes(j);
      if(hasBalc)balconies.push(j);
      windows.push([c,hasBalc?2.16:2.04]);
      for(const off of [-.52,.52]){
        const v=c+off;
        if(v>.45&&v<L-.45)cellar.push(v);
      }
    }
    edges[edge]={windows,balconies,cellar};
  }
  row(rear,high?8:12,high?[1,2,5,6]:[1,2,5,6,9,10]);
  row(middle,4);
  row(first,2);
  row(last,2);
  if(high){
    row(1,2);
    row(5,2);
  }
  // Original grey bitumen roofs lack survey multipliers at 39 and 43.
  if(b.i===39)b.orthoRoofRgb=[6735,6516,5235];
  if(b.i===43)b.orthoRoofRgb=[5960,5604,4435];
  b.c='cinziak';
  b.w='svCinziak';
  const [rx,rz]=b.p[rear],[ru,rv]=b.p[(rear+1)%b.p.length], rLen=Math.hypot(ru-rx,rv-rz);
  const rdx=(ru-rx)/rLen, rdz=(rv-rz)/rLen;
  const rooms=high
    ? [[-1498.34,1996.32],[-1496.47,2014.26]].map(([a,c])=>({
        x:a,z:c,dx:(b.p[4][0]-b.p[3][0])/length(3),dz:(b.p[4][1]-b.p[3][1])/length(3),w:4.48,d:4.05,rise:2.1
      }))
    : [.27,.73].map(f=>({
        x:rx+rdx*(rLen*f)+rdz*5.8,
        z:rz+rdz*(rLen*f)-rdx*5.8,
        dx:rdx,dz:rdz,w:3.8,d:3.6,rise:1.65
      }));
  b.series={
    family:'Dúžavská cesta',
    floors:high?6:4,
    pitch:2.79,
    sill:high?1.45:1.58,
    edges,
    tint,
    entrances,
    rearEntrances,
    loggia:pal.loggia,
    basement:pal.basement,
    rooms
  };
}

// Orthophoto ridges. Both run nearly the full building length.
// Use a narrow continuous ring so the side extension of 536 remains closed.
const ridge={
  536:[[1502.75,2009.03],[1581.67,2052.21],[1581.73,2052.11],[1502.81,2008.92]],
  544:[[1518.459,1981.797],[1595.966,2026.498],[1596.026,2026.394],[1518.519,1981.693]]
};

export function addSouthernBuildings(models,osmBuildings,dem){
  const byID=new Map(models.map(b=>[b.i,b]));
  for(const [key,[peak,street,rgb]] of Object.entries(records)){
    const i=Number(key), raw=osmBuildings[i]?.p;
    if(byID.has(i)||!raw||raw.length<3||raw.some(([x,z])=>!inWorld(x,z,0)))continue;
    const p=raw.map(([x,z])=>[x,z]);
    if(p.reduce((a,[x,z],j)=>{
      const [u,v]=p[(j+1)%p.length];
      return a+x*v-z*u;
    },0)>0)p.reverse();
    const ground=p.map(([x,z])=>dem.heightAt(x,z));
    const y0=Math.min(...ground), yg=ground.reduce((sum,y)=>sum+y,0)/p.length;
    const f=p.map((_,j)=>street.includes(j)?2:0);
    if(i===37)f[11]=1;
    if(i===42)f[0]=1;
    const hall=!!ridge[i];
    const rise=hall?(i===544?1.05:1.33):.42+(i===36?2.1:0);
    const h=+(peak-(yg-y0)-rise).toFixed(2);
    const b={i,p,f,y0,yg,h,l:0,c:hall?'industrial':'house',
      w:hall?'industrialWall':'svHouse',x:hall?'#c2baa7':'#ddd6c9',
      r:hall?'roofFlatWhite':'roofBitumen',orthoRoofRgb:rgb,rf:{m:'flat'},
      estimate:{source:i===36?'partial':'bu',h},calibrated:i!==36};
    if(hall){
      b.rf={m:'mansard',e:p,d:rise/1.18,k:[[ridge[i],[]]]};
      b.rise=rise;
      b.houseEntry=1;
    }else if(i===38){
      // The address for 1054/11 belongs to the whole building. Infer
      // access on the projecting bays facing its northern courtyard.
      b.houseEntry=[4,14];
      b.homeDoors={4:[2.35],14:[2.46]};
    }else if(i===42){
      b.houseEntry=2;
      b.homeDoors={2:[4.1]};
    }
    models.push(b);
    byID.set(i,b);
  }
  for(const id of Object.keys(slabs)){
    const b=byID.get(Number(id));
    if(!b||b.zbgis||b.series)continue;
    // The original industrial preset on 44 conflicts with both its
    // residential BU record and the two numbered OSM entrance nodes.
    if(b.i===44){
      b.h=+(13-(b.yg-b.y0)-.42).toFixed(2);
      b.rf={m:'flat'};
      b.estimate={source:'bu',h:b.h};
      b.calibrated=true;
    }
    apartment(b);
  }
}

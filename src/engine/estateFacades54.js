import {janosikova79} from './estateApproaches79.js';

// Coordinates along p[i] in metres. Only identify elevations that have
// their own registered image. Mirrored profiles are geometric estimates.
const chalk=[.81,.796,.762], honey=[.76,.356,.084], clay=[.604,.133,.09];
const red=[.679,.064,.125], grass=[.116,.405,.174], stone=[.233,.199,.172];
const ash=[.51,.49,.465], cocoa=[.279,.142,.096], cream=[.758,.679,.533];
const len=(b,i)=>Math.hypot(...b.p[i].map((x,k)=>x-b.p[(i+1)%b.p.length][k]));
const repeat=(n,x,p)=>Array.from({length:n},(_,i)=>x+p*i);
const grid=(xs,w=1.5,balconies=[],surveyKey)=>({
  windows:xs.map((x,j)=>[x,Array.isArray(w)?w[j]:w]),balconies,
  ...(surveyKey?{surveyKey}:{})
});
const entry=(edge,x)=>({edge,x,confirmed:true});
function core(b,edge,split=false){
  const span=len(b,edge)+(split?len(b,edge+1):0);
  return {...entry(edge,span/2),...(split?{span}:{})};
}
// The original register has seven addresses on the orange approach side
// of P. Hostinského 1037. SRF1 window centres on 2321_11, _16, _20,
// _24, _28 and _33 lie at ~4.2, 7.2, 10.3 and 13.1. Small ventilation
// lights in the dark plinth do not form another row of apartments.
function hostinskeho(b){
  const edges={...b.series.edges};
  const entrances=[core(b,0),core(b,8,true),core(b,13,true),core(b,18),
    core(b,22),core(b,26),core(b,30,true)];
  for(const {edge,x} of entrances){
    if([8,13,30].includes(edge)){
      edges[edge]=grid([]);
      edges[edge+1]=grid([]);
    }else edges[edge]={...grid([x],1.29),entryAxes:[0],cellar:[]};
  }
  // 2321_4 has no atlas frame. SRF1 returns on the two ends of
  // the 127.66 m elevation repeat at 3.60 m. Centre the seven groups
  // on the footprint: runs 20/24 are offset even on the same sill.
  // The obscured middle is a continuation, not a surveyKey.
  const rear=repeat(35,len(b,4)/2-17*3.60,3.60);
  edges[4]={...grid(rear,rear.map((_,j)=>j%5===2?1.50:2.12)),cellar:[]};
  b.series={...b.series,edges,entrances,floors:4,pitch:2.85,sill:3.58,basement:stone};
}

// A short half-landing light between two pairs of wide windows.
// Use only the four pairs of basement vents visible at the ends.
// The merged SRF1 has two different heights for the eastern plinth.
function hostinskehoRear(b,source){
  const bays=source.filter(c=>!c.cellar).map(c=>c.axis%5===2
    ?{...c,b:c.b-1.11,t:c.b+.01}:c);
  for(const j of [0,1,33,34]){
    const x=b.series.edges[4].windows[j][0];
    for(const dx of [-.90,.90])bays.push({
      ...opening(x+dx,.65,1.56,2.01,-1-j*2-(dx>0?1:0),-1),cellar:true
    });
  }
  return bays;
}

// Atlas 2321_2/6 and _11/16/20/24/28/33. SRF1 has back walls
// ~1.25 m behind the neighbouring windows, not projecting decks.
// Lower infill is applied only at visible front window frames.
const filled2321={6:[0],11:[1],16:[1],20:[1],24:[1,2],28:[1],33:[1,2]};
function hostinskehoFront(i,c){
  if(c.cellar||c.row<0)return c;
  if(!c.balcony)return {...c,skol60:true,panes:3};
  const u=(c.l+c.r)/2,base={...c,l:u-1.36,r:u+1.36,skol60:true,panes:3};
  if(c.row===0&&filled2321[i]?.includes(c.axis))
    return {...base,b:c.b+.83,balcony:false,deck:0,panes:i===11||i===16?4:3};
  return {...base,recess:1.25,reach:.16,deck:2.79,slabPaint:chalk,
    panel:chalk,paint:[.728,.428,.216]};
}

// Long face, the two end panels and the three stair projections. The
// photographed end strip contains one column (3328_13/_15, 3331_15/_17).
const longRows={
  3328:[14,[13,15],[[1],[5,true],[10]]],
  3331:[16,[15,17],[[1,true],[6,true],[11,true]]],
  3334:[1,[0,2],[[5,true],[10],[14]]]
};
function roznavska(b){
  const [front,ends,doors]=longRows[b.i],L=len(b,front);
  const W=Array(19).fill(1.47),balconies=[1,5,13,17];
  for(const i of balconies)W[i]=2.3;
  const edges={...b.series?.edges};
  edges[front]=grid(repeat(19,L/2-9*3.60,3.60),W,balconies,b.i+'_'+front);
  for(const i of ends){
    // 3334_0 stops short of the end. Use its own origin instead of
    // drawing the centre at half of the shortened edge.
    edges[i]=grid([i===0?1.18:len(b,i)*.499],1.27,[],
      b.i!==3334?b.i+'_'+i:undefined);
  }
  const entrances=doors.map(d=>core(b,...d));
  for(const d of entrances){
    edges[d.edge]=grid([]);
    if(d.span)edges[d.edge+1]=grid([]);
  }
  b.series={...b.series,edges,entrances,floors:5,pitch:2.82,sill:b.i===3334?1.53:1.28};
}
function tower(b){
  // Roof plan of 848/3. The 33.39 m returns cover the rectangular
  // structure only. Ten rows stop below the continuous 31.3 m parapet.
  const h=30.91;
  b.h=b.blockHeight=h;
  b.calibrated=false;
  b.estimate={source:'scan',h};
  const [x,z]=b.p[12],dx=(b.p[13][0]-x)/len(b,12),dz=(b.p[13][1]-z)/len(b,12);
  b.series={...b.series,floors:10,pitch:2.817,sill:3.74,basement:clay,
    entrances:[core(b,3)],rooms:[{x:x+15.78*dx+3.86*dz,z:z+15.78*dz-3.86*dx,
      dx,dz,w:9.51,d:5.49,rise:2.06}]};
}
// Rožňavská 847/1 and 849/5. Ten rows on the registered facades of
// 847/1 and in both SRF1 profiles. The returns above each parapet
// belong to a smaller plant room. Preserve the individual wall axes.
function roznavskaTowers(b){
  const five=b.i===2530;
  const [j,h,pitch,sill,u,v,w,d,rise]=five
    ?[11,30.54,2.80,3.61,15.10,4.14,9.22,5.08,2.56]
    :[10,30.73,2.81,3.72,14.85,4.26,9.63,5.08,2.72];
  const [x,z]=b.p[j],dx=(b.p[j+1][0]-x)/len(b,j),dz=(b.p[j+1][1]-z)/len(b,j);
  const edges=five?{
    0:grid([1.18,4.04],1.42,[],'2530_0'),
    1:grid([6.46,10.25],[2.08,1.42],[0],'2530_1'),
    5:grid([2.37,6.12,9.76],[1.42,2.08,1.42],[1],'2530_5'),
    8:grid([]),10:grid([2.26,5.31],1.42,[],'2530_10'),
    11:grid([5.70,9.22,12.62,16.31,20.07,23.61],
      [2.08,1.42,1.42,1.42,2.08,1.42],[0,4],'2530_11'),
    14:grid([])
  }:{
    0:grid([6.67,10.17],[2.08,1.42],[0],'3818_0'),
    4:grid([2.04,5.55,9.20],[1.42,2.08,1.42],[1],'3818_4'),
    7:grid([]),9:grid([1.44,4.87],1.42,[],'3818_9'),
    10:grid([5.93,9.58,12.25,16.63,20.36,23.94],
      [2.08,1.42,1.42,1.42,2.08,1.42],[0,4],'3818_10'),
    13:grid([]),15:grid([1.33,4.67],1.42,[],'3818_15')
  };
  b.h=b.blockHeight=h;
  b.calibrated=false;
  b.estimate={source:'scan',h};
  b.series={...b.series,edges,floors:10,pitch,sill,basement:five?[.63,.357,.319]:clay,
    entrances:[core(b,five?3:2)],rooms:[{x:x+u*dx+v*dz,z:z+u*dz-v*dx,dx,dz,w,d,rise}]};
}
function janosikova(b){
  const edges={...b.series.edges};
  // Six raised entrances face away from the plan projections. Door
  // centres match the foot of the flights in _36, _37, _40 and _42.
  const entrances=[entry(36,2.1),entry(37,16.5),entry(40,1.9),entry(40,20.1),
    entry(42,8.7),entry(42,26.9)];
  edges[36]={...grid([2.10],1.72),cellar:[]};
  b.series={...b.series,edges,entrances,floors:5,pitch:2.83,sill:4.29,basement:cocoa};
}
export function prepareEstateFacades54(models){
  for(const b of models){
    if(b.c!=='cinziak')continue;
    if(b.i===4876&&b.p.length===16){
      // Gorkého 1675/8. The door is under the broad stair glazing,
      // between the recessed stacks, not on the yellow wing.
      const edges={...b.series?.edges};
      edges[3]=grid([1.86,5.46],2.22,[],'4876_3');
      edges[5]=grid([2.50],2.20,[0]);
      edges[7]={...grid([1.65],2.91,[],'4876_7'),entryAxes:[0]};
      edges[9]=grid([2.10],2.16,[0],'4876_9');
      edges[13]=grid(repeat(11,2.38,3.60),2.18,[6,7,8]);
      b.series={...b.series,edges,floors:4,pitch:2.84,sill:1.75,
        entrances:[entry(7,1.65)],gorkeho121:true};
    }else if(b.i===4386){
      // Čerenčianska 220/22, Rimavská Sobota. The nine broad openings
      // repeat on three storeys. The short strip below is a basement.
      const edges={...b.series?.edges};
      edges[2]={...grid([5.35],1.68,[],'4386_2'),noDoor:true};
      edges[3]={...grid(repeat(9,1.81,3.85),2.35,[],'4386_3'),noDoor:true};
      edges[5]={...grid(repeat(5,2.32,1.46),1.09,[],'4386_5'),noDoor:true};
      b.series={...b.series,edges,floors:3,pitch:3.13,sill:2.79};
    }else if(b.i===2321)hostinskeho(b);
    else if(b.i===2203)janosikova(b);
    else if(longRows[b.i])roznavska(b);
    else if(b.i===3326)tower(b);
    else if((b.i===3818||b.i===2530)&&b.p.length===16)roznavskaTowers(b);
    else if(b.i===1052){
      // Sedliacka 6. The orthomosaic and both gables show a tiled hip.
      const h=11.14;
      b.h=b.blockHeight=h;
      b.calibrated=false;
      b.estimate={source:'scan',h};
      b.rf={m:'hip',e:b.p};
      b.r='roofTerra';
      b.surveyRidge=14.88;
      b.rise=b.surveyRidge-h;
      b.series={...b.series,floors:3,pitch:2.94,sill:2.84,entrances:[core(b,2)],
        edges:{...b.series.edges,0:grid([3.62],1.28,[],'1052_0'),4:grid([2.41],1.28,[],'1052_4')}};
    }else if(b.i===2587){
      // Both inset loggias are visible on 2587_22. Entry cores are
      // across the building, not in the middle of the residential strip.
      b.series={...b.series,entrances:[core(b,7),core(b,11,true)]};
    }else if(b.i===4481){
      // Left, centre stairs, right. The attachment to the east is a
      // party wall. A continuous green course ends the three levels.
      const h=11.42;
      b.h=b.blockHeight=h;
      b.calibrated=false;
      b.estimate={source:'scan',h};
      b.series={floors:3,pitch:3.12,sill:1.93,edges:{
        0:grid([2.49,7.17],1.74,[],'4481_0'),
        1:grid([2.38,7.32,12.28,20.58,25.54,30.50],2.42,[],'4481_1')},
        entrances:[{edge:1,x:20.58,confirmed:true}]};
      b.series.edges[1].entryAxes=[3];
    }else if(b.i===2374){
      // Closely spaced vertical mullions in the large Hostinského
      // elevation. SRF1 period 1.8 m. The head of the top row lies
      // below the rim, not level with the rooftop structure.
      const edge=grid(repeat(20,1.26,1.80),1.44,[],'2374_1');
      b.series={...b.series,floors:6,pitch:3.24,sill:4.48,basement:ash,
        edges:{...b.series?.edges,1:{...edge,cellar:[]}},entrances:[entry(1,5.69)]};
    }else if(b.i===2794){
      const edges={...b.series?.edges};
      edges[0]=grid(repeat(15,2.20,4.0),1.47,[],'2794_0');
      // Three upper rows and a partly screened ground storey. The short
      // ends are asymmetric in local edge coordinates. SRF1 places the
      // openings towards the rear, even on the end outside the atlas.
      edges[1]=grid([4.50,9.25,14.12],1.26,[],'2794_1');
      edges[2]=grid(repeat(15,2.24,4.0),1.47);
      edges[3]=grid([1.92,6.70,11.63],1.26);
      b.series={...b.series,edges,floors:4,pitch:3.20,sill:1.19};
    }else if(b.i===5065){
      const edges={...b.series?.edges};
      const pitch=len(b,1)/28;
      edges[1]=grid(repeat(28,pitch*.5,pitch).filter(x=>Math.abs(x-27.46)>2.57),1.19);
      edges[2]=grid([8.25],2.05,[],'5065_2');
      b.series={...b.series,edges,entrances:[entry(1,27.46)]};
    }else continue;
    b.series.facade54=true;
  }
}

function opening(x,w,b,t,axis,row){
  return {l:x-w/2,r:x+w/2,b,t,kind:'window',source:'survey',axis,row,balcony:false,deck:0};
}
function bandedTower(i,bays,L,H,stripe){
  stripe(0,L,0,2.36,clay);
  const pink=[.74,.116,.236];
  if(i===12||i===11||i===17){
    const l=i===12?4.7:0,r=i===12?17.2:L;
    for(let k=0;k<10;k++){
      const lo=k*2.817+2.42;
      stripe(l,r,lo,lo+1.15,pink);
      stripe(l+(i===12?2:1.2),r-1.17,lo,lo+1.15,k%2?honey:pink);
      stripe(l,r,lo+1.08,lo+2.8,k%2?chalk:pink);
    }
  }
  if(i===1||i===5){
    stripe(i===1?7.88:0,i===1?L:3.27,2.36,H,pink);
    for(let y=2.43;y<H;y+=5.634)stripe(i===1?7.88:0,i===1?L:3.27,y,y+2.81,chalk);
  }
  return {paint:chalk,bays};
}

export function paintEstateFacades54(b,i,source,L,H,stripe,end){
  if(b.c!=='cinziak'||!b.series?.facade54)return;
  let paint=chalk,bays=source;
  if(b.series.gorkeho121)return gorkeho121(i,source,L,H,stripe);
  if(b.i===4386){
    const grey=[.395,.394,.422],dark=[.164,.152,.162];
    if(i===2){
      paint=grey;
      stripe(4.44,6.26,1.1,H,dark);
      const lights=[[2.15,3.96],[5.22,7.44],[8.38,10.48]];
      bays=source.map(c=>({...c,b:lights[c.row][0],t:lights[c.row][1],skol60:true,panes:2}));
    }else if(i===3||i===5){
      paint=i===3?grey:dark;
      if(i===3)stripe(8.05,14.68,1.22,H,dark);
      else stripe(9.47,10.56,.36,H,[.211,.117,.091]);
      stripe(0,L,0,1.36,[.194,.19,.199]);
      bays=source.map(c=>({...c,skol60:true,panes:i===3?2:1}));
      for(const [j,[x,w]] of b.series.edges[i].windows.entries()){
        if(i===5&&j!==0)continue;
        bays.push({...opening(x,w,.79,1.22,-1-j,-1),cellar:true,skol60:true,panes:i===3?2:1});
      }
    }else if(i===6){
      // The SRF1 end shows a darker vertical strip. Individual openings
      // in it cannot be distinguished reliably from incomplete returns.
      stripe(3.49,5.55,4.35,10.70,grey);
    }else return;
  }else if(b.i===2321){
    const approach=[0,8,9,13,14,18,22,26,30,31].includes(i);
    stripe(0,L,0,2.41,stone);
    if(approach)stripe(0,L,0,5.05,honey);
    if(i===4){
      stripe(0,L,2.41,2.83,ash);
      return {paint,bays:hostinskehoRear(b,source)};
    }
    const vents={11:[1.35,2.79,4.41,6.57,8.37,10.53,12.06],
      16:[1.17,2.79,4.23,6.21,7.92,10.71],20:[1.08,2.88,6.30,8.37,10.35,11.70],
      24:[1.62,3.24,5.67,7.83,9.36,11.07],28:[2.16,6.84,8.46,11.34,12.69],
      33:[.81,3.24,5.94,7.92,9.36,11.16]}[i];
    // The shallow vents are high enough to clear the sloped pavement
    // even where a standard 1.10 m service window would be buried.
    if(vents){
      bays=source.filter(q=>!q.cellar);
      vents.forEach((x,j)=>bays.push({...opening(x,.72,1.22,1.75,-1-j,-1),cellar:true}));
    }else bays=source.map(q=>q.cellar?{...q,b:1.22,t:1.75}:q);
    if(vents||i===2||i===6)bays=bays.map(c=>hostinskehoFront(i,c));
  }else if(b.i===2203){
    const upgraded=janosikova79(b,i,source,L,H,stripe);
    if(upgraded)return upgraded;
    stripe(0,L,0,3.26,cocoa);
    if(i===0){
      end(.16,.84,.29,.88,honey);
      end(.23,.78,.34,.82,ash);
      end(.31,.67,.40,.75,chalk);
    }
    for(const d of b.series.entrances)if(d.edge===i){
      stripe(d.x-1.83,d.x+1.83,3.26,H,honey);
      stripe(d.x-1.70,d.x+1.70,3.26,H,cream);
      stripe(d.x-1.83,d.x+1.83,3.29,5.79,honey);
    }
  }else if(longRows[b.i]){
    const [front,ends,doors]=longRows[b.i];
    const colour=b.i===3331?[.691,.084,.257]:clay;
    stripe(0,L,0,.91,colour);
    if(i===front){
      for(const x of [L/2-21.6,L/2,L/2+21.6]){
        stripe(x-1.87,x+1.87,.91,H,colour);
        for(let row=0;row<5;row++){
          const y=.96+2.82*row;
          const sign=row%2?1:-1;
          stripe(x+sign*2.50-.91,x+sign*2.50+.91,y,y+1.6,honey);
        }
      }
    }else if(ends.includes(i)){
      const x=source.find(q=>q.row===2);
      if(x){
        const mid=(x.l+x.r)*.5;
        stripe(mid-2.27,mid+2.27,1.24,H-.99,colour);
        stripe(0,mid,.91+2.82,.91+5.64,honey);
        stripe(mid,L,.91+8.46,.91+11.28,honey);
      }
    }else if(doors.some(([j,split])=>i===j||split&&i===j+1)){
      paint=colour;
    }else if(L>7){
      for(let row=0;row<5;row++){
        const lo=.91+2.82*row;
        const x=L/2+(row%2?1:-1)*.84;
        stripe(x-1.68,x+1.68,lo,lo+2.69,row%2?colour:honey);
      }
    }
  }else if(b.i===3326)return bandedTower(i,bays,L,H,stripe);
  else if(b.i===2530){
    // Full-height colour bands measured on the ends 2530_0 and _10.
    // The rear middle is light between the first and last red courses.
    const coral=[.735,.214,.242],slate=[.477,.508,.604];
    paint=[.778,.744,.712];
    stripe(0,L,0,2.16,b.series.basement);
    stripe(0,L,2.16,2.89,slate);
    if(i===0||i===8)stripe(0,L,2.89,H,coral);
    if(i===10||i===11){
      stripe(0,L,2.89,i===10?8.21:5.21,coral);
      stripe(0,L,27.56,H,coral);
      stripe(i===10?0:18.28,i===10?3.74:21.92,2.89,H,coral);
      if(i===11)stripe(0,3.92,5.21,8.21,coral);
    }
    if(i===1){
      stripe(0,4.58,2.89,5.21,coral);
      stripe(0,4.58,10.69,22.07,coral);
      stripe(0,4.58,27.56,H,coral);
      stripe(8.42,L,2.89,H,slate);
    }
    if(i===5)stripe(0,4.03,2.89,H,slate);
  }else if(b.i===3818){
    const peach=[.78,.451,.375];
    paint=[.744,.652,.558];
    stripe(0,L,0,2.25,clay);
    if(i===0)stripe(8.43,L,2.25,H,peach);
    if(i===4)stripe(0,3.74,2.25,H,peach);
    if(i===9||i===15)stripe(0,6.11,5.70,H-2.67,peach);
  }else if(b.i===1052){
    paint=[.581,.442,.34];
    stripe(0,L,0,1.63,stone);
    for(const q of source.filter(q=>q.row===1&&!q.balcony)){
      stripe(q.l-.03,q.r+.03,1.64,H-1.58,[.537,.174,.134]);
    }
  }else if(b.i===2587&&i===22){
    bays=[...source];
    stripe(0,L,0,2.66,ash);
    for(const x of [8.98,26.98]){
      stripe(x-1.61,x+1.61,2.66,H,[.209,.225,.245]);
      for(let j=1;j<6;j++){
        const y=b.series.sill+b.series.pitch*j;
        bays.push(opening(x,2.63,y-.19,y+1.53,7+x,j));
      }
    }
    for(let y=2.73;y<H;y+=2.77)stripe(0,L,y,y+.18,cream);
  }else if(b.i===4481&&(i===1||i===0)){
    stripe(0,L,0,1.36,ash);
    stripe(0,L,1.35,1.74,grass);
    stripe(0,L,H-1.33,H,ash);
    stripe(0,L,3.64,4.12,ash);
    if(i===1){
      stripe(15.32,17.42,1.74,H,ash);
      bays=source.filter(q=>q.kind!=='entrance');
      bays.push(opening(16.34,1.44,3.65,5.01,6,0),opening(16.34,1.44,6.76,8.12,6,1));
    }else bays=source.filter(q=>q.row>0||q.axis===1);
  }else if(b.i===2374&&i===1){
    paint=[.699,.681,.608];
    stripe(0,L,0,4.11,ash);
    bays=source.map(q=>({...q,b:q.b-.15,t:Math.min(q.t+.19,H-.22)}));
    for(let k=0;k<20;k++){
      const x=1.26+1.8*k;
      if(Math.abs(x-5.69)>1.67)bays.push(opening(x,1.43,1.23,3.46,k,-1));
      stripe(x-.87,x-.75,3.64,H,chalk);
    }
    for(let y=3.82;y<H;y+=3.24)stripe(0,L,y,y+.23,chalk);
  }else if(b.i===2794){
    paint=[.637,.416,.182];
    stripe(0,L,0,3.27,cocoa);
    for(let y=3.27;y<H;y+=3.20)stripe(0,L,y,y+.16,cream);
    // Keep the doorway. Only two street-side ground lights are exposed.
    if(i===0)bays=source.filter(c=>c.kind==='entrance'||c.row>0||c.axis>=13);
    if(i===2)bays=source.filter(c=>c.kind==='entrance'||c.row>0);
  }else if(b.i===5065&&i===1){
    // Broad glazing below two narrow strips of closely spaced cells.
    // The recessed entrance separates the two groups of ground panels.
    paint=[.569,.489,.391];
    bays=[];
    const x=27.46;
    for(const [j,[u]] of b.series.edges[1].windows.entries()){
      for(let k=0;k<3;k++)bays.push(opening(u,1.19,7.14+3.12*k,9.24+3.12*k,j,k+1));
    }
    for(const [a,d,n] of [[3.71,24.75,9],[30.18,L-.36,5]]){
      const pitch=(d-a)/n;
      for(let j=0;j<n;j++)bays.push(opening(a+pitch*(j+.5),pitch-.14,2.48,5.95,j,0));
    }
    stripe(x-2.67,x+2.67,.36,H,ash);
    for(let k=0;k<4;k++)stripe(0,L,6.26+k*3.12,6.51+k*3.12,chalk);
  }else return;
  return {paint,bays};
}

// The three upper rows of loggias have clear returns 1.1–1.35 m
// behind the wall on SRF1 3_-5. Keep the two ground panels below
// the loggias solid. No stair count can be read under the glass.
function gorkeho121(i,source,L,H,stripe){
  const orange=[.807,.431,.204],yellow=[.865,.603,.236],white=[.791,.79,.78];
  const paint=[5,6,7,8,9].includes(i)?white:[2,12,14].includes(i)?orange:yellow;
  stripe(0,L,0,.68,[.489,.335,.291]);
  if(i===7){
    const bays=source.filter(c=>c.row>0).map(c=>{
      const y=4.05+2.69*(c.row-1);
      return {...c,b:y,t:y+2.65,skol60:true,panes:2,asymmetric:true,
        transom:true,transomHeight:.78,upperTransom:1.66};
    });
    for(const x of [.54,2.76])bays.push({...opening(x,.69,.46,2.23,-1,-1),
      skol60:true,panes:1,transom:true,transomHeight:.82});
    bays.push({...opening(1.65,2.91,2.49,3.25,-2,-1),skol60:true,panes:3});
    return {paint,bays};
  }
  const bays=[];
  for(const c of source){
    const rear=i===13;
    if(!c.row&&(i===5||i===9||rear&&c.axis>=6&&c.axis<=8))continue;
    if(c.balcony){
      const x=(c.l+c.r)/2,y=3.90+2.84*(c.row-1);
      const w=rear?3.29:3.37;
      bays.push({...c,l:x-w/2,r:x+w/2,b:y,t:y+2.57,deck:w+.03,
        skol60:true,panes:3,reach:.14,recess:rear?1.27:1.15,
        paint:[.55,.508,.47],panel:rear?[.39,.404,.421]:white,slabPaint:white});
    }else{
      bays.push({...c,skol60:true,panes:i===11?3:2});
    }
  }
  return {paint,bays};
}

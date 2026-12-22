import profiles from '../data/block-survey.json' with {type:'json'};

// J. Bodona, Rybárska and Rimavská. Heights are relative to the local
// pavement. SRF1 horizontal sections give 2.8 m between rows and 3.6 m
// between centres. Eight- and five-storey variants share the same bay.
const sand=[.85,.674,.38], ochre=[.866,.466,.119], cherry=[.459,.094,.095];
const shell=[.79,.746,.688], blush=[.76,.50,.40], brick=[.578,.21,.124];
const taupe=[.352,.252,.237], rose=[.748,.567,.509], grey=[.655,.66,.68];
const rows={
  915:{rim:27.18,cap:29.35,sill:2.08,cores:[29,33,37,43,47],ends:[1,26],
    front:[0,27,31,35,39,41,45],wall:sand,accent:cherry,skirt:[.64,.405,.206]},
  916:{low:true,rim:18.58,cap:20.43,sill:1.75,cores:[8,12,18,22,26],ends:[0,5],
    front:[6,10,14,16,20,24,28],wall:grey,accent:rose,skirt:taupe},
  918:{rim:27.12,cap:29.16,sill:1.93,cores:[30,34,40,44,48],ends:[1,3,27],
    front:[0,28,32,36,38,42,46],wall:shell,accent:blush,skirt:taupe},
  921:{rim:26.41,cap:28.84,sill:1.58,cores:[39,43,49,53,59,63,67],ends:[1,36],
    front:[0,37,41,45,47,51,55,57,61,65],wall:shell,accent:ochre,skirt:taupe},
  922:{low:true,rim:19.19,cap:23.33,sill:1.96,cores:[2,8,14,18,22],ends:[25,49],
    front:[0,4,10,12,16,20,24],wall:[.813,.787,.752],accent:brick,skirt:[.43,.144,.085]},
  4055:{rim:27.45,cap:29.88,sill:2.02,cores:[3,8,12,16,20,25],ends:[0,29],
    front:[1,6,10,14,18,23,28],wall:[.846,.682,.437],accent:blush,skirt:taupe}
};

// The 916 rear wall has no offsets for the individual loggias. Index its
// visible stacks from the end of the run (increasing wall distance).
function bays(id,i,L,front) {
  if(id===922&&i===48)return {windows:[[1.99,2.07],[5.59,2.16]],balconies:[1]};
  const measured=profiles[id+'_'+i];
  if(measured)return {windows:measured.windows,balconies:measured.balconies};
  const n=Math.max(1,Math.round(L/3.6)),windows=[],balconies=[];
  const loggias=id===916 ? ({1:[0,4,5,9,13],3:[0],4:[2,6]}[i]??[]) :
    n===4?[1,2]:n===3?[1]:n===2?[i===26?0:1]:[];
  for(let k=0;k<n;k++){
    const deck=!front&&loggias.includes(k);
    if(deck)balconies.push(k);
    windows.push([L/2+(k-(n-1)/2)*3.58,deck?2.16:2.08]);
  }
  return {windows,balconies};
}

export function prepareBodonaRows(models){
  for(const b of models){
    const t=rows[b.i];
    if(!t)continue;
    b.h=t.rim-.42;
    b.rf={m:'flat'};
    b.w='svCinziak';
    b.r='roofBitumen';
    b.calibrated=false;
    b.estimate={source:'scan',h:b.h};
    delete b.rise;
    delete b.surveyRidge;
    const series=b.series={family:'J. Bodona a Rybárska',floors:t.low?5:8,pitch:2.8,sill:t.sill+2.8,
      edges:{},tint:{},rooms:[],entrances:[],rearEntrances:[],loggia:t.accent,basement:t.skirt};
    const isBodonaBlock=b.i===915||b.i===918||b.i===921;
    for(const [i,[x,z]] of b.p.entries()){
      const [u,v]=b.p[(i+1)%b.p.length],L=Math.hypot(u-x,v-z);
      const front=t.front.includes(i),end=t.ends.includes(i);
      series.tint[i]=(!front&&!end&&L<4.4)?t.accent:t.wall;
      series.edges[i]={windows:[],balconies:[]};
      if(end || L<2.6 || t.cores.includes(i) || (b.f?.[i]&1))continue;
      if(!front && i>=t.front[1] && b.i!==922 && b.i!==4055)continue;
      if(!front && b.i===4055 && i!==30)continue;
      if(!front && b.i===922 && i<25)continue;
      const ref=bays(b.i,i,L,front);
      // Narrow groups at the raised basement, e.g. 915_31, 916_10,
      // 918_32, 921_45, 922_35. A separate service level, with no decks.
      const isRearEntry = isBodonaBlock && !front && (
        b.i === 921 ? [4, 8, 12, 18, 22, 28, 32].includes(i) : L <= 5.4
      );
      if (isRearEntry) {
        if (b.i === 921 && i === 32 && b.p.length > 34) {
          const L33 = Math.hypot(b.p[34][0] - b.p[33][0], b.p[34][1] - b.p[33][1]);
          series.rearEntrances.push({ edge: 32, u: (L + L33) * 0.5, span: L + L33 });
        } else {
          series.rearEntrances.push({ edge: i, u: L * 0.5 });
        }
      }
      const cellar=[];
      if(!isRearEntry){
        for(const [j,[c]] of ref.windows.entries()){
          // 916_6, _10, _14, _16 and _28 have two 46 cm wide
          // vents per 3.58 m bay. Keep the same pitch behind the trees.
          const paired=front&&b.i===916;
          const count=front&&!paired?3:2;
          for(let k=0;k<count;k++){
            const a=c+(k-(count-1)/2)*(paired?1.79:.79);
            if(a>.47&&a<L-.47)cellar.push(a);
          }
        }
        // Short return 916_14 only has three vents centred on the
        // partial bay (photo 916_14). Do not clip both outer ones.
        if(b.i===916&&i===14)cellar.splice(0,cellar.length,L/2-1.79,L/2,L/2+1.79);
      }
      series.edges[i]={...ref,cellar};
    }
    if(b.i===915 && b.p.length>5){
      const L4=Math.hypot(b.p[5][0]-b.p[4][0],b.p[5][1]-b.p[4][1]);
      const L5=Math.hypot(b.p[6][0]-b.p[5][0],b.p[6][1]-b.p[5][1]);
      series.rearEntrances.unshift({edge:4,u:(L4+L5)*0.5,span:L4+L5});
    }
    for(const i of t.cores) {
      // Some shaft faces on 4055 are split into two map segments.
      const split=b.i===4055&&[3,20,25].includes(i);
      const [x,z]=b.p[i], [u,v]=b.p[(i+(split?2:1))%b.p.length];
      const width=Math.hypot(u-x,v-z),dx=(u-x)/width,dz=(v-z)/width;
      const door=split?Math.hypot(b.p[i+1][0]-x,b.p[i+1][1]-z)*.5:width*.5;
      series.entrances.push({edge:i,x:door,confirmed:true});
      const offset=b.i===922?6.81:b.i===916?7.04:7.25;
      const rise=b.i===918&&i<36?1.67:t.cap-t.rim;
      series.rooms.push({x:(x+u)/2+dz*offset,z:(z+v)/2-dx*offset,dx,dz,w:4.15,d:4.18,rise,
        aerial:b.i===915&&i===47?4.7:0});
    }
  }
}

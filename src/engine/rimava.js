// Rimava 1062 (two adjoining map rings), 1065 and the four towers
// 1058–1061. SRF1 returns are in the scene datum, while the building
// renderer uses a street datum that can vary even across a shared wall.
// Retain the registered footprint vertices and the original edge numbers.
const slabIds = new Set([2309, 2310, 2350]);
// The entrance pavement and the surface sampled by the game use
// different height references. Keep the measured height above the
// pavement, including the separate plant room. The approach is the
// entrance DEM level relative to b.yg + .14. Do not shift nearby slabs.
const coolBase=[.317,.371,.449];
const towers = {
  // Main parapet, plant room cap, east face, west faces, north / south.
  2314: {rim:29.77, cap:31.94, grade:-1.83, approach:.14, entry:2, plinth:coolBase, east:[6,10], west:[0,4], ends:[15,5]},
  2313: {rim:29.65, cap:31.64, grade:-2.00, approach:-.32, entry:6, plinth:[.244,.143,.122], east:[14], west:[4,8], ends:[3,13]},
  2315: {rim:29.73, cap:31.79, grade:-1.84, approach:-.04, entry:13, plinth:[.50,.109,.115], east:[4], west:[10,15], ends:[9,3]},
  2316: {rim:30.02, cap:32.05, grade:-1.68, approach:-.06, entry:4, plinth:[.355,.208,.207], east:[12], west:[2,6], ends:[0,11]}
};
const pale = [.76,.77,.74], cool = [.47,.54,.60];
const ochre = [.85,.38,.15];
const brick = [.48,.14,.12], amber = [.81,.51,.24];

function faceLength(b, i) {
  const [x,z]=b.p[i], [u,v]=b.p[(i+1)%b.p.length];
  return Math.hypot(u-x,v-z);
}

// Same units and direction as block-survey. Keep frame widths fixed and
// centre a bank of bays on the available panel rather than stretching them.
function bank(length, count, balconies=[], shift=0) {
  const step=Math.min(3.61,(length-2.7)/(count-1));
  const start=(length-(count-1)*step)*.5;
  const offset=Math.max(1.34-start,Math.min(start-1.34,shift));
  return {windows:Array.from({length:count},(_,j)=>[start+offset+j*step,2.2]),balconies};
}

function slab(b,series) {
  const orange=b.i===2350;
  series.floors=8;
  series.sill=(orange ? 1.15 : 1.18)-series.base;
  series.accent=orange ? ochre : cool;
  if(orange)series.loggia=ochre;
  // Returns on the front are a regular 3.61 m apart. Narrow sections
  // (2350_11 and _19) each omit one bay. The two middle loggias on the
  // rear are visible in 2310_58 and 2350_34. Keep party walls closed.
  const [front,back,first,last] = {
    2310:[[19,15,11,7,3,86,82,78,74],[21,28,34,40,46,52,58,64,71],21,71],
    2309:[[17,13,9,5],[20,26,30,3],20,3],
    2350:[[23,19,15,11,7,3,105,101,97,93,89,85,81],
          [25,30,34,38,42,46,51,56,61,66,70,75,79],25,79]
  }[b.i];
  series.entrances=[];
  for (const i of front) {
    const length=faceLength(b,i);
    const count=length>15 ? 4 : length>11 ? 3 : 2;
    const run=bank(length,count,[],-.14);
    series.edges[i]=run;
    // Keep an entry clear between the axes near each staircase.
    // These are estimated positions. Do not cut into the projecting cores.
    if(i!==front.at(-1)){
      const mid=Math.floor(count/2);
      const left=run.windows[mid-1],right=run.windows[mid];
      const width=Math.min(2.12,right[0]-left[0]-1.49);
      left[1]=right[1]=width;
      series.entrances.push({edge:i,x:(left[0]+right[0])/2});
    }
    series.tint[i]=pale;
  }
  for (const i of back) {
    const length=faceLength(b,i);
    const count=length>12 ? 4 : length>9 ? 3 : 2;
    const columns=i===first?[0]:i===last?[1]:count===4?[1,2]:[1];
    series.edges[i]=bank(length,count,columns,.11);
    series.tint[i]=pale;
  }
  if (orange) series.edges[80]={windows:[[7.6,2.17]],balconies:[]};
  // Window bands seen on 2310_11, 2310_15 vs the orange vertical
  // accents in the full-height 2350_3 and 2350_7 returns.
  if (!orange) series.rows=[[0,cool],[1,pale],[4,amber],[5,brick],[6,pale]];
  // A plant room is set back from each stair core. The 1062 sections
  // share a single roofline, pitch and floor elevations across the seam.
  const [dx,dz]=[Math.cos(35.4*Math.PI/180),Math.sin(35.4*Math.PI/180)];
  const u0=Math.min(...b.p.map(([x,z])=>x*dx+z*dz));
  const v0=Math.min(...b.p.map(([x,z])=>z*dx-x*dz));
  const axes={
    2310:[10,28,46,64,82,100,118,136],
    2309:[10,27.8,45.7],
    2350:[10,24.5,42.5,57,75,93,111,129,147,161.5,179.6,194]
  }[b.i];
  for(const u of axes) {
    const v=v0+6.6;
    series.rooms.push({x:(u0+u)*dx-v*dz,z:(u0+u)*dz+v*dx,
      dx,dz,w:4.03,d:3.64,rise:(orange?24.97:25.2)-series.rim});
  }
}

function tower(b,series,t) {
  // SRF1 puts a short flight and small service lights below ten
  // full residential rows. The cellar has no residential balcony.
  series.floors=10;
  series.sill=series.rim-27.57-series.base;
  series.basement=t.plinth;
  series.tower124=true;
  series.accent=({2314:amber,2313:brick,2315:[.54,.20,.27],2316:ochre})[b.i];
  // Measure from the main wall, not the ends of the projecting bays.
  // 1061/7 is split at the stair return. 1059/3 has a cadastral
  // subdivision through the northern half of the west wall.
  const [north,south]=t.west;
  series.edges[north]={windows:[[6.19,2.05]],balconies:[0]};
  if(b.i===2315) series.edges[11]={windows:[[1.24,1.37]],balconies:[]};
  else series.edges[north].windows.push([10.1,1.37]);
  series.edges[south]={windows:[[1.99,1.37],[5.76,2.1],[9.63,1.39]],balconies:[1]};
  const east=[[5.9,2.16],[9.58,1.45],[13,1.51],[16.6,1.45],[20.15,2.16],[24.11,1.4]];
  if (t.east.length===1) {
    series.edges[t.east[0]]={windows:east,balconies:[0,4]};
  } else {
    series.edges[t.east[0]]={windows:east.slice(0,2),balconies:[0]};
    series.edges[t.east[1]]={windows:east.slice(3).map(([x,w])=>[x-15.15,w]),balconies:[1]};
  }
  series.edges[t.ends[0]]={windows:[[1.07,1.4],[4.48,1.4]],balconies:[]};
  const pad=b.i===2314 ? 4.77 : 0;
  series.edges[t.ends[1]]={windows:[[1.5+pad,1.4],[4.96+pad,1.4]],balconies:[]};
  // Paint references 2314_5, 2313_3, 2315_9 and 2316_11.
  const body={
    2314:[.87,.74,.47],2313:[.62,.36,.25],2315:[.69,.75,.53],2316:[.85,.56,.27]
  }[b.i];
  series.loggia=series.accent;
  for (const [edge,profile] of Object.entries(series.edges))
    if(profile.windows.length)series.tint[edge]=body;
  // The atlas resolves only these particular service windows.
  // Trees obscure 1060/5. Its plinth stays solid until photographed.
  const vents={
    2314:{0:[10.01,10.88],4:[1.71,2.63,5.91,9.79]},
    2315:{10:[2.78,6.43,9.18],11:[1.03]},
    2316:{2:[2.83,6.53,9.78,10.66],6:[1.61,2.43,5.52,9.34]}
  }[b.i];
  series.serviceBand=[series.sill-2.25,series.sill-1.73];
  for(const [i,edge] of Object.entries(series.edges))edge.cellar=vents?.[i]??[];
  series.entrances=[{edge:t.entry,x:faceLength(b,t.entry)/2,confirmed:true}];
  const xmax=Math.max(...b.p.map(p=>p[0])),zmin=Math.min(...b.p.map(p=>p[1]));
  series.rooms.push({x:xmax-3.98,z:zmin+(b.i===2314?12.58:13.39),
    dx:0,dz:1,w:9.19,d:4.36,rise:t.cap-t.rim});
}

// Keep only visible courses on the registered end walls. The obscured
// elevations retain the original building tint.
export function rimavaTowerWall(b,i,bays,L,H,stripe){
  const t=towers[b.i];
  if(!t||!b.series?.tower124)return;
  const cut=b.series.sill-1.11;
  stripe(0,L,0,cut,t.plinth);
  const approach=Math.abs(i-t.entry)<=1;
  let paint=b.series.tint[i];
  if(b.i===2314){
    const coral=[.708,.243,.141];
    if(approach)paint=coral;
    if(i===8&&b.ends144){
      // The centre of each horizontal recess falls between the
      // dwelling rows. Its height is measured from the pavement
      // beside the entrance in the same pass, not the DEM datum.
      bays=bays.map(c=>{
        const low=3.12+2.819*c.row;
        return {...c,b:low,t:low+1.36,skol60:true,panes:3};
      });
    }
    if(i===4)stripe(0,3.98,cut,H,coral);
    if(i===0)stripe(L-3.8,L,cut,H,coral);
    if(i===5||i===15){
      const offset=i===5?4.77:0;
      stripe(offset,offset+3.01,cut+2.8,cut+5.6,coral);
    }
  }else if(b.i===2315){
    const green=[.57,.69,.403],berry=[.70,.226,.35],cream=[.839,.777,.673];
    if(i===9||i===3||i===10||i===11||approach){
      paint=cream;
      // 2315_3, _9 and _13. Repeat the two-row paint module where
      // the end walls and stair strip show the same alternating bands.
      for(let j=0;j<10;j++){
        const y=cut+j*2.8;
        if(!(j%2))stripe(0,L,y,y+1.86,green);
        if(approach||i===9||i===3){
          const x=i===9?2.16:i===3?2.44:1.75;
          const left=j%2?x:0;
          stripe(left,Math.min(L,left+(j%2?1.84:.85)),y,y+2.8,berry);
        }
      }
    }
  }else if(b.i===2316){
    if(approach)paint=[.628,.235,.237];
    if(i===2)stripe(0,4.32,cut,H,[.77,.713,.616]);
    if(i===11)stripe(6.48,L,cut,H,[.77,.713,.616]);
  }else if(b.i===2313&&i===3){
    stripe(0,L,cut+2.8,cut+5.6,[.289,.149,.158]);
    stripe(1.81,3.61,cut,cut+2.8,[.401,.2,.166]);
  }
  return {paint,bays};
}

export function prepareRimava(models) {
  for(const b of models) {
    const t=towers[b.i];
    if(!t && !slabIds.has(b.i))continue;
    const base=b.yg+.14;
    const rim=t?base+t.approach+t.rim-t.grade:23.66;
    b.rf={m:'flat'};
    b.r='roofBitumen';
    delete b.rise;
    delete b.surveyRidge;
    b.h=rim-base-.42;
    b.estimate={h:b.h,source:'scan'};
    b.calibrated=false;
    const series=b.series={family:'Sídlisko Rimava',pitch:2.8,base,rim,rooms:[],edges:{},tint:{}};
    for(let i=0;i<b.p.length;i++)series.edges[i]={windows:[],balconies:[]};
    if(t) tower(b,series,t);
    else slab(b,series);
    for(let i=0;i<b.p.length;i++) series.tint[i]??=series.accent;
  }
}

// Emit boxes in the building's plan frame, using the same materials
// and vertex-colour convention in the WebGL and Blender builders.
function box(builder,room,u,v,low,high,w,d,key,color) {
  const {x,z,dx,dz}=room;
  const point=(a,c,y)=>[x+(u+a)*dx-(v+c)*dz,y,z+(u+a)*dz+(v+c)*dx];
  const ring=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]];
  const normals=[[dz,0,-dx],[dx,0,dz],[-dz,0,dx],[-dx,0,-dz]];
  const lo=ring.map(([a,c])=>point(a,c,low));
  const hi=ring.map(([a,c])=>point(a,c,high));
  const quad=(p,q,r,s,n,width,height)=>builder.addQuad(key,p,q,r,s,
    [0,0],[width/4,0],[width/4,height/4],[0,height/4],n,color);
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    quad(lo[i],lo[j],hi[j],hi[i],normals[i],i%2?d:w,high-low);
  }
  quad(...hi,[0,1,0],w,d);
  quad(...lo,[0,-1,0],w,d);
}

export {box as roofBox};

export function renderRimava(b,builder,base) {
  if(!b.series?.rooms)return;
  for(const room of b.series.rooms) {
    const {w,d,rise}=room;
    const roof=base+b.h+.08, top=base+b.h+.42+rise;
    box(builder,room,0,0,roof-.045,top-.12,w,d,'plasterClean',pale);
    box(builder,room,0,0,top-.14,top,w+.2,d+.2,'anthraciteMetal');
    // Isolated clusters above 1058/1 and 1060/5 sit over the plant
    // room. They are narrow antenna structures, not extra storeys.
    if(b.i===2316 || b.i===2313 || room.aerial) {
      const height=room.aerial??(b.i===2316?6.7:4.75);
      const along=room.aerial?0:b.i===2316?-1.45:-3.24;
      box(builder,room,along,0,top-.06,top+height,.14,.14,'anthraciteMetal');
      box(builder,room,along,0,top+height-1.55,top+height-1.45,1.53,.1,'anthraciteMetal');
      for(const sign of [-1,1]){
        box(builder,room,along+.68*sign,0,top+height-2.25,top+height-.61,.22,.33,'plasterClean',pale);
      }
    }
  }
}

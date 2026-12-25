import {planStairs,stairGrid,landingSlot,surveyedEntries,residentEntries} from './blockStairs.js';
import {westBays} from './westBays.js';
import {serviceWindows} from './westFloors.js';
import {blindEdges,landingGrid} from './blockFootprint.js';
import profiles from '../data/block-survey.json' with {type:'json'};
import survey from '../data/opening-survey.json' with {type:'json'};
import fitted from '../data/fitted-openings.json' with {type:'json'};

// Establish the horizontal axes once for the WHOLE elevation. Vertically
// truncated LiDAR and panoramas can otherwise add a second, incompatible
// grid at the top. All dimensions below are in metres from the wall origin.
const cache=new WeakMap();
const median=a=>a.slice().sort((x,y)=>x-y)[a.length>>1];
const close=(a,b,tol)=>Math.abs(a-b)<tol;
const surveyedFloors={
  602:8,603:5,604:5,607:6,2201:5,2203:5,2381:4,2384:4,2542:6,
  3328:5,3331:5,3334:5,
  4529:5
};
const families=[
  ['Rožňavská · 70 m',[3328,3331,3334]],
  ['Rožňavská · 52 m',[3329,3332,3333,3335]],
  ['Rožňavská · 57 m',[3323,3325,3327]],
  ['Radový dom so schodiskovými výstupkami',[601,602,603,604,2201,2203,2381,2384,2542]],
  ['Školská',[2597,2598,2603,2613,2616,2629]],
  ['Družstevná',[2483,2484,2486,2487]],
  ['Sídlisko Rimava',[2309,2310,2350]],
  ['Novomeského a Ušiaka',[928,933]],
  ['J. Bodona',[915,918,921]],
];
const familiesByID=new Map(families.flatMap(([label,ids])=>ids.map(id=>[id,label])));
function observations(key,L){
  const axes=[];
  for(const [a,b,c,d] of fitted[key]??survey[key]??[]){
    const w=(c-a)*L,x=(a+c)*L*.5,y=(b+d)*.5;
    if(w<.48||w>3.1||d-b<.022||a*L<.12||(1-c)*L<.12)continue;
    let group=axes.find(g=>close(g.center,x,Math.min(.46,w*.38)));
    if(!group)axes.push(group={center:x,levels:[],xs:[],widths:[]});
    if(group.levels.some(v=>Math.abs(v-y)<(d-b)*.42))continue;
    group.xs.push(x);group.widths.push(w);group.levels.push(y);
    group.center=median(group.xs);
  }
  return axes;
}

// A measured grid may be reused on another identical bay of the same
// building or matching block type. Require the same exposure and width.
function model(b) {
  const prior=cache.get(b);
  if(prior?.height===b.h && prior.p===b.p)return prior;
  const blind=blindEdges(b.blockHeight ? {...b,h:b.blockHeight} : b);
  const edges=b.p.map(([x,z],i)=>{
    const [ex,ez]=b.p[(i+1)%b.p.length],len=Math.hypot(ex-x,ez-z);
    const key=b.i+'_'+i;
    return {i,len,tx:(ex-x)/len,tz:(ez-z)/len,ref:b.series?.edges?.[i]??landingGrid(b.i,i)??stairGrid(b.i,i,len)??westBays(b.i,i,len)??profiles[key],
      axes:observations(key,len),blind:blind.has(i),party:!!(b.f?.[i]&1)};
  });
  const axis=edges.reduce((a,e)=>e.len>a.len?e:a);
  let min=Infinity,max=-Infinity,xmin=Infinity,xmax=-Infinity;
  for(const [x,z] of b.p) {
    const y=x*axis.tz-z*axis.tx,u=x*axis.tx+z*axis.tz;
    min=Math.min(min,y);max=Math.max(max,y);xmin=Math.min(xmin,u);xmax=Math.max(xmax,u);
  }
  const span=xmax-xmin,slab=span>1.82*(max-min);
  for(const e of edges){
    e.direction=e.tx*axis.tx+e.tz*axis.tz;
    e.side=Math.abs(e.direction)>.84?Math.sign(e.direction):0;
    e.end=slab&&Math.abs(e.direction)<.35;
  }
  const measured=edges.find(e=>e.ref?.floors)?.ref;
  const series=b.series;
  const requested=series?.floors??measured?.floors??surveyedFloors[b.i];
  const available=b.h-(series?.basement?series.sill-1:(series?.raisedPlinth??0));
  const floors=requested&&available/requested>2.42&&available/requested<4.2 ? requested :
    Math.max(1,Math.round((b.h-.75)/2.91));
  const module=series?.floors===floors ? series : null;
  const typical=module?.sill??([2234,2236,2311].includes(b.i)&&b.h>=30?3.08:null);
  const pitch=module?.pitch && typical+(floors-1)*module.pitch+1.71<=b.h
    ? module.pitch : Math.min(3.12,(b.h-(typical?Math.max(0,typical-.82):.44))/floors);
  const headroom=Math.min(2.2,Math.max(1.65,pitch*.68));
  const height=Math.min(1.53,pitch*.52);
  const reserved=module ? height+.42 : headroom;
  const sill=Math.max(.56,Math.min(typical??Infinity,b.h-(floors-1)*pitch-reserved));
  const basement=module?.basement && sill>3.3 ? {cut:sill-1.57,head:sill-2.02,color:module.basement} : null;
  const info={height:b.h,p:b.p,edges,slab,floors,pitch,sill,basement,windowHeight:height,
    family:series?.family??familiesByID.get(b.i)??(b.h>30?'Vežový dom':slab?'Radový bytový dom':'Bytový dom')};
  cache.set(b,info);
  return info;
}
export function blockInfo(b){return model(b);}

// Report the same count in the audit and the editable Blender object.
// Profiles elsewhere in town have no separate service level annotation.
export function residentialStoreys(b){
  if(b.series?.approach147)return model(b).floors;
  if(!b.series?.basement)return;
  const info=model(b);
  if(info.basement)return info.floors;
}

function canonical(b,e,info) {
  // Opposite faces of the same block can be radically different.
  // Never transfer the daylight side to the stair/lift side.
  if(e.ref?.windows) return e.ref;
  if(e.blind||e.party||e.len<2.32)return {windows:[]};
  const {edges}=info;
  const similar=edges.filter(q=>q!==e&&!q.blind&&!q.party&&q.side===e.side&&
    e.tx*q.tx+e.tz*q.tz>.969&&Math.abs(q.len-e.len)<Math.min(.85,e.len*.065));
  const matches=[e,...similar].sort((a,b)=>b.axes.length-a.axes.length);
  const paired=similar.find(v=>v.ref?.windows?.length&&!v.ref.landing);
  if(paired && e.axes.length<2)return {...paired.ref,windows:paired.ref.windows.map(([x,w])=>[x*e.len/paired.len,w])};
  // Window centres seen on two or more storeys outrank isolated returns.
  const source=matches.find(q=>q.axes.filter(a=>a.levels.length>1).length>=Math.max(1,q.len/6))||e;
  const repeated=source.axes.filter(g=>g.levels.length>=2).map(g=>[g.center*e.len/source.len,median(g.widths)]);
  if(repeated.length>=Math.max(1,Math.floor(e.len/5.6)) && e.len<34)
    return {windows:repeated.sort((a,b)=>a[0]-b[0]),measured:true};
  if(e.end && !e.axes.length) return {windows:[]};
  if(e.len<3.65&&!repeated.length&&!e.axes.length)return {windows:[]};
  const count=Math.max(1,Math.round(e.len/3.25)),step=e.len/count;
  const windows=Array.from({length:count},(_,j)=>[(j+.5)*step,Math.min(1.66,step-.65)]);
  // Snap a supported slot only if the resulting row stays ordered.
  for(const [x,w] of repeated) {
    const j=Math.floor(x/step);
    if(windows[j]&&Math.abs(windows[j][0]-x)<step*.26&&w<step-.77)windows[j]=[x,w];
  }
  return {windows};
}

// Sections of the same series have repeated paired loggias. These patterns
// come from the scans of Rožňavská 857/14 and Jánošíkova 1574/4–14.
function panelSection(b,e,info) {
  if(e.ref?.windows || e.blind || e.party)return;
  const L=e.len;
  if([3328,3331,3334].includes(b.i)&&L>10&&e.side){
    if(L>65) {
      const axes=[],balconies=[];
      for(let j=0;j<3;j++){
        for(const [k,x] of [2.4,5.61,8.94,14.18,17.4,20.5].entries()){
          if(k===1||k===4)balconies.push(axes.length);
          axes.push([(j+x/23.1)*L/3,k===1||k===4?2.12:1.55]);
        }
      }
      return {windows:axes,balconies};
    }
    const bays=L>15?[.13,.305,.50,.695,.87]:[.20,.50,.8];
    const balconies=L>15?[1,3]:[1];
    return {windows:bays.map((f,j)=>[f*L,balconies.includes(j)?2.16:1.52]),balconies};
  }
  if([2201,2203,602,603,604,607,2381,2384,2542].includes(b.i)&&L>=6.15&&L<15&&e.side){
    const paired=L>=10;
    const slots=paired?[.133,.372,.628,.867]:[.25,.75];
    const balconies=paired?[0,3]:[edgesMate(info,e.i)?1:0];
    return {windows:slots.map((f,j)=>[L*f,balconies.includes(j)?1.94:1.57]),balconies};
  }
  // Sídlisko Rimava 1063/35–45 (#1276, #1277): atlas frames 1276_0/1/5/9/21 and
  // 1277_0/8/15 show wide 2.20 m horizontal apartment windows at ~3.60 m centres
  // across every main elevation rather than narrow 1.66 m fallback squares.
  if([1276,1277].includes(b.i)&&L>=6.2&&e.side){
    const count=Math.max(2,Math.round(L/3.6));
    const step=L/count;
    const w=Math.min(2.22,step-.72);
    return {windows:Array.from({length:count},(_,j)=>[(j+.5)*step,w]),balconies:[]};
  }
}
function edgesMate(info,i){
  return info.edges[(i+1)%info.edges.length].len<1.6;
}

export function apartmentLayout(b,edge,groundAt) {
  const info=model(b),e=info.edges[edge],L=e.len;
  if(e.blind||e.party||L<1.2||b.h<2.1)return [];
  const ref=panelSection(b,e,info)??canonical(b,e,info);
  const columns=[];
  for(const [j,[x,w]] of ref.windows.entries()){
    if(!Number.isFinite(x+w)||x<.49||x>L-.49)continue;
    const width=Math.min(w,2*(Math.min(x,L-x)-.17));
    if(width<.52||columns.some(c=>Math.abs(x-c.x)<(width+c.width)/2+.13))continue;
    columns.push({x,width,j});
  }
  columns.sort((a,b)=>a.x-b.x);
  const cells=[];
  if(info.basement){
    const [low,head]=b.series.serviceBand??[info.basement.head-1.10,info.basement.head];
    for(const [i,[x,w]] of serviceWindows(b,edge,ref,columns).entries()){
      if(low<Math.max(.41,groundAt(x)+.10))continue;
      cells.push({l:x-w/2,r:x+w/2,b:low,t:head,kind:'window',source:'block',
        row:-1,axis:-1-i,balcony:false,deck:0,cellar:true});
    }
  }
  for(const [k,{x,width,j}] of columns.entries()){
    const requested=ref.balconies?.includes(j);
    const room=Math.min(x,L-x,(x-(columns[k-1]?.x??-Infinity))*.5,((columns[k+1]?.x??Infinity)-x)*.5);
    const deck=Math.min(2*room-.17,Math.max(2.45,width+.68));
    const balcony=deck>=1.82&&width>.91&&(requested??false);
    const bottom=groundAt(x);
    for(let row=0;row<info.floors;row++){
      const sill=info.sill+info.pitch*row,head=sill+info.windowHeight;
      const threshold=sill-Math.min(.83,info.pitch-.24-info.windowHeight);
      const hasDeck=balcony && threshold>bottom+1.12 && threshold>.52;
      if(sill<Math.max(.41,bottom+.10)||head>b.h-.16)continue;
      cells.push({l:x-width*.5,r:x+width*.5,b:hasDeck?threshold:sill,t:head,
        source:ref.measured||e.ref?'survey':'block',
        kind:row===0 && (landingSlot(b.i,edge,x)||e.ref?.entryAxes?.includes(j))?'entrance':'window',row,axis:k,balcony:hasDeck,deck});
    }
  }
  return cells;
}

// Reserve an entrance between columns. If the preferred wall has no
// clearance, try another exposed wall rather than deleting a window or
// punching a hole in a lift core. Door locations without photos are estimates.
export function blockEntrance(b,preferred,terrain,portal) {
  const info=model(b);
  const known=surveyedEntries(b,info.edges)??b.series?.entrances??(b.series?.entrance?[b.series.entrance]:[]);
  const free=(d,x)=>{
    const e=info.edges[d.edge],[px,pz]=b.p[e.i],ground=u=>terrain(px+e.tx*u,pz+e.tz*u),y=ground(x);
    return x>.8&&x<(d.span??e.len)-.8&&b.h-y>2.35&&
      apartmentLayout(b,e.i,ground).every(c=>c.kind==='entrance'||c.b>=y+2.38||c.r<x-.9||c.l>x+.9);
  };
  // The drawn window grid can be half a bay off. Take the closest free pier.
  const resident=residentEntries(b,info.edges).flatMap(d=>{
    for(let s=0;s<4;s+=.1)for(const x of [d.x+s,d.x-s])if(free(d,x))return [{...d,x}];
    return [];
  });
  const located=resident.length?[...known,...resident]:known;
  const valid=located.filter(d=>{
    const e=info.edges[d.edge];
    if(!e||e.party||portal?.limits(e.i)||d.x<.71||d.x>(d.span??e.len)-.71)return false;
    if((e.blind||e.ref?.windows?.length===0)&&!d.confirmed)return false;
    const [x,z]=b.p[e.i];
    const ground=u=>terrain(x+e.tx*u,z+e.tz*u);
    const y=ground(d.x);
    return b.h-y>2.35 && apartmentLayout(b,e.i,ground).every(c=>c.kind==='entrance' || c.b>=y+2.38 || c.r<d.x-.71 || c.l>d.x+.71);
  });
  if(valid.length){
    const stairs=valid.map(d=>{
      const e=info.edges[d.edge],[x,z]=b.p[e.i];
      const cells=apartmentLayout(b,e.i,u=>terrain(x+e.tx*u,z+e.tz*u));
      return planStairs(b,e,d.x,cells.filter(c=>c.kind!=='entrance'),terrain,d.span);
    });
    return {...valid[0],positions:valid,stairs};
  }
  let best=null;
  for(const e of info.edges) {
    if(e.party||e.blind||e.len<2.4||e.ref?.noDoor||e.ref?.landing||e.ref?.windows?.length===0||portal?.limits(e.i))continue;
    const [x,z]=b.p[e.i];
    const ground=u=>terrain(x+e.tx*u,z+e.tz*u);
    const cells=apartmentLayout(b,e.i,ground);
    const low=cells.filter(c=>c.cellar||c.row===0).sort((a,b)=>a.l-b.l);
    const gaps=new Set([e.len/2]);
    for(const [j,c] of low.entries()){
      gaps.add(((low[j-1]?.r??0)+c.l)*.5);
      if(j===low.length-1)gaps.add((e.len+c.r)*.5);
    }
    for (const u of gaps) {
      const y=ground(u);
      if(u<.72||u>e.len-.72||b.h-y<2.35)continue;
      if(cells.some(c=>c.b<y+2.38 && c.r>u-.71 && c.l<u+.71))continue;
      const score=(preferred===e.i?10:0)+(b.f?.[e.i]&2?6:0)+(e.side?3:0)+
        (cells.length?2:0)-Math.abs(u/e.len-.5);
      if(!best||score>best.score)best={edge:e.i,x:u,score};
    }
  }
  return best;
}

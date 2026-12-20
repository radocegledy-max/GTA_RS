import {band as walls,cap as top} from './sobotkaUtilities.js';

// GKÚ Bratislava, NLC. Match Ortofoto_hres and Ortofoto_2cyklus
// to the same ground controls. The original, unchanged rings are used
// in the register. A separate footprint drives geometry AND collision
// where evidence conflicts with the registered edge. Heights are proxies.
export const industrialSites106={
  26:{c:'commercial',h:.76,flag:'open_basin',render:basin,
    evidence:'C 895/21 · otvorená obdĺžniková nádrž. Výška obruby a úroveň hladiny sú odhadnuté.',
    ring:[[-658.4,1307.4],[-665.9,1294],[-682.3,1303.3],[-674.8,1316.6]]},
  4134:{h:.45,flag:'open_basin',render:basin,
    evidence:'C 2903/144 · na oboch snímkach leží nádrž približne päť metrov západne od parcely. Výška obruby je odhadnutá.',
    ring:[[-1415,-1016.1],[-1414.8,-996.6],[-1401.3,-996.7],[-1401.4,-1016.2]],
    visible:[[-1419.2,-1018.6],[-1420,-999.5],[-1406.4,-998.9],[-1405.6,-1018]]},
  4138:{h:.59,flag:'open_basin',render:basin,
    evidence:'C 2780/20 · kruhová nádrž s mostíkom na juhu. Obsah, výška a rozmery mostíka nie sú potvrdené.',
    ring:[[-1443.9,-907],[-1444.7,-906.4],[-1444.6,-908.6],[-1443.2,-908.5],[-1442.9,-912.3],[-1446.2,-912.7],[-1446.3,-911.4],[-1448.6,-911.5],[-1448.6,-908.8],[-1445.4,-908.7],[-1445.6,-905.7],[-1447.7,-904.1],[-1447.7,-899.1],[-1444.4,-896.1],[-1442.6,-896.1],[-1442.7,-894.9],[-1441.5,-894.9],[-1441.5,-896.2],[-1440.2,-896.3],[-1436.5,-899.3],[-1436.5,-904.2],[-1440.1,-907.2],[-1441.5,-907.2],[-1441.4,-908.5],[-1442.6,-908.4],[-1442.6,-907]]},
  2069:{h:2.76,flag:'ortho_shift',category:'ancillary',render:garden,
    evidence:'C 1218/3 · na ploche 137 m² je trávnik a strecha menšieho objektu Building.1965533. Výšku ZBGIS neuvádza.',
    ring:[[121.7,489.9],[136.1,497.9],[138.1,494.4],[133.5,491.8],[136.5,486.3],[126.8,480.9]],
    visible:[[124.6073,484.0136],[127.6924,485.6849],[129.9504,481.4997],[126.8554,479.8291]]},
  4368:{c:'garage',h:2.8,flag:'ortho_shift',category:'garage',render:gable4368,
    evidence:'C 3162/357 · ZBGIS Building.1610980 zahŕňa aj východnú časť pod spoločnou sedlovou strechou. Výška ani vráta nie sú zmerané.',
    ring:[[3.8,-1208.8],[-1.2,-1208.9],[-.4,-1202.3],[4.5,-1202.9]],
    visible:[[-.9045,-1202.6663],[3.6655,-1203.1752],[4.0429,-1203.219],[4.9472,-1203.3162],
      [7.4608,-1203.5951],[7.3156,-1205.1107],[6.938,-1209.0594],[3.3431,-1209.1136],[-1.6942,-1209.1972]]},
  3950:{h:3.9,flag:'ortho_shift',category:'industrial',render:shed,
    evidence:'C 2903/145 · svetlá strecha na obryse ZBGIS Building.2274404, približne sedem metrov západne od stredu parcely. Výška a fasády sú odhadnuté.',
    ring:[[-1414.8,-991.7],[-1414.9,-988.3],[-1403.4,-987.9],[-1403.3,-991.3]],
    visible:[[-1421.0874,-991.9803],[-1411.3094,-991.4357],[-1411.1129,-994.9894],[-1420.8811,-995.5346]]},
  6475:{c:'industrial',h:2.9,flag:'open_shell',render:shell,
    evidence:'Sobôtka · na C 2902/2 sú vo všetkých troch cykloch viditeľné múry a priečka bez strechy. Výška stien je odhadnutá. Body nad východným poľom zostávajú nevysvetlené.',
    ring:[[-1892.46,-885.16],[-1863.68,-896.78],[-1869.3,-911.34],[-1898.1,-899.87]]},
};
for(const site of Object.values(industrialSites106))site.source='ortho_proxy';

const concrete='plasterClean';
const at=([x,z],[u,v],s)=>[x+(u-x)*s,z+(v-z)*s];
const below=(p,dem)=>Math.min(...p.map(v=>dem.surfaceAt(...v)))-.45;
function box(builder,p,y0,y1,colour,material=concrete){
  walls(builder,p,y0,y1,concrete,colour);
  top(builder,p,y1,material,colour);
}
// The former L extrusion follows the entire C parcel, not the roof.
// All three cycles show the small red roof at the north-west corner.
// SRF1 returns at the west edge include the adjoining pale canopy. One
// inner return reaches 3.59 m. The outer slope and wall height are estimates.
function garden(b,builder,dem,grid){
  const {visible:p,h}=industrialSites106[b.i];
  const base=b.yg+.14;
  grid.addPolygon(p);
  walls(builder,p,below(p,dem),base+h,concrete,[.44,.37,.31]);
  const peak=at(at(p[0],p[1],.5),at(p[3],p[2],.5),.5);
  for(const [i,[x,z]] of p.entries()){
    const [a,c]=p[(i+1)%p.length];
    builder.addTri(concrete,[x,base+h,z],[a,base+h,c],[peak[0],base+3.59,peak[1]],
      [0,0],[1,0],[.5,.7],[0,1,0],[.32,.132,.115],true);
  }
  const corner=(s,t)=>{
    const [x,z]=at(at(b.p[0],b.p[1],s),at(b.p[5],b.p[4],s*16.47/11.10),t);
    return [x,dem.surfaceAt(x,z),z];
  };
  // Keep the planted strip short of the adjoining gate and its drive.
  for(let i=0;i<7;i++)for(let j=0;j<3;j++){
    const s=i*.094,u=(i+1)*.094,t=.02+j*.195,v=t+.195;
    builder.addQuad('grass',corner(s,t),corner(u,t),corner(u,v),corner(s,v),
      [s*4,t*3],[u*4,t*3],[u*4,v*3],[s*4,v*3],[0,1,0],[.91,1,.87]);
  }
}
// The original record covers the western bay only. INSPIRE BU and both
// aerial epochs show the east extension. The slight asymmetry of the
// north overhang follows the BU edge. No measured door or wall height.
function gable4368(b,builder,dem,grid){
  const {visible:p,h}=industrialSites106[b.i];
  grid.addPolygon(p);
  const [x,z]=p[0],length=Math.hypot(p[4][0]-x,p[4][1]-z);
  const a=(p[4][0]-x)/length,c=(p[4][1]-z)/length;
  const depth=([X,Z])=>(X-x)*c-(Z-z)*a;
  const low=below(p,dem),peak=b.yg+.14+h+1.24,mid=4.26;
  const y=v=>peak-1.24*Math.abs(v-mid)/(v<mid?mid:3.1);
  // Cut both gable walls at the projected ridge. Use the same profile
  // on the fascia and on both slopes so the longer eaves stay closed.
  for(let i=0;i<p.length;i++){
    const u=p[i],v=p[(i+1)%p.length],d=depth(u)-mid,e=depth(v)-mid;
    const steps=d*e<0?[0,d/(d-e),1]:[0,1];
    const n=[u[1]-v[1],0,v[0]-u[0]],s=Math.hypot(...n)/3;
    const point=(t,bottom)=>{
      const [X,Z]=at(u,v,t);
      return [X,bottom?low:y(mid+d+t*(e-d))-.035,Z];
    };
    for(let k=1;k<steps.length;k++){
      const l=steps[k-1],r=steps[k],L=point(l),R=point(r);
      builder.addQuad(concrete,point(l,true),point(r,true),R,L,
        [s*l,0],[s*r,0],[s*r,(R[1]-low)/3],[s*l,(L[1]-low)/3],n,[.47,.45,.43],true);
    }
  }
  const pos=([u,v],dy=0)=>[x+a*u+c*v,y(v)+dy,z+c*u-a*v];
  const tint=[.235,.212,.195],left=-.25,right=9.58;
  for(const [s,t] of [[-.58,mid],[mid,7.36]]){
    const q=[[left,s],[right,s],[right,t],[left,t]],map=q.map(([u,v])=>[u/3,v/3]);
    builder.addQuad(concrete,...q.map(w=>pos(w)),...map,[0,1,0],tint,true);
    builder.addQuad(concrete,...q.map(w=>pos(w,-.085)),...map,[0,-1,0],[.35,.32,.31],true);
    for(const [i,l] of q.entries()){
      const r=q[(i+1)%q.length];
      if(l[1]===mid&&r[1]===mid)continue;
      const A=pos(l),B=pos(r);
      builder.addQuad(concrete,A,B,pos(r,-.085),pos(l,-.085),[0,0],[1,0],[1,1],[0,1],
        [A[2]-B[2],0,B[0]-A[0]],[.16,.14,.12],true);
    }
  }
}
function shed(b,builder,dem,grid){
  // The actual INSPIRE BU has a roof-edge polygon and no height.
  // Keep the old 3.9 m wall estimate. Do not copy residential openings.
  const {visible:p,h}=industrialSites106[b.i];
  box(builder,p,below(p,dem),b.yg+.14+h,[.58,.57,.53],'roofFlatWhite');
  grid.addPolygon(p);
}

function basin(b,builder,dem,grid){
  const round=b.i===4138,site=industrialSites106[b.i];
  const circle=r=>Array.from({length:48},(_,k)=>{
    const a=-k*Math.PI/24;
    return [-1442.1+r*Math.cos(a),-901.45+r*Math.sin(a)];
  });
  const p=round?circle(5.47):site.visible??b.p;
  const edge=b.yg+.14+site.h, floor=below(p,dem);
  const lip=round?.26:b.i===26?.98:.61;
  const inner=round?circle(5.47-lip):inset(p,lip);
  walls(builder,p,floor,edge,concrete,[.41,.4,.36]);
  walls(builder,inner,floor,edge,concrete,[.24,.23,.19],true);
  top(builder,p,edge,concrete,[.6,.59,.53],inner);
  grid.addPolygon(p);
  if(!round){
    top(builder,inner,edge-.16,'basinWater106',b.i===26?[.024,.071,.047]:[.017,.043,.039]);
    return;
  }
  // The circular interior is dark gray. Its contents cannot be
  // established, so do not project a reflective water surface here.
  top(builder,inner,edge-.18,concrete,[.13,.14,.12]);
  // One short light strip into the basin from the south and a pad
  // north-west. The perimeter polygon is not a building with a gable.
  const bridge=[[-1442.57,-901.45],[-1442.57,-895.94],[-1441.64,-895.94],[-1441.64,-901.45]];
  box(builder,bridge,edge,edge+.11,[.37,.52,.57]);
  const pad=[[-1448.5,-911.23],[-1448.5,-908.9],[-1444.92,-908.9],[-1444.92,-911.23]];
  box(builder,pad,floor,Math.max(...pad.map(v=>dem.surfaceAt(...v)))+.16,[.49,.47,.42]);
  grid.addPolygon(pad);
}

function inset(p,d){
  return p.map((a,j)=>{
    const [x,z]=a,b=p[(j+1)%4],c=p[(j+3)%4];
    const off=([u,v])=>at(a,[u,v],d/Math.hypot(u-x,v-z));
    const [s,t]=off(b),[r,h]=off(c);
    return [s+r-x,t+h-z];
  });
}
function shell(b,builder,dem,grid){
  // Gaps in the vegetation show both floors. No continuous returns
  // across either bay. The 25 high returns occupy less than 2 x 2 m.
  const p=b.p,inner=inset(p,.3),edge=b.yg+.14+industrialSites106[b.i].h;
  const floor=below(p,dem);
  walls(builder,p,floor,edge,concrete,[.4,.38,.32]);
  walls(builder,inner,floor,edge,concrete,[.32,.31,.26],true);
  top(builder,p,edge,concrete,[.61,.59,.52],inner);
  p.forEach((v,j)=>{
    const k=(j+1)%4;
    grid.addPolygon([v,p[k],inner[k],inner[j]]);
  });
  const [a,c,d,e]=inner;
  const partition=[at(a,c,.494),at(a,c,.503),at(e,d,.503),at(e,d,.494)];
  box(builder,partition,floor,edge-.04,[.44,.42,.37]);
  grid.addPolygon(partition);
  // Drape the two grassed bays over the existing terrain.
  const point=(s,t)=>{
    const [x,z]=at(at(a,c,s),at(e,d,s),t);
    return [x,dem.surfaceAt(x,z),z];
  };
  for(let i=0;i<16;i++)for(let j=0;j<8;j++){
    const l=i/16,r=(i+1)/16,t=j/8,v=(j+1)/8;
    builder.addQuad('grass',point(l,t),point(r,t),point(r,v),point(l,v),
      [i/2,j/2],[(i+1)/2,j/2],[(i+1)/2,(j+1)/2],[i/2,(j+1)/2],[0,1,0]);
  }
}

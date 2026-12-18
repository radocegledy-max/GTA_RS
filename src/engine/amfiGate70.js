import {Color} from 'three';
import earcut from 'earcut';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// The two pairs of structures flank the entrances of the amphitheatre.
// U follows each bank, V the gate. Registered X,Y,Z (SRF1), orthophoto
// GKÚ/NLC and original OSM outlines agree on four staggered bays.
// The western returns in runs 5,6,14 align in plan. Their ground levels
// differ by up to 1.32 m, so measure vertically within each pass.
const west=(u,v)=>[-1599.16641008+.60843154*u-.79360636*v,-339.02575227+.79360636*u+.60843154*v];
const east=(u,v)=>[-1474.70566038+.96152395*u+.27472113*v,-253.06981132-.27472113*u+.96152395*v];
const bank=(u,v,w,du,dv)=>{
  const left=i=>u+du*i,right=i=>left(i)+w,y=i=>v+dv*i;
  const ring=[];
  for(let i=3;i>=0;i--)ring.push([right(i),y(i+1)],[right(i),y(i)]);
  for(let i=0;i<4;i++)ring.push([left(i),y(i)],[left(i),y(i+1)]);
  return ring;
};
const sites={
  // White sheets, parapets above the lower roof. The 2.64 plane
  // is .22 m below the side caps in pass 6 and .44 below in 5.
  4030:{xy:west,from:[-1599.3,-329.7],h:2.59,top:2.97,col:'a79e96',
    ring:bank(-1.6,-1.45,3.8,1.24,1.49)},
  4015:{xy:west,from:[-1591.1,-341],h:2.88,top:3.08,col:'ccac90',
    ring:[[2.14,-9.10],[2.14,-11.32],[.92,-11.32],[.92,-12.55],
      [-3.08,-12.55],[-3.08,-10.59],[-1.59,-10.59],[-1.59,-9.10]],opening:7},
  // The eastern bank under the trees has two clear roof corners in
  // the orthophoto. Continue the other two bays using the source plan.
  // Its height is an estimate based on the west bank, not a scan.
  4007:{xy:east,from:[-1465.2,-248.6],h:2.59,top:2.97,col:'ccc6b3',
    ring:bank(1.05,-1.02,4.14,1.23,1.66)},
  // Front plane at V=12.86, not 14.19. The back is hidden by the canopy.
  // Y=3.36 at the cap relative to #4007, vs .28 at the pavement.
  4025:{xy:east,from:[-1467.3,-239],h:2.88,top:3.08,col:'d6d3cd',
    ring:[[3.72,14.24],[5.05,14.24],[5.05,15.88],[9.16,15.88],
      [9.16,14.24],[7.38,14.24],[7.38,12.86],[3.72,12.86]],opening:6}
};
const matches=(p,q)=>p?.length===q.length&&p.every(([x,z],i)=>Math.hypot(x-q[i][0],z-q[i][1])<1e-5);
const eligible=b=>b.rf?.m==='flat'&&!b.zbgis&&!b.ho?.length&&!b.airborneRoof&&!b.square&&!b.west;
const outline=s=>s.ring.map(v=>s.xy(...v));
export function prepareAmfiGate70(models,raw,dem){
  for(const b of models){
    const s=sites[b.i];
    if(!s||b.c!=='garage'||b.h!==(b.i===4025?3.81:2.8)||!eligible(b)||b.buFootprint||
      b.p?.length!==s.ring.length||b.p[0][0]!==s.from[0]||b.p[0][1]!==s.from[1]||b.f.some(k=>k&1))continue;
    const p=outline(s),y=p.map(v=>dem.heightAt(...v)),{h,top}=s;
    Object.assign(b,{p,buFootprint:b.p,amfiGate70:true,c:'commercial',w:'plasterClean',x:'#'+s.col,
      originalRoof:b.r,r:'roofFlatWhite',referenceHeight:b.h,h,y0:Math.min(...y),yg:y.reduce((x,k)=>x+k)/p.length,
      rise:+(top-h).toFixed(2),surveyRidge:top,calibrated:false,estimate:{h,source:b.i===4007?'model':'scan'}});
    if(raw?.[b.i])raw[b.i]={...raw[b.i],p,h,buFootprint:raw[b.i].buFootprint??raw[b.i].p};
  }
}
const col=h=>new Color('#'+h).toArray();
const chalk=col('e8e5df'),stone=col('74716c'),alloy=col('b3b5b7'),shade=col('47484b');
const border=col('4a4741'),moss=col('737962');
const front=['81ac64','3d526b','695c68','577ca1'].map(col);
// In both smaller structures the front plane recedes at counter height.
// Do not infer the contents of the graphics, lettering or a shop name.
function recess(f,base,b,wall){
  const west=b.i===4015;
  const l=west?1.52:1.75,r=l+(west?.72:.69),d=west?-.16:-.30;
  const low=.98,high=2.04;
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,.31,b.h,[{l,r,b:low,t:high}],wall);
  f.side(l,low,high,d,0,1,stone);f.side(r,low,high,d,0,-1,stone);
  f.slab(l,r,high,d,0,[0,-1,0],shade);f.slab(l,r,low,d,0,[0,1,0],stone);
  f.face(l,r,low,high,d,shade);
  f.face(l+.055,r-.055,low+.049,high-.061,d+.013,west?col('8e8183'):col('adabb0'));
  f.box(l-.07,r+.07,low-.088,low,-.02,.148,alloy);
}
function booth(b,builder,base,s){
  const color=col(s.col),h=b.h,deck=h+.05;
  for(let i=0;i<b.p.length;i++){
    const f=localFacade47(b,i,builder,base),L=f.L;
    f.face(0,L,-1.1,.31,0,stone);
    if(i===s.opening)recess(f,base,b,color);
    else if(b.i===4030&&i>=8&&i%2===0){
      const paint=front[(i-8)/2];
      f.face(0,L,.31,.54,0,shade);
      f.face(0,L,.54,2.2,0,paint);
      f.face(0,L,2.2,h,0,stone);
      f.box(.015,.057,.31,h,-.025,.022,alloy);
    }else f.face(0,L,.31,h,0,color);
    f.face(0,L,h,deck,0,alloy);
    // Raised returns follow each step, the long outer sides and the
    // short back walls. Dark inner strip just inboard of the weather cap.
    const top=s.opening!=null||i===7||i===15||i<7&&i%2===0?s.top:deck+.065;
    f.box(0,L,deck,top-.038,-.092,0,chalk);
    f.box(-.012,L+.012,top-.038,top,-.107,.018,alloy);
  }
  const tri=earcut(s.ring.flat());
  for(let j=0;j<tri.length;j+=3){
    const q=tri.slice(j,j+3).map(i=>b.p[i]);
    const [[x,z],[a,c],[u,v]]=q;
    if(Math.abs((a-x)*(v-z)-(c-z)*(u-x))<1e-8)continue;
    builder.addTri(b.r,...q.map(([x,z])=>[x,base+deck,z]),...q.map(([x,z])=>[x/3,z/3]),[0,1,0],null,true);
  }
}
function gate(builder,grid,dem,left,right,banner){
  const base=dem?(dem.surfaceAt(...left)+dem.surfaceAt(...right))/2:(banner?-.374:-2.445);
  const f=localFacade47({p:[left,right]},0,builder,base),L=f.L;
  grid.addPolygon([f.at(0,-.09),f.at(0,.09),f.at(L,.09),f.at(L,-.09)]);
  const height=banner?2.02:1.88;
  for(const u of [.067,L/2,L-.067])f.box(u-.06,u+.06,-.4,height+.053,-.08,.08,border);
  for(const u of [.12,L/2+.065]){
    const end=u+L/2-.186;
    for(const y of [.13,height-.067])f.box(u,end,y,y+.06,-.045,.045,border);
    const n=Math.ceil((end-u)/.15);
    for(let i=0;i<n;i++){
      const a=u+(i+.5)*(end-u)/n;
      f.box(a-.012,a+.012,.19,height-.067,-.019,.019,banner?border:moss);
    }
  }
  if(banner)f.box(.125,L-.125,.2,1.945,-.04,.054,chalk);
}
export function renderAmfiGate70(b,builder,base,dem,grid){
  const s=sites[b.i];
  if(!s||!b.amfiGate70||b.c!=='commercial'||b.h!==s.h||b.surveyRidge!==s.top||!eligible(b)||
     !matches(b.p,outline(s)))return false;
  grid.addPolygon(b.p);
  booth(b,builder,base,s);
  if(b.i===4030)gate(builder,grid,dem,west(2.12,-9.10),west(2.12,-1.45),true);
  if(b.i===4025){
    gate(builder,grid,dem,east(4.32,5.62),east(3.92,12.86),false);
    // Short return at the hidden end of the gate.
    const a=east(4.32,5.62),c=east(4.8,5.62);
    const f=localFacade47({p:[a,c]},0,builder,dem?.surfaceAt(...a)??-2.50);
    f.box(0,f.L,-.19,1.88,-.055,.055,moss);
    grid.addPolygon([f.at(0,-.055),f.at(0,.055),f.at(f.L,.055),f.at(f.L,-.055)]);
  }
  return true;
}

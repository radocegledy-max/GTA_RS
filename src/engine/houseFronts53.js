import {Color} from 'three';
import fronts from '../data/house-openings53.json' with {type:'json'};
import {localFacade47} from './retail47.js';

// The key is the photoKeys entry in rs-scan-facades. The photo covers the
// original capture height, often MUCH lower than the current eave. Measurements
// above the crop (especially Školská) come from the SRF1 wall cross-section.
// Values: present eave, [left, sill, right, head][], entrance centre, evidence,
// oriented endpoints. All dimensions in metres from the first footprint vertex.
const byHouse=new Map();
for(const [key,wall] of Object.entries(fronts)){
  const [id,edge]=key.split('_').map(Number);
  if(!byHouse.has(id)) byHouse.set(id,[]);
  byHouse.get(id).push([edge,wall]);
}

function matches(b,i,wall) {
  if(!wall || !b.p[i] || (b.f?.[i]&1) || Math.abs(b.h-wall[0])>.01) return false;
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%b.p.length];
  return [x,z,a,c].every((v,j)=>Math.abs(v-wall[4][j])<.002);
}

export function prepareHouseFronts53(models){
  for(const b of models){
    const walls=byHouse.get(b.i);
    if(!walls || b.c!=='house' || b.square || b.zbgis || b.west)continue;
    for(const [edge,wall] of walls){
      if(b.sectionWindows?.[edge] || !matches(b,edge,wall))continue;
      (b.sectionWindows??={})[edge]=wall;
      // The entrance return is shaded. Use the same paint as the adjacent
      // sunlit yellow wall on K. Mikszátha instead of sampling the dark door.
      if(b.i===5018 && edge===3)(b.sectionPaint??={})[edge]??='#a19a76';
    }
  }
}

const paint=s=>new Color('#'+s).toArray();
const pale=paint('ece8db'),stone=paint('cdc2af'),shadow=paint('796c63');
const plum=paint('754339'),oak=paint('815547'),grille=paint('35383c'),steel=paint('999a97');
const ivory=paint('ddd6c9'),cellar=paint('292829'),slate=paint('424953');

// The curved entrance hood at 4858_2 spans both brackets. Extrude the
// observed silhouette rather than placing a rectangular slab over the leaf.
function archedHood(f,u,y) {
  const {box,p,n,builder,a,c}=f;
  const quad=(A,B,C,D,N,col)=>builder.addQuad('plasterClean',A,B,C,D,
    [0,0],[1,0],[1,1],[0,1],N,col);
  const height=x=>y+2.82-.54*(x/1.39)**2;
  for(let j=0;j<16;j++){
    const l=-1.39+j*2.78/16,r=l+2.78/16,s=height(l),t=height(r);
    const k=(s-t)/(r-l),len=Math.hypot(k,1);
    const top=[a*k/len,1/len,c*k/len];
    const A=p(u+l,s,0),B=p(u+r,t,0),C=p(u+r,t,.89),D=p(u+l,s,.89);
    const E=p(u+l,s+.066,0),F=p(u+r,t+.066,0),G=p(u+r,t+.066,.89),H=p(u+l,s+.066,.89);
    quad(A,B,C,D,top.map(v=>-v),steel);
    quad(H,G,F,E,top,slate);
    quad(D,C,G,H,n,grille);
    if(!j)quad(A,D,H,E,[-a,0,-c],grille);
    if(j===15)quad(C,B,F,G,[a,0,c],grille);
  }
  for(const sign of [-1,1]){
    const x=u+sign*1.15;
    box(x-.04,x+.04,y+1.57,height(1.15)+.025,0,.052,grille);
    box(x-.036,x+.036,height(1.15)-.048,height(1.15)+.005,.046,.88,grille);
    // Inclined steel stay from the wall plate to the front of the hood.
    const bottom=y+1.65,high=height(1.15)-.03,dy=high-bottom;
    for(const d of [-1,1]){
      const at=x+d*.022;
      quad(p(at,bottom,.04),p(at,high,.8),p(at,high+.05,.8),p(at,bottom+.05,.04),[d*a,0,d*c],grille);
    }
    const normal=[dy*n[0],-.76,dy*n[2]].map(v=>v/Math.hypot(dy,.76));
    quad(p(x-.022,bottom,.04),p(x+.022,bottom,.04),p(x+.022,high,.8),p(x-.022,high,.8),normal,grille);
  }
}

function entrance(f,id,u,y) {
  const {box,face}=f;
  const door=id===4858 ? plum : id===1646 ? oak : grille;
  box(u-.445,u+.445,y+.095,y+2.11,.083,.101,door);
  if(id===4858 || id===1949) {
    const w=id===4858 ? .297 : .103;
    face(u-w,u+w,y+1.12,y+1.99,.108,undefined,'winGlassModern');
    for(const s of [-1,1])box(u+s*w-.018,u+s*w+.018,y+1.08,y+2.015,.10,.123,steel);
  }
  if(id===4858) {
    for(let i=-2;i<=2;i++)box(u+i*.159-.012,u+i*.159+.012,y+.13,y+1,.101,.115,shadow);
    archedHood(f,u,y);
  } else if(id===1646) {
    // Tehlová. Narrow fixed side lights, dark brackets and projecting tile lip.
    for(const s of [-1,1]){
      const x=u+s*.665,v=u+s*.986;
      box(x-.114,x+.114,y+.46,y+2.77,.002,.078,oak);
      face(x-.078,x+.078,y+.55,y+2.65,.079,undefined,'winGlassModern');
      box(v-.046,v+.046,y+1.65,y+3.1,.003,.092,grille);
      box(v-.06,v+.06,y+2.87,y+3.02,0,.94,grille);
      for(const h of [1.71,2.1,2.82])box(v-.078,v+.078,y+h,y+h+.051,.01,.12,grille);
    }
    box(u-.78,u+.78,y+2.34,y+2.77,.01,.085,oak);
    face(u-.65,u+.65,y+2.4,y+2.71,.091,undefined,'winGlassModern');
    box(u-1.19,u+1.19,y+2.99,y+3.12,-.01,1.01,grille);
    box(u-1.27,u+1.27,y+3.12,y+3.23,-.01,1.11,plum);
    for(let j=-6;j<=6;j++)box(u+.188*j-.034,u+.188*j+.034,y+3.19,y+3.26,0,1.15,oak);
  } else if(id===5018) {
    // Tall dark portal directly adjoining the front window. The lower
    // threshold is obscured by the hedge. Keep the terrain contact.
    box(u-.48,u+.48,y+2.18,3.54,.012,.176,grille);
    face(u-.22,u+.22,2.31,2.99,.18,undefined,'winGlassModern');
    for(const s of [-1,1])box(u+s*.51-.05,u+s*.51+.05,y+.14,3.58,.01,.183,shadow);
  } else if(id===1949) {
    box(u-.98,u+.98,y+2.54,y+2.6,.001,.79,stone);
    box(u-1.01,u+1.01,y+2.6,y+2.63,0,.82,shadow);
  }
}

function cellarVent(f,u,w,y,h) {
  f.box(u-w/2,u+w/2,y,y+h,.002,.052,cellar);
  for(let i=-2;i<=2;i++)f.box(u+i*w/6-.012,u+i*w/6+.012,y,y+h,.052,.072,shadow);
  f.box(u-w/2-.055,u+w/2+.055,y+h,y+h+.063,.003,.101,stone);
}

function surround(f,q,w,col) {
  const {l,r,b,t}=q;
  f.box(l-w,l,b-.025,t,.002,.044,col);
  f.box(r,r+w,b-.025,t,.002,.044,col);
  f.box(l-w,r+w,t,t+Math.min(w,.12),.002,.058,col);
  f.box(l-w-.036,r+w+.036,b-.115,b-.038,.001,.14,col);
}

function shutter(f,q,h,col) {
  const {l,r,t}=q;
  f.box(l+.025,r-.025,t-h,t-.026,-.07,.032,col);
  for(let y=t-h+.046;y<t-.05;y+=.096)f.face(l+.03,r-.03,y,y+.013,.034,shadow);
}

function cukrovarska(f,id,bays) {
  const {box,L}=f;
  if(id===4048){
    // Four paired openings. The lowered blind on the third returns as a
    // nearly solid wall in the point cloud. Three separate cellar vents.
    for(const [j,q] of bays.entries()){
      const {l,r,b,t}=q,m=(l+r)/2;
      surround(f,q,.175,ivory);
      box(l-.35,r+.35,b-.19,b-.106,.004,.23,stone);
      box(l-.19,r+.19,b-.434,b-.244,.003,.075,ivory);
      for(const x of [l-.185,r+.185])box(x-.07,x+.07,b-.45,b-.185,.004,.15,stone);
      if(j===2)shutter(f,q,t-b-.05,ivory);
      else {
        box(l+.025,r-.025,3.27,3.34,-.123,.013,stone);
        if(j===0 || j===1)shutter(f,q,1,ivory);
      }
      if(j!==1)cellarVent(f,m,.87,.41,.38);
    }
    box(.02,L-.02,1.36,1.45,.002,.12,stone);
    for(const [l,r] of [[.06,.68],[6.43,7.15],[12.89,13.55]]){
      box(l,r,1.46,3.83,.002,.062,ivory);
      for(let y=1.54;y<3.79;y+=.185)box(l,r,y,y+.036,.055,.086,stone);
    }
  } else {
    // Separate corrugated gate and wicket at the left of the front.
    box(.08,3.41,.2,2.54,.008,.075,steel);
    box(3.41,3.99,.2,2.54,.008,.077,shadow);
    for(let j=0;j<30;j++)box(.1+j*.11,.128+j*.11,.21,2.53,.075,.089,ivory);
    for(const x of [.09,1.18,2.28,3.41,3.97])box(x-.024,x+.024,.15,2.56,.02,.111,slate);
    box(4.03,L-.015,1.61,1.71,.002,.081,stone);
    for(const q of bays){
      surround(f,q,.136,stone);
      box(q.l+.02,q.r-.02,q.t-.55,q.t-.49,-.12,.01,shadow);
      box(q.l-.21,q.r+.21,q.t+.117,q.t+.207,.01,.123,ivory);
    }
    cellarVent(f,9.81,.71,.29,.32);
  }
}

// The standard facade renderer cuts and glazes the apertures. Attach only
// the details visible in the matched view. Never project a camera frame.
export function renderHouseDetails53(b,i,builder,base,groundAt,bays,access){
  if(!byHouse.has(b.i))return;
  const wall=fronts[b.i+'_'+i],applied=b.sectionWindows?.[i];
  if(!applied || !matches(b,i,wall) || applied[3]!==wall[3] ||
     bays.length!==wall[1].length || applied[2]!==wall[2] ||
     bays.some((q,j)=>[q.l,q.b,q.r,q.t].some((v,k)=>Math.abs(v-wall[1][j][k])>.02)))return;
  const id=b.i,f=localFacade47(b,i,builder,base),{box}=f;
  if(access && wall[2]!=null){
    const u=wall[2],y=groundAt(u);
    const top=id===1646?3.26:id===4858?2.89:id===1949?2.63:3.58;
    if(y+top<b.h-.025)entrance(f,id,u,y);
  }
  if(id===4048 || id===4272)return cukrovarska(f,id,bays);
  if(id===4858){
    for(const {l,r,b,t} of bays){
      for(const x of [l+.18,r-.18])box(x-.013,x+.013,b-.05,t+.05,.045,.072,grille);
      for(const y of [b+.32,t-.37])box(l-.05,r+.05,y,y+.028,.035,.065,grille);
    }
    cellarVent(f,9.2,.34,2.24,.47);
  }
  if(id===3859){
    for(const [l,r] of [[1.29,3.74],[8.52,10.55]]){
      box(l,r,4.91,6.12,.01,.082,paint('71474a'));
      for(let x=l+.055;x<r-.02;x+=.151)box(x,x+.025,4.93,6.1,.082,.093,shadow);
    }
  }
  // Leave the raised doorway and cellar vent clear of the plinth.
  if(id===5018 && (i===3||i===7)){
    const end=i===3 ? 1.92 : f.L;
    f.face(0,end,-.24,1.30,.007,paint('c7a89c'));
  }
  if(id===5018 && i===7){
    cellarVent(f,2.16,.85,.58,.23);
    box(.94,3.36,1.77,1.85,.004,.094,ivory);
  }
  if(id===4938){
    // Jesenského. Two differently coloured returns and the drain stack
    // between them in the frontal photograph.
    box(4.63,5.34,.4,3.80,.002,.046,stone);
    box(4.45,4.56,.32,3.8,.001,.131,plum);
    for(const y of [.57,2.4,3.59])box(4.429,4.581,y,y+.043,.074,.148,steel);
  }
  if(id===1034){
    box(.05,5.56,2.9,3.01,.003,.078,stone);
    box(.05,5.56,3.08,3.16,.003,.098,ivory);
    box(5.41,5.52,.23,3.09,.002,.106,shadow);
  }
  if(id===1448)box(.22,.31,.59,2.92,.005,.113,shadow);
  if(id===2942){
    box(.05,f.L-.05,.65,.716,.002,.037,shadow);
    box(.27,1.13,.72,1.31,.003,.048,steel);
    box(.686,.713,.73,1.3,.048,.063,shadow);
  }
  for(const q of bays){
    const {l,r,b:s,t}=q,u=(l+r)/2;
    if(id===4772)surround(f,q,.46,pale);
    if(id===1694)surround(f,q,.205,paint('b76c68'));
    if(id===1503)surround(f,q,.125,ivory);
    if(id===1034){
      surround(f,q,.081,stone);
      shutter(f,q,.56,steel);
    }
    if(id===4938){
      surround(f,q,.069,ivory);
      box(l+.025,r-.025,t-.57,t-.488,-.11,.036,oak);
      box(u-.035,u+.035,s+.015,t-.57,-.12,.032,oak);
    }
    if(id===1448){
      for(const x of [l,r])box(x-.048,x+.048,s,t,-.053,.054,oak);
      box(l-.08,r+.08,t-.04,t+.076,-.023,.085,plum);
      box(l-.074,r+.074,s-.04,s+.038,-.023,.072,plum);
    }
    if(id===1698 && l>6){
      box(u+.027,r-.02,t-.42,t-.038,-.082,.031,ivory);
    }
    if(id===1532){
      surround(f,q,.087,shadow);
      shutter(f,q,t-s-.053,slate);
    }
    if([1448,5018,1698,1694,1428,1532].includes(id)){
      const bars=id===1448?[l+(r-l)/3,r-(r-l)/3]:[u];
      for(const x of bars) box(x-.042,x+.042,s+.018,t-.018,-.131,.044,oak);
    }
    if([1059,2942].includes(id)){
      surround(f,q,.071,ivory);
      const x=l+(r-l)*(id===1059 ? .36 : .5);
      box(x-.038,x+.038,s+.02,t-.02,-.128,.01,pale);
    }
  }
}

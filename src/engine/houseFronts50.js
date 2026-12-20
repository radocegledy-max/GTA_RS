import fronts from '../data/house-openings50.json' with {type:'json'};
import solid from '../data/house-solid113.json' with {type:'json'};
import lights from '../data/house-returns114.json' with {type:'json'};

// Local, oriented distances in metres from the first footprint vertex.
// A fully surveyed face with no openings is kept unperforated.
// Column four gives the source. When present, column five ties the
// observation to the oriented pair of endpoints of this particular wall.
function indexWalls(profiles){
  const byHouse=new Map();
  for(const [key,wall] of Object.entries(profiles)){
    const [id,edge]=key.split('_').map(Number);
    if(!byHouse.has(id))byHouse.set(id,[]);
    byHouse.get(id).push([edge,wall]);
  }
  return byHouse;
}
const surveyed=indexWalls(fronts),returns113=indexWalls(solid);
export function prepareHouseFronts50(models){applyWalls(models,surveyed);}

// Apply only after all eave adjustments. Never supersede a surveyed opening
// or a hand-edited profile with a solid SRF1 return.
export function prepareSolidWalls113(models){applyWalls(models,returns113);}

// Small high side lights on Sedliacka, Novosadská and Gorkého.
// Dimensions follow the registered change in both colour and depth.
const returns114=indexWalls(lights);
export function prepareHouseReturns114(models){applyWalls(models,returns114);}

function applyWalls(models,byHouse){
  for(const b of models){
    const walls=byHouse.get(b.i);
    if(!walls || b.c!=='house' || b.square || b.zbgis || b.west)continue;
    for(const [edge,wall] of walls){
      if(b.sectionWindows?.[edge] || Math.abs(b.h-wall[0])>.01 ||
          !b.p[edge] || (b.f?.[edge]&1))continue;
      const [x,z]=b.p[edge],[a,c]=b.p[(edge+1)%b.p.length];
      if(wall[4] && ![x,z,a,c].every((v,k)=>Math.abs(wall[4][k]-v)<.002))continue;
      const length=Math.hypot(a-x,c-z);
      if(wall[1].some(q=>q[2]>length-.13) || (wall[2]!=null && wall[2]>length-.68))continue;
      (b.sectionWindows??={})[edge]=wall;
    }
  }
}

// Bottova 810/3. In 2812_9 the street roof has four upright lights
// between two triangular ones. Registered returns place the lower edge
// around 5.4 m and the cap at 7.0 m. The existing surveyed mansard below
// it is continuous, so neither the ridge nor the collision outline changes.
export function renderBottovaDormer50(b,yTop,builder,roofKey,roofRgb){
  if(b.i!==2812 || b.c!=='house' || b.rf?.m!=='mansard' ||
     !b.sectionWindows?.[9] || b.p.length!==10 || b.roof46 || b.airborneRoof)return false;
  const [x,z]=b.p[9],[a,c]=b.p[0],length=Math.hypot(a-x,c-z);
  if(Math.abs(length-9.78)>.02)return false;
  const tx=(a-x)/length,tz=(c-z)/length,n=[-tz,0,tx];
  const pt=([u,h,d=.03])=>[x+tx*u-tz*d,yTop+h,z+tz*u+tx*d];
  const panel=(key,A,B,C,D)=>builder.addQuad(key,pt(A),pt(B),pt(C),pt(D),
    [0,0],[1,0],[1,1],[0,1],n);
  const sash=(l,r,s,h,d,key)=>panel(key,[l,s,d],[r,s,d],[r,h,d],[l,h,d]);
  const l=[.71,0],r=[9.03,0],L=[2.6,1.88],R=[7.2,1.88];
  panel('plasterClean',l,r,R,L);
  for(const [u,v] of [[2.68,3.47],[3.75,4.52],[5.19,5.97],[6.26,7.05]]){
    sash(u-.062,v+.062,.35,1.67,.065,'trimWhite');
    sash(u,v,.41,1.61,.078,'winGlassModern');
  }
  for(const side of [-1,1]){
    const p=(u,v,d)=>[side===1?9.73-u:u,v,d];
    for(const [key,u,v,s,h,d] of [
      ['trimWhite',1.31,2.52,.35,1.64,.065],
      ['winGlassModern',1.46,2.46,.41,1.50,.078],
    ]){
      builder.addTri(key,pt(p(u,s,d)),pt(p(v,s,d)),pt(p(v,h,d)),
        [0,0],[1,0],[1,1],n);
    }
    panel('anthraciteMetal',p(.71,.08,.08),p(.93,.08,.08),p(2.76,1.86,.08),p(2.60,1.86,.08));
  }
  sash(1.03,8.73,.26,.34,.102,'anthraciteMetal');
  sash(2.46,7.3,1.74,1.91,.094,'anthraciteMetal');
  // Return the tiled cheeks into the measured slope. The lead edge projects
  // 32 cm at the lintel, consistent with the band of SRF1 returns at 6.7 m.
  const lf=[.54,0,.38],rf=[9.2,0,.38],lt=[2.5,1.98,.37],rt=[7.29,1.98,.37];
  const lb=[4.37,3.35,-4.85],rb=[5.17,3.35,-4.73];
  for(const [i,j,k] of [[lf,lt,lb],[lt,rt,rb],[lt,rb,lb],[rt,rf,rb]]){
    const uv=([u,h,d])=>[u/4,(h-d)/4];
    builder.addTri(roofKey,pt(i),pt(j),pt(k),uv(i),uv(j),uv(k),[0,1,0],roofRgb,true);
  }
  // The footprint has a recessed return at the left of the street
  // wall. Both cheeks must reach the skirt even over its flat eave.
  for(const [front,back,sign] of [[lf,lb,-1],[rf,rb,1]]){
    const base=[back[0],0,back[2]];
    builder.addTri(roofKey,pt(front),pt(back),pt(base),[0,0],[1,1],[1,0],
      [tx*sign,0,tz*sign],roofRgb,true);
  }
  panel('anthraciteMetal',L,R,rt,lt);
  panel('anthraciteMetal',l,L,lt,lf);
  panel('anthraciteMetal',R,r,rf,rt);
  return true;
}

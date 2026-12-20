import {Color,Vector3} from 'three';
import {localFacade47} from './retail47.js';

const paint=h=>new Color('#'+h).toArray();
const ivory=paint('ded5ce'),baseGrey=paint('918787'),cool=paint('b8b8ba'),rim=paint('524f54');
const door=paint('644744'),seal=paint('392f30'),timber=paint('895439'),shadow=paint('58392e');
const up=[0,1,0];
const flat=[[140.2,5.5],[136.9,10.2],[143.5,14.8],[146.8,10.1]];
const open=[[-622.9,-426.6],[-615.9,-433.9],[-619.4,-437.2],[-626.4,-429.9]];
const same=(b,p)=>b.p?.length===p.length&&p.every(([x,z],i)=>b.p[i][0]===x&&b.p[i][1]===z);
const matches=b=>b?.c==='house'&&!b.ho?.length&&!b.airborneRoof&&!b.square&&!b.west&&
  (b.i===3173&&same(b,flat)||b.i===5340&&same(b,open));
const crest=-1.515/.753;
const plane=(u,v)=>2.993-.008*u-.389*crest+(v>=crest?-.389:.364)*(v-crest);
const end=-1.31,street=11.17,front=.94,back=-5.10;
const top=plane(end,crest);
export function prepareYard92(models){
  for(const b of models){
    if(!matches(b)||!Number.isFinite(b.yg))continue;
    const garage=b.i===3173;
    b.h=garage?3.11:2.55;
    b.surveyRidge=garage?3.26:top;
    b.rise=b.surveyRidge-b.h;
    b.rf={m:garage?'flat':'gable'};
    b.r=garage?'roofBitumen':'roofBrownTile';
    b.yard92=true;b.calibrated=false;
    b.estimate={source:'scan',h:b.h};
  }
}

// Šrobárova courtyard, registered no. 5919. Photograph 3173_0 shows
// a single dark ribbed panel under the pale lintel and a dark fascia.
// Side returns are continuous. No first-floor windows or pitched roof.
function garage(b,builder,grid,base){
  grid.addPolygon(b.p);
  for(let i=0;i<4;i++){
    const f=localFacade47(b,i,builder,base);
    f.face(0,f.L,-2,3.13,0,i===3?ivory:cool);
    f.box(.002,f.L-.002,-1,.29,.001,.025,baseGrey);
    f.box(0,f.L,3.03,3.18,-.034,.046,rim);
    if(i!==0)continue;
    f.face(.16,f.L-.16,-.28,2.38,.032,seal);
    f.face(.22,f.L-.22,-.28,2.32,.044,door);
    for(let j=1;j<41;j++){
      const u=.22+(f.L-.44)*j/41;
      f.box(u-.011,u+.011,-.28,2.32,.042,.063,seal);
    }
    f.box(.08,.18,-.36,2.43,.004,.094,cool);
    f.box(f.L-.18,f.L-.08,-.36,2.43,.004,.094,cool);
    f.box(.08,f.L-.08,2.38,2.44,.004,.097,rim);
  }
  const cap=b.p.map(([x,z])=>[x,base+3.26,z]);
  const uv=cap.map(([x,,z])=>[(x-140.2)/3,(z-5.5)/3]);
  builder.addQuad('roofBitumen',...cap,...uv,up,undefined,true);
  for(let j=0;j<4;j++){
    const f=localFacade47(b,j,builder,base);
    f.face(0,f.L,3.13,3.26,0,rim);
  }
}

// Pivovarská. Two plane fits from the registered colour cloud. The ridge
// is about 40 cm off-centre relative to the cadastral footprint. Both
// eaves and the two ends of the covering project past that footprint.
// The eaves at v≈.94 and -5.10 do not mark the support lines.
function canopy(b,builder,grid,base){
  const f=localFacade47(b,2,builder,base);
  const point=(u,v,y=0)=>f.p(u,plane(u,v)+y,v);
  const quad=(k,a,c,d,e,tint)=>{
    const ab=new Vector3(...c).sub(new Vector3(...a));
    const ac=new Vector3(...d).sub(new Vector3(...a));
    const w=ab.length()/3,h=new Vector3(...d).distanceTo(new Vector3(...c))/3;
    builder.addQuad(k,a,c,d,e,[0,0],[0,w],[h,w],[h,0],ab.cross(ac).normalize().toArray(),tint,true);
  };
  function strip(u1,v1,u2,v2,height,shift=0){
    quad('plasterClean',point(u1,v1,shift),point(u1,v1,shift-height),
      point(u2,v2,shift-height),point(u2,v2,shift),timber);
  }
  for(const [a,c] of [[back,crest],[crest,front]]){
    quad('roofBrownTile',point(end,a),point(end,c),point(street,c),point(street,a));
    quad('plasterClean',point(end,a,-.12),point(street,a,-.12),point(street,c,-.12),point(end,c,-.12),shadow);
    strip(end,a,end,c,.12);
    strip(street,c,street,a,.12);
  }
  strip(street,back,end,back,.12);
  strip(end,front,street,front,.12);
  const solid=(l,r,s,t,d,e,col)=>{
    f.box(l,r,s,t,d,e,col);
    grid.addPolygon([f.at(l,d),f.at(l,e),f.at(r,e),f.at(r,d)]);
  };
  // Uprights, transverse trusses and two longitudinal members. The far
  // supports below the eaves are partly occluded. Continue the front
  // frame spacing there. Do not block the bays with a full collider.
  for(const v of [.25,-4.29]){
    const y=plane(street,v)-.32;
    f.box(-1.06,10.31,y,y+.30,v-.085,v+.085,timber);
    for(const u of [-.90,3.12,10.14]){
      solid(u-.094,u+.094,-1.0,y+.016,v-.094,v+.094,timber);
      f.box(u-.103,u+.103,-.42,.34,v-.103,v+.103,rim);
    }
  }
  for(const u of [-.90,3.12,10.14])
    f.box(u-.074,u+.074,2.24,2.59,-4.31,.27,shadow);
  // A short solid dark screen at the rear edge remains visible between
  // uprights in the survey. Keep the central and side approaches clear.
  solid(5.96,8.21,-.74,2.28,-4.35,-4.18,shadow);
}

export function renderYard92(b,builder,grid){
  if(!b.yard92||!matches(b)||b.h!==(b.i===3173?3.11:2.55)||b.surveyRidge!==(b.i===3173?3.26:top))return false;
  (b.i===3173?garage:canopy)(b,builder,grid,b.yg+.14);
  return true;
}

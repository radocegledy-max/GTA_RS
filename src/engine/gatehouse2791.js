import {Color} from 'three';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// XGRIDS 1778490998.542449 / 1778490999.641766 (sign), 1778490826.149708
// (empty frame), 1778490864.725706 / 1778490870.721977 (door) and
// 1776946861.748949 (condenser). Retain the source use until confirmed.
// Two pavement bands 1.12 m apart occur in SRF1. Both give the same
// relative roof height. Only the lower band matches this terrain.
const matches=b=>b.i===2791&&b.c==='garage'&&!b.zbgis&&!b.ho?.length&&b.p?.length===4&&
  b.p[0][0]===149.3&&b.p[0][1]===390.2&&b.p[2][0]===150.2&&b.p[2][1]===397.1;
const colour=h=>new Color('#'+h).toArray();
const pale=colour('ece9e2'),grey=colour('68635e'),iron=colour('303540');
const trim=colour('dedbd6'),frame=colour('b8b2a9'),shadow=colour('908a86');
const eave=2.30,top=3.10,low=2.83;
export function prepareGatehouse2791(b){
  if(!matches(b))return;
  b.h=eave;b.rise=top-eave;b.surveyRidge=top;b.rf={m:'flat'};
  b.w='plasterClean';b.r='roofBitumen';b.x='#ece9e2';
  b.estimate={source:'scan',h:b.h};b.calibrated=false;
  b.gatehouse2791=true;
}
function disc(f,u,y,r,d,col){
  const pt=i=>f.p(u+r*Math.cos(i*Math.PI/8),y+r*Math.sin(i*Math.PI/8),d);
  for(let i=0;i<16;i++)f.builder.addTri('plasterClean',f.p(u,y,d),pt(i),pt(i+1),
    [0,0],[1,0],[0,1],f.n,col);
}
function wall(f,base,i){
  const L=f.L;
  if(i===2){
    const l=.41,r=1.36,b=.07,t=1.97,d=-.21;
    perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,L,base,-2,eave,[{l,r,b,t}],pale);
    f.side(l,b,t,d,0,1,shadow);f.side(r,b,t,d,0,-1,shadow);
    f.slab(l,r,t,d,0,[0,-1,0],shadow);
    f.box(l-.02,r+.02,b-.06,b,d,.075,trim);
    f.face(l,r,b,t,d,frame);
    f.face(l+.058,r-.058,b+.034,t-.074,d+.01,trim);
    f.face(0,l,-2,.25,.006,grey);f.face(r,L,-2,.25,.006,grey);
    f.face(l,r,-2,b-.06,.006,grey);
    disc(f,.90,2.14,.127,.067,frame);
    disc(f,.90,2.14,.115,.076,pale);
    return;
  }
  f.face(0,L,-2,.25,0,grey);
  f.face(0,L,.25,eave,0,pale);
  if(i===0){
    // The yellow panel is supplied separately by AdStudio.
    f.box(.36,5.08,.54,.67,.002,.18,trim);
    for(const x of [.48,4.92])f.box(x-.04,x+.04,.67,2.12,.003,.085,trim);
    f.box(.45,4.95,2.09,2.145,.002,.087,trim);
    f.box(.20,.36,1.26,1.50,.003,.023,grey);
  }else if(i===1){
    f.box(.34,3.75,.53,.63,.002,.15,trim);
    f.box(.33,3.76,2.08,2.15,.003,.082,frame);
    for(const x of [.45,3.65])f.box(x-.035,x+.035,1,2.08,.003,.085,trim);
  }else{
    f.box(2.06,3.26,-.1,1.27,.002,.093,frame);
    for(const l of [2.12,2.67])f.face(l,l+.526,.03,1.21,.098,trim);
    f.box(2.09,2.98,1.63,2.16,.003,.35,trim);
    disc(f,2.38,1.90,.222,.357,grey);
    disc(f,2.38,1.90,.184,.363,iron);
    f.box(3.43,3.51,-.24,eave,.004,.098,iron);
  }
}
function cap(b,builder,base){
  const points=b.p.map(([x,z],i)=>{
    const [a,c]=b.p[(i+2)%4];
    return [x+.06*(x-a),z+.06*(z-c)];
  });
  const roof=points.map(([x,z],i)=>[x,base+(i===0||i===3?low:top),z]);
  const soffit=roof.map(([x,,z])=>[x,base+eave,z]);
  const uv=pts=>pts.map(([x,,z])=>[x/3,z/3]);
  builder.addQuad('roofBitumen',...roof,...uv(roof),[.021,1,-.039],iron);
  builder.addQuad('roofSoffit',...soffit,...uv(soffit),[0,-1,0],iron);
  for(let i=0;i<4;i++){
    const j=(i+1)%4,f=localFacade47({p:points},i,builder,base);
    builder.addQuad('anthraciteMetal',soffit[i],soffit[j],roof[j],roof[i],
      [0,0],[f.L/3,0],[f.L/3,.27],[0,.27],f.n,iron);
  }
}
export function renderGatehouse2791(b,builder,grid){
  if(!b.gatehouse2791||!matches(b)||b.h!==eave)return false;
  const base=b.yg+.14;
  grid.addPolygon(b.p);
  for(let i=0;i<4;i++)wall(localFacade47(b,i,builder,base),base,i);
  cap(b,builder,base);
  return true;
}

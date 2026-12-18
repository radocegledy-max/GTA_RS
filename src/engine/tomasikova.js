import {roofBox} from './rimava.js';

// Tomášikova 396/1. Registered SRF1 returns in wall coordinates relative
// to yg + .14. The pavement is present on two routes ~1.3 m apart. Use
// the one at the DEM (sill ~.9, belt ~5 and continuous cornice 10.1–10.5).
// Red tile samples rise to 14.16 m at 3.8 m from wall 2. The centre of
// the hip is obscured, so its height is an estimate, not a BU reading.
const eave=10.32;
export function prepareTomasikova(models) {
  const b=models.find(q=>q.i===4542);
  if (!b || b.c!=='historic' || b.p.length!==6 || b.rf?.m!=='hip' ||
      b.zbgis || b.airborneRoof || b.square) return;
  b.h=eave;
  b.rise=4.12;
  b.surveyRidge=14.44;
  b.estimate={source:'scan',h:eave};
  b.calibrated=false;
  b.tomasikova=true;
}

// Atlas 14, references 4542_0 and 4542_2. The short face has one broad
// shopfront under two pediments. The long wall has a wide solid pier
// between the second and third windows. Keep the two entrances separate.
const plans=[
  [[{x:1.75,w:.91,b:.58},{x:3.64,w:1.05,type:'door',t:3.89},
    {x:6.74,w:2.72,type:'shop'}],[1.74,3.76,5.75,7.76]],
  [[],[1.02]],
  [[{x:1.84,w:1.27},{x:4.29,w:1.29},{x:8.2,w:1.31},
    {x:10.91,w:1.31,type:'door',t:3.89}],[1.83,4.35,8.29,11.06,13.32]],
].map(([front,axes],i)=>({
  eave,style:i===1?'house':'classic',color:'#dcdfeb',ground:'#ecd086',trim:'#f9edda',
  floors:[
    {bottom:.96,top:3.63,openings:front},
    {bottom:5.82,top:8.21,openings:axes.map(x=>({x,w:i===1?1.19:1.34}))},
  ],
}));
export function tomasikovaFacade(b,i) {
  return b.tomasikova ? plans[i] : undefined;
}

// Ochre on the bevel and the brick-red courses are visible even where
// the scans do not resolve shop signs. Narrow mouldings cast real shadows.
const crowns=[[1.73,3.76,5.77,7.79],[],[1.84,4.29,8.2,10.91]];
const rust=[.238,.043,.028],umbra=[.102,.021,.016];
export function renderTomasikovaTrim(b,i,builder,base) {
  if(!b.tomasikova || !crowns[i])return;
  const [x,z]=b.p[i], [a,c]=b.p[i+1], len=Math.hypot(a-x,c-z);
  const tx=(a-x)/len,tz=(c-z)/len, n=[-tz,0,tx];
  if(i===0 && b.i===4542 && b.h===eave && b.p.length===6 && b.rf?.m==='hip' && !b.airborneRoof)
    cornerStack(builder,base,x,z,tx,tz);
  const point=(u,y,d)=>[x+tx*u-tz*d,base+y,z+tz*u+tx*d];
  const quad=(rgb,normal,...vs)=>builder.addQuad('plasterClean',...vs,
    [0,0],[1,0],[1,1],[0,1],normal,rgb);
  function course(l,r,h,k,t,d) {
    const A=point(l,h,d),B=point(r,k,d),C=point(r,k+t,d),D=point(l,h+t,d);
    quad(rust,n,A,B,C,D);
    quad(rust,null,D,C,point(r,k+t,0),point(l,h+t,0));
    quad(umbra,null,A,point(l,h,0),point(r,k,0),B);
  }
  course(0,len,4.94,4.94,.137,.17);
  if(i===1) {
    // The bevel carries a single upper window without a ground opening.
    // Carry the coloured base through the solid bevel up to its real belt.
    quad([.839,.631,.238],n,point(0,.57,.013),point(len,.57,.013),
      point(len,4.94,.013),point(0,4.94,.013));
  }
  for(const u of crowns[i]) {
    const w=i===0?.985:1.046;
    course(u-w,u+w,4,4,.098,.155);
    course(u-w,u,4.083,4.525,.101,.121);
    course(u,u+w,4.525,4.083,.101,.121);
  }
}

// Four route sections show a short diagonal chimney on the corner hip.
// The broad white face ends under a darker head. Only the right outlet
// continues above 14.27 m. The occluded back and flue depth are estimates.
function cornerStack(builder,base,x,z,tx,tz) {
  const angle=43*Math.PI/180, c=Math.cos(angle),s=Math.sin(angle);
  const frame={x:x+7.84*tx+3.15*tz,z:z+7.84*tz-3.15*tx,
    dx:tx*c+tz*s,dz:tz*c-tx*s};
  const metal='anthraciteMetal';
  roofBox(builder,frame,-.08,-.21,base+11.92,base+13.69,1.21,.50,'plasterClean',[.70,.73,.75]);
  roofBox(builder,frame,-.04,-.21,base+13.69,base+14.17,1.46,.63,metal,[.31,.35,.38]);
  roofBox(builder,frame,.49,-.08,base+14.17,base+14.72,.34,.30,metal,[.58,.65,.69]);
}

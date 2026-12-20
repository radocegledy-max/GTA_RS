// Sobôtka 92–99. GKÚ/NLC, 12 px/m. Independently traced top corners
// NW, NE, SE, SW and centres of six visible fittings on each slab.
// The height and purpose of the fittings are not known from above.
// Colours are robust roof medians via sobotka_homes.tint.
const records={
  6059:{edge:3,corner:[-2270.10,-680.77],paint:[892,1084,1158],
    roof:[[134,58],[295,43],[332,440],[173,454]],
    marks:[[187,147],[259,140],[204,188],[217,318],[209,363],[279,355]]},
  6232:{edge:3,corner:[-2302.61,-677.22],paint:[857,1017,1047],
    roof:[[132,65],[290,46],[331,444],[172,458]],
    marks:[[187,155],[256,146],[201,193],[213,321],[206,366],[279,364]]},
  6244:{edge:2,corner:[-2299.09,-634.17],paint:[1120,1130,1187],
    roof:[[132,62],[299,46],[342,448],[174,467]],
    marks:[[193,146],[258,141],[210,190],[225,317],[216,364],[281,357]]},
  6312:{edge:3,corner:[-2265.68,-637.65],paint:[410,533,570],
    roof:[[137,71],[296,56],[335,451],[178,466]],
    marks:[[194,157],[263,152],[209,204],[222,330],[215,379],[284,370]]}
};
export function slabInfo105(b){
  const r=records[b.i];
  if(!r||b.rf?.m!=='flat'||!b.west?.startsWith('bu/')||b.c!=='house'||b.p.length!==4)return;
  if(r.corner.every((v,k)=>b.p[r.edge][k]===v))return r;
}

function weights([a,b,c,d],p) {
  // Invert the bilinear image projection. #6244 is a slight trapezoid.
  let u=.5,v=.5;
  for(let n=0;n<4;n++){
    const [x,z]=a.map((s,k)=>p[k]-((1-u)*((1-v)*s+v*d[k])+u*((1-v)*b[k]+v*c[k])));
    const [ux,uz]=a.map((s,k)=>(b[k]-s)*(1-v)+(c[k]-d[k])*v);
    const [vx,vz]=a.map((s,k)=>(d[k]-s)*(1-u)+(c[k]-b[k])*u);
    const det=ux*vz-uz*vx;
    u+=(x*vz-z*vx)/det;
    v+=(z*ux-x*uz)/det;
  }
  return [u,v];
}
export function slabFittings105(b,yTop,builder){
  const site=slabInfo105(b);
  if(!site)return;
  const [a,c,d,e]=[0,3,2,1].map(k=>b.p[(site.edge+k)%4]);
  const len=Math.hypot(c[0]-a[0],c[1]-a[1]);
  const tx=(c[0]-a[0])/len,tz=(c[1]-a[1])/len;
  for(const [j,p] of site.marks.entries()){
    const [u,v]=weights(site.roof,p);
    const [x,z]=a.map((s,k)=>(1-u)*((1-v)*s+v*e[k])+u*((1-v)*c[k]+v*d[k]));
    const at=(s,t,y)=>[x+tx*s-tz*t,yTop+y,z+tz*s+tx*t];
    const bright=b.i===6312;
    const bare=b.i===6244;
    if(!bare){
      const r=bright?.81:.76;
      builder.addQuad('plasterClean',at(-r,-r,.1),at(r,-r,.1),at(r,r,.1),at(-r,r,.1),
        [0,0],[.2,0],[.2,.2],[0,.2],[0,1,0],bright?[.86,.89,.92]:[.42,.51,.56],true);
    }
    // Shallow relief below the surveyed parapet. Do not extend an
    // unmeasured stack or alter the footprint for the west access.
    const radius=bare?.31:.265;
    const wall=[.31,.34,.36];
    const top=bare&&(j===0||j===4)?[.37,.38,.35]:bright&&j%3===0?[.29,.34,.38]:[.82,.85,.86];
    for(let i=0;i<12;i++){
      const u=i*Math.PI/6,v=(i+1)*Math.PI/6;
      const ring=(angle,y)=>at(radius*Math.cos(angle),radius*Math.sin(angle),y);
      const left=ring(u,.248),right=ring(v,.248);
      const m=(u+v)/2;
      builder.addQuad('plasterClean',ring(u,.08),ring(v,.08),right,left,
        [0,0],[.05,0],[.05,.05],[0,.05],[Math.cos(m)*tx-Math.sin(m)*tz,0,Math.cos(m)*tz+Math.sin(m)*tx],wall,true);
      builder.addTri('plasterClean',at(0,0,.248),right,left,[.04,.04],[.08,.04],[.08,.08],[0,1,0],top,true);
    }
  }
}

import {Color} from 'three';
import earcut from 'earcut';
import {housePitch62} from './houseSections.js';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Školská 4A, SRF1 and Ortofotomozaika SR © GKÚ Bratislava, NLC.
// No matching frontal panorama available locally. The coloured returns
// resolve the five upstairs axes, the street glazing and both light panels.
// No lettering, merchandise or openings on the hidden returns are assumed.
const rgb=c=>new Color('#'+c).toArray();
const ochre=rgb('bca268'),red=rgb('ba3f5b'),side=rgb('e3a29a'),rear=rgb('bf8667');
const pale=rgb('dedcda'),trim=rgb('adaba9'),baseTrim=rgb('6b5b59'),soffit=rgb('9e938a');
const glass=rgb('364054'),dark=rgb('38323a'),vent=rgb('7a8693'),edge=rgb('686069');
const matches=b=>b?.i===2781&&(b.c==='house'||b.skolska2781&&b.c==='retail')&&
  !b.airborneRoof&&!b.zbgis&&!b.ho?.length&&
  JSON.stringify(b.p)==='[[228.7,349.3],[216.2,340.2],[210.9,347.6],[211,347.8],[210.4,348.8],[217.2,353.8],[217.7,352.8],[222.4,355.5],[223.1,354.1],[224.6,355.1]]';
export function prepareSkolska2781(models){
  const b=models.find(q=>q.i===2781);
  if(!matches(b))return;
  b.c='retail';b.h=8.27;b.surveyRidge=11.50;b.rise=3.23;
  b.rf={m:'hip'};b.r='roofTerra';b.x='#bca268';b.w='plasterClean';
  b.estimate={source:'scan',h:b.h};b.calibrated=false;b.skolska2781=true;
}

function street(f,base){
  const levels=[
    [-2.5,4.32,red,[
      [.89,2.38,-.4,2.95,.16],[4.12,7.14,.61,3.44,.19],
      [7.82,10.60,-.4,3.44,.23],[11.62,14.73,.61,3.44,.17]
    ]],
    [4.32,8.31,ochre,[
      [.98,2.12,5.42,6.99,.23],[3.32,4.47,5.42,6.99,.22],[5.41,6.58,5.42,6.99,.23],
      [8.78,10.24,5.42,6.99,.21],[12.98,14.44,5.42,6.99,.21]
    ]]
  ];
  for(const [lo,hi,col,rows] of levels){
    const lower=lo<0;
    const cells=rows.map(([l,r,b,t,d])=>({l,r,b,t,d}));
    perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,lo,hi,cells,col);
    for(const {l,r,b,t,d} of cells){
      f.side(l,b,t,-d,0,1,trim);f.side(r,b,t,-d,0,-1,trim);
      f.slab(l,r,t,-d,0,[0,-1,0],trim);f.slab(l,r,b,-d,0,[0,1,0],pale);
      f.face(l,r,b,t,-d,glass,'winGlassModern');
      const width=lower?.072:.055;
      for(const x of [l,r-width])f.box(x,x+width,b,t,-d,-d+.044,pale);
      for(const y of [b,t-width])f.box(l,r,y,y+width,-d,-d+.044,pale);
      if(lower){
        const x=(l+r)/2;
        f.box(x-.036,x+.036,b,t,-d,-d+.045,pale);
        if(t>3)f.box(l,r,2.69,2.75,-d,-d+.044,trim);
      }
      if(b>0)f.box(l-.03,r+.03,b-.049,b,-d,.06,pale);
    }
  }
  for(const [l,r] of [[0,.89],[2.38,7.82],[10.60,f.L]])
    f.face(l,r,-2,.44,.009,baseTrim);
  f.box(0,f.L,4.25,4.38,0,.086,trim);
  f.box(0,f.L,8.04,8.30,0,.22,pale);
  f.box(0,f.L,8.28,8.35,.17,.31,edge);
}

function shell(b,builder,base,f,key,tint){
  const xyz=([u,d,h])=>f.p(u,h,d);
  const surface=(k,points,col)=>{
    const ids=earcut(points.flatMap(([u,d])=>[u,d]));
    for(let i=0;i<ids.length;i+=3)
      housePitch62(builder,k,col,...ids.slice(i,i+3).map(j=>xyz(points[j])));
  };
  // Two independent wall rows in the yard. Only the ground floor extends
  // to v=-10.42. Its precise cap is occluded. Use the storey break.
  const ledge=4.32;
  for(let i=1;i<b.p.length;i++){
    const g=localFacade47(b,i,builder,base);
    g.face(0,g.L,-2.5,ledge,0,i===9?side:rear);
  }
  const plan=b.p.map(([x,z])=>[(x-f.x)*f.a+(z-f.z)*f.c,(z-f.z)*f.a-(x-f.x)*f.c,ledge]);
  surface('plasterClean',plan,soffit);
  const a=[0,0,8.38],b1=[f.L,0,8.45],c=[15.39,-8.70,8.45];
  const d=[6.73,-8.70,8.45],e=[6.83,-9.30,8.30],g=[3.35,-8.93,10.72];
  const h=[1.44,-8.72,9.37],i=[1.70,-7.18,9.56],j=[-.10,-7.10,8.30];
  const r=[4.40,-4.40,11.50],s=[15.43,-4.40,11.50];
  // Side hip, front plane, back slope and a short return at the junction
  // with Školská 2. A few decimetres near the valley are interpolated.
  surface(key,[a,b1,s,r],tint);
  surface(key,[s,c,d,r],tint);
  surface(key,[r,d,e,g],tint);
  surface(key,[r,g,h,i,j,a],tint);
  const ring=[a,b1,s,c,d,e,g,h,i,j];
  for(let k=0;k<ring.length;k++){
    const p=ring[k],q=ring[(k+1)%ring.length],bottom=k===0?8.30:ledge;
    const g=localFacade47({p:[f.at(p[0],p[1]),f.at(q[0],q[1])]},0,builder,base);
    builder.addQuad('plasterClean',g.p(0,bottom,0),g.p(g.L,bottom,0),xyz(q),xyz(p),
      [0,0],[g.L/4,0],[g.L/4,q[2]/4],[0,p[2]/4],g.n,k===9?side:k===0?pale:rear);
  }
  // Blue-grey cluster at u=3.4 on all three passes. Its precise use is
  // uncertain. The crest and the top of the housing remain independent.
  f.box(3.14,3.66,10.04,12.17,-3.39,-2.92,vent);
  f.box(3.10,3.70,12.17,12.25,-3.43,-2.88,dark);
}
export function renderSkolska2781(b,builder,base,key,tint){
  if(!matches(b)||!b.skolska2781||b.h!==8.27)return false;
  const f=localFacade47(b,0,builder,base);
  street(f,base);
  shell(b,builder,base,f,key,tint);
  return true;
}

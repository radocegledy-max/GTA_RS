import earcut from 'earcut';
import {buildElevation} from './squareMasonry.js';

// Sobôtka, súp. č. 24. BU Building.1401078, buildingNature=castle.
// Orthogonalised outline of the roofed wings from C 2889/2, in the frame
// of the long eastern wall (BU vertices 2->3). The adjoining C 2889/5
// includes both open yards. Keep the BU ring and its wall IDs intact.
const outline=[
  [1.95,.15],[1.95,17.1],[.82,17.1],[.82,24.45],
  [17.82,24.45],[17.82,24.89],[28.39,24.89],[28.39,24.45],
  [45.35,24.45],[45.35,17.1],[44.68,17.1],[44.68,.15],
  [29.17,.15],[29.17,4.54],[34.55,4.54],[34.55,14.24],
  [25.96,14.24],[25.96,7.3],[20.52,7.3],[20.52,14.24],
  [12.16,14.24],[12.16,4.54],[17.55,4.54],[17.55,.15],
];

function frame(source){
  const [x,z]=source[2], [x1,z1]=source[3], len=Math.hypot(x1-x,z1-z);
  const tx=(x1-x)/len,tz=(z1-z)/len;
  return ([u,v])=>[x+tx*u-tz*(v-25),z+tz*u+tx*(v-25)];
}

// Ground sampling, the picker, the 2D map, the audit and the renderer
// all use the same ring. Source flags belong to seven different walls.
export function manorPlan(plan){
  if(plan.i!==6139 || plan.ref!=='bu/2EA2F6EC-88D7-44B4-89BE-D8FAFD7A2D7E')return plan;
  if(plan.p.length!==7)throw Error('Check the new BU frame of Sobôtka 24');
  const p=outline.map(frame(plan.p)).map(pt=>pt.map(x=>+x.toFixed(4)));
  return {...plan,p,f:[],c:'historic',buFootprint:plan.p};
}

export function prepareSobotkaManor(models){
  for(const b of models){
    if(b.i!==6139 || !b.buFootprint)continue;
    b.sobotkaManor=true;
    b.r='roofTerra';
    b.rf={m:'hip',e:b.p};
    b.x='#ddd6c5';
    // The BU measurement is the highest point above the lowest grade.
    // The division into wall and hip is inferred from the 10.2 m span.
    b.rise=4.2;
    b.h=13-Math.max(0,b.yg-b.y0)-b.rise;
    b.calibrated=true;
  }
}

// Ridge and valley positions traced on Ortofotomozaika SR (GKÚ Bratislava,
// NLC) after registering the eaves to the parcel. The third coordinate is
// the estimated fraction of full roof rise. Each valley is shared by the
// two adjoining slopes, including the returns around the two courtyards.
const ridges={
  south:[4.4,20.72,.80], sw:[7.12,19.65,1], s:[7.12,5.25,1],
  elbowS:[9.54,2.38,.49], endS:[15.29,2.38,.49],
  north:[41.74,20.72,.80], nw:[39.59,19.65,1], n:[39.59,5.25,1],
  elbowN:[37.17,2.38,.49], endN:[31.43,2.38,.49],
  frontS:[21.44,20.72,.80], frontN:[24.98,20.72,.80],
  west:[23.24,10.05,.63], middle:[23.24,17.72,.63],
};
const planes=[
  [0,1,'sw','s'],[1,2,'south','sw'],[2,3,'south'],
  [3,4,'frontS','south'],[4,5,'frontS'],[5,6,'frontN','frontS'],
  [6,7,'frontN'],[7,8,'north','frontN'],[8,9,'north'],
  [9,10,'nw','north'],[10,11,'n','nw'],
  [11,12,'endN','elbowN','n'],[12,13,'endN'],[13,14,'elbowN','endN'],
  [14,15,'nw','n','elbowN'],[15,16,'frontN','north','nw'],
  [16,17,'west','middle','frontN'],[17,18,'west'],
  [18,19,'frontS','middle','west'],['frontS','frontN','middle'],
  [19,20,'sw','south','frontS'],[20,21,'elbowS','s','sw'],
  [21,22,'endS','elbowS'],[22,23,'endS'],[23,0,'s','elbowS','endS'],
];

function hipRoof(b,builder,top){
  const world=frame(b.buFootprint);
  // Extend each orthogonal wall 34 cm, including the re-entrant corners.
  const eaves=outline.map(([u,v],i)=>{
    const a=outline[(i+outline.length-1)%outline.length],c=outline[(i+1)%outline.length];
    return [u-.34*Math.sign(c[1]-a[1]),v+.34*Math.sign(c[0]-a[0]),0];
  });
  const point=key=>typeof key==='number'?eaves[key]:ridges[key];
  const xyz=([u,v,r])=>{
    const [x,z]=world([u,v]);
    return [x,top+r*b.rise,z];
  };
  for(const plane of planes){
    const local=plane.map(point), vertices=local.map(xyz);
    const idx=earcut(local.flatMap(([u,v])=>[u,v]));
    const [[a,c],[d,e]]=local;
    const length=Math.hypot(d-a,e-c), tx=(d-a)/length, tz=(e-c)/length;
    const uv=local.map(([u,v,r])=>[
      ((u-a)*tx+(v-c)*tz)/3.2,
      Math.hypot((u-a)*tz-(v-c)*tx,r*b.rise)/3.2
    ]);
    for(let i=0;i<idx.length;i+=3){
      const j=idx[i],k=idx[i+1],m=idx[i+2];
      builder.addTri(b.r,vertices[j],vertices[k],vertices[m],uv[j],uv[k],uv[m],[0,1,0],null,true);
    }
  }
  for(const [i,p] of eaves.entries()){
    const j=(i+1)%outline.length, q=eaves[j];
    const a=xyz(p),c=xyz(q),under=([x,,z])=>[x,top-.10,z];
    const d=under(c),e=under(a);
    const L=Math.hypot(c[0]-a[0],c[2]-a[2]),n=[(a[2]-c[2])/L,0,(c[0]-a[0])/L];
    builder.addQuad('roofSoffit',e,d,c,a,[0,0],[L,0],[L,.1],[0,.1],n);
    builder.addQuad('roofSoffit',e,d,under(xyz([...outline[j],0])),under(xyz([...outline[i],0])),
      [0,0],[L,0],[L,.34],[0,.34],[0,-1,0]);
  }
}

// No street-facing panorama is available at this address. Plain, recessed
// openings on two inferred levels, without invented crests or inscriptions.
// MV SR point (-2499.54,-920.36) places the entry on the middle east bay.
export function renderSobotkaManor(b,builder,dem){
  const ring=b.p,base=b.yg+.14;
  for(const [i,p] of ring.entries()){
    const q=ring[(i+1)%ring.length], L=Math.hypot(q[0]-p[0],q[1]-p[1]);
    const tx=(q[0]-p[0])/L,tz=(q[1]-p[1])/L;
    const ground=x=>dem.surfaceAt(p[0]+tx*x,p[1]+tz*x)-base;
    const count=L<3?0:Math.round(L/3.38);
    const row=lower=>Array.from({length:count},(_,j)=>{
      const entry=lower&&i===5&&j===1;
      return {x:L*(j+.5)/count,w:entry?1.84:1.13,type:entry?'door':'window'};
    });
    const plan={
      eave:7.6,style:'plain',color:b.x,trim:'#eee9dc',
      floors:[
        {bottom:1.2,top:3.17,openings:row(true)},
        {bottom:4.77,top:6.74,openings:row(false)},
      ],
    };
    buildElevation(builder,plan,b.i,p,[tx,tz],[-tz,0,tx],L,base,b.h,ground);
  }
  hipRoof(b,builder,base+b.h);
}

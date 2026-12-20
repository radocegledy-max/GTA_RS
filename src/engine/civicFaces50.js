import {Color} from 'three';
import {officeFront4657} from './office4657.js';
import {roofBox} from './rimava.js';
import {schoolFace} from './schoolFronts.js';

// SRF1 cross-sections checked against each wall's own photograph.
// Distance is measured from the first end of the original edge. Where
// trees obscure part of a run the visible posts set the remaining pitch.
const plans=new Map();
const color=s=>new Color('#'+s).toArray();
const seq=(x,d,n)=>Array.from({length:n},(_,i)=>x+d*i);
const light=(x,w,b,t,type='light')=>({x,w,b,t,type});
const door=(x,w,t)=>light(x,w,0,t,'door');
const gate=(x,w,t)=>light(x,w,0,t,'gate');
const row=(xs,w,...levels)=>levels.flatMap(([b,t])=>xs.map(x=>light(x,w,b,t)));
const band=(b,t,tint,l=0,r=100)=>({b,t,l,r,color:color(tint)});
const add=(id,edges,tint,cells=[],bands=[],canopy)=>{
  for(const j of edges)plans.set(id+'_'+j,{cells:cells.flat(),bands,color:color(tint),canopy});
};

// Šrobárova. Seven 6 m frames on 2097, nine on 2080. The white
// end lights are taller, with a different transom pitch on each wing.
const peach='d6a095',ivory='e2dedd';
for(const [id,n,walls,blank,ends] of [
  [2097,7,[3,13],[2,4,12,14],[0,6,10,16]],
  [2080,9,[12,27],[0,11,13,26],[2,9,15,24]]
]){
  const small=id===2097;
  const levels=small?[[2.04,3.98],[5.49,7.36],[8.83,10.55]]:[[1.46,3.05],[4.92,6.51],[8.22,9.86]];
  for(const j of walls){
    const L=small?42.55:53.7,step=L/n,shade='a15c55';
    const strips=seq(step,step,n-1).map(u=>band(0,12,shade,u-.26,u+.26));
    add(id,[j],peach,row(seq(step/2,step,n),step-.85,...levels),
      [band(-.5,1.1,'a99186'),band(10.73,12.4,shade),...strips]);
  }
  add(id,blank,ivory,[],[band(9.56,12.3,'ad544e')]);
  for(const j of ends){
    const w=small?4.31:j===2||j===9?3.11:4.51;
    add(id,[j],ivory,row([w/2],w-.22,[1.34,3.76],[4.41,6.97],[7.74,10.43]));
  }
}
add(2097,[17],ivory,row([6.17],11.34,[1.37,3.76],[4.42,7.06],[7.76,10.42]),
  [band(10.78,12.2,'a54f4b')]);
add(2097,[7],ivory,row([4.18],7.66,[1.37,3.76],[4.42,7.06],[7.76,10.42]));

// Úrad práce. The full-height stairwell sits in a solid short end.
const stone='d6c6a9',front=[band(-1,5.61,'c7ae8d')];
add(4657,[8],ivory,[{...light(6.52,2.52,2.12,4.32,'door'),depth:.63},row([6.52],2.08,[7.64,8.98],[10.98,12.31],[14.12,15.46])],
  [...front,band(5.61,15.6,stone,5.04,8.02)],[4.21,8.68,4.76,1.68]);
const office=[[3.69,5.35],[7.26,9.03],[10.83,12.58],[14.09,15.5]];
// Frame 4657_3 and SRF1 agree on twin leaves without a transom.
// The first bay crosses the corner in the survey. Keep its visible
// portion on this side of the cadastral footprint.
add(4657,[3],ivory,[
  [...row([.84],1.54,...office),...row(seq(3.43,2.98,7),2.26,...office)]
    .map(q=>({...q,depth:.29,mullions:[q.x],rail:[]})),
  row(seq(.76,2.98,7),1.08,[1.04,1.61])
],front);
add(4657,[9],ivory,row(seq(2.28,2.98,14),2.38,...office),front);

// Daxnerova. Paired historic windows grouped under a triangular
// pediment. The low door is in the fifth axis, not the middle.
const axes=[2,4.12,7.53,10.04,13.69,15.71];
plans.set('4473_3',{classic:{eave:7.12,color:'#e4d6c8',ground:'#caa997',trim:'#f1e7da',style:'classic',
  floors:[{bottom:.41,top:1.55,openings:axes.map((x,j)=>j===4?door(x,1.24,2.19):{x,w:1.21})},
    {bottom:3.18,top:5.52,openings:axes.map(x=>({x,w:1.27}))}]}});
add(4473,[2],'d9c8b3',row([11.46,14.23],1.29,[3.17,5.51]),[band(-.35,2.41,'b99f8d')]);
add(4473,[4],'d9c8b3',[],[band(-.35,2.41,'b99f8d')]);
for(const [j,xs] of [[0,[4.62,8.91,13.47]],[10,[1.66,4.72,7.77,10.92,14.14]]]){
  add(4947,[j],'e7c7b1',row(xs,1.43,[1.62,2.99],[5.07,6.48]),[band(-.55,1.13,'b56761')]);
}
add(4949,[13],'d8bd81',row([3.67,7.21,10.58,13.97,17.42],1.32,[1.1,2.46],[4.61,5.94]),
  [band(-.7,.76,'ad9a87')]);
add(4949,[14],'d8bd81',[],[band(-.5,3.07,'9d7350')]);
add(4844,[4],'ded8ce',[{...door(2.12,1.65,3.14),rail:[.71]},light(2.1,1.37,5.93,8.02)]);
add(4844,[9],'ded8ce',row([8.11,8.9],.57,[1.19,1.72]));

// Smaller public buildings, depots and courtyards. Do not copy
// the workshop doors over to the opposite gables.
const gray='d7d4d0',blue='bfc6ce';
add(3034,[0],gray,[door(2.47,1.84,2.55),row(seq(5.61,2.93,9),1.16,[1.87,3.22])]);
add(3034,[3],gray,row([3.81,8.15],1.26,[2.73,3.51]));
add(3035,[0],gray,[light(2.04,2.13,.91,2.21),row(seq(4.59,1.87,5),.91,[1.38,2.29])]);
add(3035,[1],gray,[light(2.1,1.31,1.19,2.26)]);
add(3038,[1],blue,row([1.98,5.12,7.09,9.35,11.21,14.33],1.08,[.96,2.55]));
add(3038,[2],blue);
add(3038,[0],blue,[door(1.68,1.03,2.23)]);
add(3038,[3],blue,[door(9.02,1.15,2.68),row([2.31,6.77,11.58,15.58],1.02,[.87,2.51])]);
add(3047,[1],ivory,[row([1.89,6.72],1.35,[1.04,2.23]),gate(11.02,3.72,3.92)]);
add(3047,[0],gray,row(seq(2.62,4.38,6),1.56,[3.49,4.31]));
add(1607,[1],'cfb5a6',[door(.91,1.19,2.19),row([4.06,7.18,9.98],1.57,[1.22,2.67])]);
add(1611,[2],ivory,[light(2.42,3.53,2.84,4.01),light(7.5,5.52,2.84,4.01),light(12.65,3.4,2.84,4.01)]);
add(1613,[2],gray);
// Three short dark lights below the eaves on 1613_3. The recesses
// above Y=2.4 disappear under the gutter. The adjacent gable is blank.
add(1613,[3],gray,[door(10.93,.89,2.04),row([15.49,17.96,20.62],1.28,[2.41,2.98])]);
add(1618,[2],'d6bdb0',[gate(3.83,2.57,2.11),gate(6.87,2.56,2.11)]);
add(1618,[3],ivory,[row([1.65,3.81,5.54,7.4,11.1,13.03,15.06,17.06,18.86],1.28,[1.1,2.31]),
  door(9.42,1.11,2.17),door(20.85,1.14,2.15)]);
add(1618,[4],ivory,row([1.54,3.74,6.24],1.19,[1.1,2.31]));
add(1619,[1],gray,[gate(5.8,2.68,2.49)]);
add(1619,[3],gray,[door(1.28,.97,2.25),door(14.41,.94,2.18),row([5.44,8.56,11.77,17.26],1.49,[2.59,3.06])]);
add(1619,[4],gray,[door(3.92,.93,1.96)]);
add(1619,[5],gray,[gate(4.11,3.23,2.56),gate(11.16,2.92,2.55)]);
add(1620,[0,8],ivory,[light(5.25,.78,1.04,2.64)]);
add(1620,[2],gray,row([1.83,3.37,4.91],.84,[1.03,2.5]));
add(1620,[6],gray,[light(4.2,.83,1.03,2.48)]);
add(1620,[1],ivory,[row([1.56,2.87,4.68,6.11,8.46,9.81,11.42,12.66,18.91,22.94,26.86],.86,[1.06,2.73]),door(15.7,1.75,2.71)]);
add(1620,[10],ivory,row(seq(2.45,1.26,6),.82,[1.42,2.18]));
add(1625,[2],ivory,[gate(2.91,3.31,3.48),gate(8.05,3.36,3.48)],[],[0,10.89,4.13,.58]);
add(1625,[3],ivory,row(seq(2.25,3.87,5),1.67,[2.3,3.51]));
add(1625,[1],gray,row(seq(54.06,3.87,5),1.59,[2.3,3.51]));
add(1626,[2],'d4b8af',[gate(61.89,3.66,3.32),gate(73.48,2.48,3.34)],
  [band(4.19,4.45,'757678')]);
add(3155,[2],blue,[row([2.34,5.83,9.51],1.05,[4.02,5.41]),light(2.28,.98,1.12,2.56),door(5.81,1.12,2.37)],
  [],[4.27,7.38,2.59,.78]);
add(1588,[1],'a2a3a6',[],[band(-.3,1.95,'69564b'),band(1.95,3.68,'875849',13.28,36.61)]);
add(1588,[0],'a2a3a6');
add(3113,[9],'d3c5a6');
// Dobšinského sports hall. Two distinct setbacks on the tall wall.
// The upper bank has a solid pier at U 3.2 and continues above the
// roof of the lower link. SRF1 heights reduced by local grade .42 m.
// The sash subdivisions are estimates. The end beyond U 24.25 is solid.
add(1285,[0],'d7d9de',[
  {...light(12.20,23.70,1.38,2.0),depth:.25},
  {...light(1.67,2.60,3.16,5.6),depth:.19},
  {...light(13.84,20.80,3.16,5.6),depth:.19}
],[band(-.3,1.32,'8f96ad'),band(5.69,6.85,'b9b7cb')]);

// Zimný štadión. Short, low entrance block occupies only the span
// between edges 3 and 7. The main wall behind it continues up to the
// red upper cladding. Retain the surveyed clerestory pitch and lower
// ribbons, including breaks at the service and pedestrian doors.
const brick='ad7263';
const hallBands=[band(10.43,11.31,'6a686a'),band(11.31,16.52,brick)];
for(const j of [0,2]){
  const ribs=seq(2,2.95,19).map(x=>band(.8,16.4,'aba8a6',x-.03,x+.03));
  add(1223,[j],ivory,[light(j===0?55.33:2.06,1.08,4.52,5.87),
    ...(j===2?[gate(23.61,4.5,3.8),gate(30.42,4.48,3.8)]:[])],[...hallBands,...ribs],
    j===2?[20.24,32.87,4.32,.68]:null);
}
add(1223,[1],ivory,[row(seq(2.05,3.02,22),2.78,[5.62,7.56]),
  row([...seq(1.95,3,10),...seq(38.56,3,8)],2.71,[2.43,3.07]),
  door(33.81,2.17,3.07),door(64.85,1.79,3.02)],hallBands);
add(1223,[7],ivory,[row(seq(1.62,3.01,18),2.78,[5.67,7.41]),
  row([2,5,8,11,14,17,20,23,30.88,33.6,47.26],2.13,[2.72,3.63]),
  door(52.13,3.26,2.37)],hallBands);
add(1223,[3],ivory,[light(1.61,2.65,5.69,7.43)],hallBands);
add(1223,[4,5,6],'a8796e',[],[band(3.21,3.58,'755448')]);

export const civicFaceKeys=Object.freeze([...plans.keys()]);
const ids=new Set(civicFaceKeys.map(k=>parseInt(k,10)));
// Úrad práce, Čerenčianska. The side door is reached from the left.
// SRF1 on edge 8: ground 0.30, slabs 1.60 / 2.40, canopy about 5.06.
// Subtract that local ground before fitting to the in-game pavement.
// The riser count, steel sections and hidden support widths are estimates.
function officeSteps(builder,base,[x,z],[a,c],collision){
  const L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  const frame={x,z,dx,dz},concrete=color('c7b9aa'),red=color('804044');
  const box=(l,r,s,t,d,w,col=concrete)=>roofBox(builder,frame,(l+r)/2,d,base+s,base+t,r-l,w,
    col?'plasterClean':'anthraciteMetal',col||undefined);
  const post=(u,s,t,d)=>box(u-.025,u+.025,s,t,d,.05,null);
  const point=(u,y,v)=>[x+u*dx-v*dz,base+y,z+u*dz+v*dx];
  const rail=(l,r,s,t,d)=>{
    for(const h of [.49,.98]){
      const A=point(l,s+h,d),B=point(r,t+h,d),C=point(r,t+h+.05,d),D=point(l,s+h+.05,d);
      builder.addQuad('anthraciteMetal',A,B,C,D,[0,0],[1,0],[1,1],[0,1],[-dz,0,dx]);
      builder.addQuad('anthraciteMetal',B,A,D,C,[0,0],[1,0],[1,1],[0,1],[dz,0,-dx]);
    }
  };
  const flight=(l,r,s,t,count)=>{
    const step=(r-l)/count,rise=(t-s)/count;
    for(let j=0;j<count;j++){
      const u=l+j*step,top=s+(j+1)*rise;
      box(u,u+step,top-.38,top,.64,1.28);
    }
    const n=Math.ceil((r-l)/1.08);
    for(let j=0;j<n;j++){
      const f=j/n,h=s+(t-s)*f;
      post(l+f*(r-l),h-.05,h+1.02,1.24);
    }
    rail(l,r,s,t,1.24);
  };
  flight(-1.49,.94,.02,1.32,9);
  flight(.94,3.64,1.32,1.32,1);
  flight(3.64,4.99,1.32,2.12,5);
  flight(4.99,8.52,2.12,2.12,1);
  for(const u of [.99,3.5,5.16,8.42])box(u-.09,u+.09,-.36,u<4?1.27:2.05,.64,1.19);
  post(8.48,2.04,4.67,1.24);
  post(4.32,1.57,4.67,1.24);
  for(const h of [2.61,3.1])box(8.46,8.50,h,h+.05,.62,1.24,null);
  box(4.2,8.69,4.54,4.8,1.67,.08,red);
  for(const u of [4.23,8.65])box(u-.04,u+.04,4.54,4.8,.82,1.64,red);
  collision?.addPolygon([[-1.49,0],[-1.49,1.28],[8.52,1.28],[8.52,0]].map(
    ([u,v])=>[x+u*dx-v*dz,z+u*dz+v*dx]));
}

// Zimný štadión. The screened service court and raised plant appear
// beside the low annex in GKÚ HRES and in the registered SRF1 cloud.
// U follows the front of the annex from vertex 6 towards vertex 5.
// Screen post pitch, louvres and the hidden side of the plant are
// estimates. Preserve the BU perimeter and add the barriers separately.
function iceCourt(b,builder,base,collision){
  const [x,z]=b.p[6],[a,c]=b.p[5],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
  const frame={x,z,dx,dz};
  const point=(u,v)=>[x+dx*u-dz*v,z+dz*u+dx*v];
  const box=(l,r,s,t,d,w,col)=>roofBox(builder,frame,(l+r)/2,d,base+s,base+t,r-l,w,
    col?'plasterClean':'anthraciteMetal',col&&color(col));
  const barrier=(p,q,half)=>{
    const [X,Z]=point(...p),[A,C]=point(...q),len=Math.hypot(A-X,C-Z);
    const tx=(A-X)/len,tz=(C-Z)/len;
    const at=(u,v)=>[X+tx*u-tz*v,Z+tz*u+tx*v];
    collision?.addPolygon([at(0,-half),at(0,half),at(len,half),at(len,-half)]);
    const side={x:X,z:Z,dx:tx,dz:tz};
    roofBox(builder,side,len/2,0,base-.22,base+2.55,len,.12,'plasterClean',color('696468'));
    roofBox(builder,side,len/2,0,base+2.55,base+2.66,len,.16,'plasterClean',color('9e9590'));
    const count=Math.ceil(len/2.5);
    for(let i=0;i<=count;i++)roofBox(builder,side,len*i/count,0,base-.22,base+2.7,.09,.19,'anthraciteMetal');
  };
  // Not parallel to the cadastral wall. The end by the access road
  // is 2.7 m closer to the main hall than the end at the annex.
  barrier([-23.87,3.26],[0,.56],.095);
  barrier([-23.87,3.26],[-24.55,10.36],.095);
  barrier([-12.44,1.98],[-12.07,5.86],.095);
  // A pair of narrow feet, platform and tall metal cabinet.
  const steel='979eaa',light='c4c6cf';
  for(const u of [-5.39,-1.47])for(const v of [4.23,5.6])box(u-.09,u+.09,-.22,1.64,v,.18);
  box(-6.07,-1.01,1.64,1.86,5,3.17,steel);
  box(-5.4,-1.36,1.86,3.48,4.91,1.52,'62636a');
  box(-5.4,-1.36,3.48,5.28,4.91,1.52,light);
  for(const v of [4.13,5.69]){
    for(let k=0;k<8;k++)box(-5.38,-1.38,1.95+k*.19,2.01+k*.19,v,.05,steel);
    box(-3.42,-3.34,1.86,5.3,v,.06,steel);
  }
  box(-5.46,-1.30,5.28,5.38,4.91,1.63);
  collision?.addPolygon([point(-6.07,3.41),point(-6.07,6.59),point(-1.01,6.59),point(-1.01,3.41)]);

  // Three measured offsets from the low walls, 0.76/0.79/0.83 m.
  // Leave the existing deck inside the parapet. The broad horizontal
  // lip is particularly visible over the red wall in view 1223_4.
  const left=-.83,right=L+.80;
  box(left,right,3.67,3.84,4.73,11.06,'796655');
  box(left,right,3.84,5.06,-.735,.13,'a5a1a1');
  box(left,right,5.06,5.16,-.735,.15);
  for(const [u,col] of [[left+.065,'99969a'],[right-.065,'dfc2a8']]){
    box(u-.065,u+.065,3.84,5.06,4.80,10.94,col);
    box(u-.075,u+.075,5.06,5.16,4.8,10.94);
  }
}

export function renderCivicFace50(b,i,builder,base,dem,collision){
  if(!ids.has(b.i))return false;
  const key=b.i+'_'+i,plan=plans.get(key);
  if(b.office4657&&i>=3&&i<=7)return i!==3||officeFront4657(b,builder,base,dem,collision,plan);
  if(!plan)return false;
  const wall=(j,k,options,model=b)=>schoolFace(model,key,builder,base,dem,null,b.p[j],b.p[k],options);
  if(key==='1285_0'&&b.civicRoof50?.wallLevels?.[0]){
    const {eave,wallLevels}=b.civicRoof50;
    return wall(0,1,plan,{...b,h:b.h+(wallLevels[0]-eave)});
  }
  if(b.i===1223&&i>=4&&i<=6){
    if(i===4){
      wall(4,7,{cells:[],color:color(ivory),bands:hallBands});
      iceCourt(b,builder,base,collision);
    }
    return wall(i,i+1,plan,{...b,h:b.h-12.72});
  }
  const ok=wall(i,(i+1)%b.p.length,plan);
  if(ok&&key==='4657_8')officeSteps(builder,base,b.p[8],b.p[9],collision);
  if(ok&&key==='4844_4'){
    // Daxnerova. Two small upper panes, the remainder of the leaves
    // opaque. The barred fanlight extends across the full door.
    const [x,z]=b.p[4],[a,c]=b.p[5],L=Math.hypot(a-x,c-z),dx=(a-x)/L,dz=(c-z)/L;
    const frame={x,z,dx,dz},pale=color('d2d3d5');
    const fill=(l,r,s,t)=>roofBox(builder,frame,(l+r)/2,-.219,base+s,base+t,r-l,.02,'plasterClean',pale);
    fill(1.31,2.104,.01,1.37);
    fill(2.136,2.93,.01,1.37);
    roofBox(builder,frame,2.12,-.187,base+.01,base+1.37,.032,.018,'anthraciteMetal');
    roofBox(builder,frame,1.99,-.151,base+1.04,base+1.07,.2,.04,'anthraciteMetal');
    roofBox(builder,frame,2.055,-.176,base+.97,base+1.1,.049,.082,'anthraciteMetal');
    for(const [l,r] of [[1.31,1.62],[1.83,1.98],[2.46,2.93]])fill(l,r,1.37,2.24);
    for(const u of [1.56,1.74,1.93,2.12,2.31,2.5,2.69]){
      roofBox(builder,frame,u,-.091,base+2.32,base+3.12,.025,.024,'anthraciteMetal');
    }
  }
  return ok;
}

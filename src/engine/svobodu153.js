import {localFacade47} from './retail47.js';

// L. Svobodu 1741. NORTH frontage measured along 929_13 → 929_0.
// The first two segments in the cadastral outline follow the flight
// and its landing. The pink tower behind them is only 1.73 m deep.
const shafts={15:2,21:6,29:10,33:14,41:19,49:23,53:27};
const fields={13:[0,1],19:[3,4,5],23:[7],25:[8],27:[9],31:[11,12,13],
  35:[15],37:[16],39:[17,18],43:[20],45:[21],47:[22],51:[24,25,26],55:[28,29]};
const wide=[4,8,12,16,17,21,25,29],porches=[25,37,45,55];
const axis=j=>2.20+j*3.60;
export function svoboduShell153(b){
  if(b.i!==929||b.c!=='cinziak'||b.p?.length!==56||b.series?.floors!==8||b.svobodu153)return b;
  const p=b.p.slice(),[X,Z]=p[13],[x,z]=p[0],len=Math.hypot(x-X,z-Z),a=(x-X)/len,d=(z-Z)/len;
  if(len<109.3||len>109.7||!b.series.edges[21]?.landing)return b;
  const at=(u,v)=>[X+a*u-d*v,Z+d*u+a*v];
  // Retain original wall IDs in the inspection data. Lower canopies
  // become a flat wall behind the porch with short collinear joins.
  for(const [key,j] of Object.entries(shafts)){
    const i=+key,u=axis(j);
    p[i-1]=at(u-2.10,0);p[i]=at(u-2.10,1.73);
    p[i+1]=at(u+2.10,1.73);p[i+2]=at(u+2.10,0);
  }
  p[17]=at(11.50,1.54);p[18]=at(11.50,.18);p[19]=at(11.50,0);
  for(const i of [25,37,45]){
    const u=axis(fields[i][0]);
    p[i-1]=at(u-1.94,0);p[i]=at(u-1.82,0);p[i+1]=at(u+1.82,0);p[i+2]=at(u+1.94,0);
  }
  const edges={...b.series.edges},entrances=[];
  for(let i=13;i<56;i++){
    const start=(p[i][0]-X)*a+(p[i][1]-Z)*d;
    const windows=(fields[i]??[]).map(j=>[axis(j)-start,wide.includes(j)?2.05:1.46]);
    edges[i]={windows,balconies:[]};
    if(fields[i])edges[i].surveyKey='929_'+i;
    if(shafts[i]){
      edges[i]={windows:[[1.42,1.08]],cellar:[],balconies:[],landing:true};
      if(i!==15)edges[i].surveyKey='929_'+i;
    }
    if(i===15||porches.includes(i)){
      const x=i===15?1.42:windows.at(-1)[0];
      entrances.push({edge:i,x,confirmed:i!==45});
    }
  }
  return {...b,p,svobodu153:true,series:{...b.series,edges,entrances}};
}

const stone=[.432,.395,.388],pink=[.659,.346,.321],steel=[.171,.144,.159];
// 929_17 shows the elevated doorway, hood and guard. Heights and the
// direction of descent come from SRF1, not the height of the photo.
export function raisedEntry153(b,builder,base,dem,grid,addDoor){
  const f=localFacade47(b,15,builder,base),x=1.42,run=2.64,depth=1.20;
  const ground=dem.surfaceAt(...f.at(1.11,depth+run+.09))-base,top=ground+1.69;
  const [X,Z]=f.at(x,0);
  addDoor(X,base+top,Z,f.n[0],f.n[2],f.a,f.c,Math.atan2(-f.c,f.a),1.11,2.18);
  f.box(.19,3.83,top-.24,top,-.02,depth,stone);
  f.box(.15,3.85,top+2.56,top+2.74,-.02,1.51,pink);
  for(const t of [.22,3.76])f.box(t-.075,t+.075,ground-.30,top-.24,.03,depth,pink);
  // Individual nosings are below scan resolution. Divide the measured
  // rise/run into equal treads, retaining the actual landing level.
  for(let j=0;j<9;j++){
    const y=top-(j+1)*.169;
    f.box(.19,2.20,ground-.24,y,depth+j*run/9,depth+(j+1)*run/9,stone);
  }
  for(const u of [.25,2.14]){
    for(let j=0;j<=9;j++){
      const d=depth+j*run/9,y=top-1.69*j/9;
      f.box(u-.023,u+.023,y-.13,y+.88,d-.024,d+.024,steel);
    }
    // Continuous sloping rail along the surveyed flight.
    const A=depth,B=depth+run,h=top+.89,k=ground+.89;
    for(const side of [-1,1]){
      const t=u+side*.028;
      const pts=[f.p(t,h-.06,A),f.p(t,k-.06,B),f.p(t,k,B),f.p(t,h,A)];
      builder.addQuad('plasterClean',...(side>0?pts.reverse():pts),[0,0],[1,0],[1,1],[0,1],
        [side*f.a,0,side*f.c],steel);
    }
    for(const offset of [0,-.06]){
      const pts=[f.p(u-.028,h+offset,A),f.p(u-.028,k+offset,B),
        f.p(u+.028,k+offset,B),f.p(u+.028,h+offset,A)];
      const l=Math.hypot(run,1.69),s=offset===0?1:-1;
      builder.addQuad('plasterClean',...(s<0?pts.reverse():pts),[0,0],[1,0],[1,1],[0,1],
        [s*f.n[0]*1.69/l,s*run/l,s*f.n[2]*1.69/l],steel);
    }
  }
  for(let j=0;j<=8;j++){
    const u=2.14+j*.20;
    f.box(u-.019,u+.019,top,top+.87,depth-.075,depth-.032,steel);
  }
  f.box(2.12,3.78,top+.86,top+.91,depth-.079,depth-.026,steel);
  for(const [l,r,d,e] of [[.19,3.83,0,depth],[.19,2.20,depth,depth+run]])
    grid.addPolygon([f.at(l,d),f.at(l,e),f.at(r,e),f.at(r,d)]);
}

import {localFacade47} from './retail47.js';

// Sedliacka 123/14–16. Stationing along p[18] → p[6]. At heights
// 8–19 m the two stair/lift enclosures project ~1.7 m from the wall.
// The L-shaped map extensions run to 5.2–5.4 m, mostly behind trees
// at pavement level. On the other side only the two low hoods project.
const U=[25.78,25.78,27.60,27.77,29.72,29.72,0,0,29.48,29.31,26.13,25.99,
  11.46,11.31,8.13,8,7.86,0,0,7.78,7.78,9.60,9.77,11.72,11.72];
const runs={5:[8,9],7:[9,8],9:[7],11:[6,5,4,3],13:[2],16:[1,0],18:[0,1],24:[3,4,5,6]};
const street=[.745,.603,.482],court=[.85,.741,.627],red=[.598,.118,.124],
  wing=[.655,.392,.161],stone=[.414,.364,.326],shadow=[.343,.093,.083];
const length=(b,i)=>Math.hypot(b.p[i+1][0]-b.p[i][0],b.p[i+1][1]-b.p[i][1]);
const porch=(edge,x,span)=>({edge,x,confirmed:true,...(span?{span}:{})});

export function prepareSedliacka151(b){
  if(b.c!=='cinziak'||!b.blockRoof||b.rf?.m!=='flat'||b.p.length!==25||b.h<19.27||b.h>20.9||
     b.p[18][0]!==-1218.2||b.p[6][1]!==278.7)return;
  // The left entrance in map order crosses the joint of 945_13/14.
  const entrances=[porch(9,1.71),porch(13,1.56,length(b,13)+length(b,14))];
  b.series={...b.series,family:'Sedliacka 123',floors:6,sill:3.74,pitch:2.8,
    basement:stone,serviceBand:[1.34,2.12],approach147:true,sedliacka151:true,entrances};
}

export function sedliackaShell151(b){
  if(!b.series?.sedliacka151||b.sedliacka151)return b;
  const p=b.p.slice(),[x,z]=p[18],[X,Z]=p[6],L=Math.hypot(X-x,Z-z),a=(X-x)/L,c=(Z-z)/L;
  if(L<36.7||L>37.3)return b;
  const at=(u,v)=>[x+a*u-c*v,z+c*u+a*v];
  // Retain original edge identifiers while flattening the two upper
  // vestibule faces and extending the return of the shorter lift.
  for(const i of [0,1,2,3,4,5,19,20,21,22,23,24]){
    p[i]=at(U[i],i>=1&&i<=4||i>=20&&i<=23?1.69:0);
  }
  for(let i=8;i<=16;i++)p[i]=at(U[i],-11.31+.08*U[i]/L);
  const edges={...b.series.edges};
  for(const [k,axes] of Object.entries(runs)){
    const i=Number(k),back=i>=7&&i<=16;
    const windows=axes.map(j=>{
      const u=2.55+3.6*j;
      const x=back?(i===7?36.86:U[i])-u:u-U[i];
      return [x,[0,2,4,5,7,9].includes(j)?2.04:1.47];
    });
    edges[i]={windows,balconies:[]};
  }
  return {...b,p,sedliacka151:true,series:{...b.series,edges,entrances:[porch(9,1.56),porch(13,1.56)]}};
}

export function paintSedliacka151(b,i,L,H,stripe){
  const bays=[],back=i>=7&&i<=16;
  const add=(axis,row,x,w,y,t,n)=>bays.push({axis,row,kind:'window',source:'survey',cellar:row<0,
    l:x-w/2,r:x+w/2,b:y,t,balcony:false,deck:0,skol60:true,panes:n});
  const hood=i===9||i===13;
  if(hood)stripe(0,L,2.86,H,red);
  // Only the left strip of each stair projection contains glazing.
  // Lower landings behind vegetation have no usable observations.
  if(i===1||i===20){
    for(let k=i===1?1:2;k<=5;k++)add(0,k,1.18,1.05,1.50+2.8*k,3.38+2.8*k,1);
  }
  for(const [n,j] of (runs[i]??[]).entries()){
    const [x,w]=b.series.edges[i].windows[n];
    for(let row=0;row<6;row++){
      const y=3.74+2.8*row;
      add(j,row,x,w,y+(hood?.50:0),y+1.45,w>1.82?3:2);
    }
    // Only the independently recessed lower lights are included.
    if((back?[3,5,6,8,9]:[3,4,5,6,9]).includes(j))add(j,-1,x,w,1.34,2.29,w>1.82?3:2);
  }
  const stair=i<=4||i>=19&&i<=23;
  return {paint:stair?red:i===6?wing:back?court:street,bays};
}

export function sedliackaEntry151(b,i,x,builder,base,dem,grid,addDoor){
  if(i!==9&&i!==13)return false;
  const f=localFacade47(b,i,builder,base),d=1.64,half=1.61;
  // Side walls at 1.30 m and the outer rim at 1.64, elevations
  // 2.46–2.78. No unambiguous stair rise behind the jambs in SRF1.
  const grade=dem.surfaceAt(...f.at(x,d+.08))-base;
  f.box(x-half,x+half,grade-.28,grade+.025,-.03,d,stone);
  for(const sign of [-1,1]){
    const u=x+sign*(half-.08);
    f.box(u-.08,u+.08,grade-.24,2.49,-.02,1.32,sign===1?shadow:court);
  }
  f.box(x-1.74,x+1.74,2.49,2.78,-.02,d,court);
  const [X,Z]=f.at(x,0);
  addDoor(X,base+grade+.025,Z,f.n[0],f.n[2],f.a,f.c,Math.atan2(-f.c,f.a),1.45,2.22);
  grid.addPolygon([f.at(x-half,0),f.at(x-half,d),f.at(x+half,d),f.at(x+half,0)]);
  return true;
}

import {localFacade47} from './retail47.js';
import {wallCourses} from './estateFacades50.js';
import {schoolBay60} from './estateFacades60.js';

// Malohontská 1532/11–31. The street is handled by estateFacades65.
// The parking-side SRF1 pass places the pavement itself at +4 to +5 m.
// Read rises relative to the foot of EACH flight, never as extra floors.
// Columns: ring size, first and past-last wall, rises, landing depths,
// distances to bottom tread. Counts are inferred from the measured rises.
const courts={
  2229:[22,0,9,[.68,.94],[1.02,1.08],[2.28,2.88]],
  2230:[15,4,14,[.55,.54],[1.18,1.14],[2.10,2.22]],
  2231:[25,0,10,[.76,.88],[1.02,1.06],[2.33,2.73]],
  2232:[28,19,28,[.97,.98,.79],[1.12,1.23,1.16],[2.80,2.82,2.49]],
  2233:[25,2,11,[.88,.88],[1.14,1.13],[2.72,2.74]]
};
const grey=[.527,.547,.603],blue=[.302,.355,.417],mid=[.415,.439,.505];
const blush=[.552,.137,.216],wine=[.49,.035,.071],pale=[.77,.79,.78];
const stone=[.442,.424,.393],dark=[.209,.226,.275];

export function courtShell130(b){
  const cfg=courts[b.i];
  if(!cfg||b.court130||b.c!=='cinziak'||!b.foldedRim||b.h<18.4||b.p.length!==cfg[0])return b;
  const [,first,stop,rises,landings,toes]=cfg;
  // The mapped protrusions stop at canopy height. Relocate them on a
  // drawing copy only. Keep the ring order and all street indices.
  const p=b.p.slice(),start=p[first],end=p[stop%p.length];
  const L=Math.hypot(end[0]-start[0],end[1]-start[1]);
  if(Math.abs(L-18*rises.length-1.1)>.65)return b;
  for(let i=first+1;i<stop;i++){
    const t=(i-first)/(stop-first);
    p[i]=start.map((v,j)=>v+(end[j]-v)*t);
  }
  const flights=rises.map((rise,j)=>({
    x:L/2+18*(j-(rises.length-1)/2),rise,landing:landings[j],toe:toes[j]
  }));
  return {...b,p,rf:{...b.rf,e:p},court130:{first,stop,start,end,L,flights}};
}

// Two deep stacks per section. The middle pair and split white parapet
// are visible in 2230_9. Repeat the measured 3.60 m module through areas
// hidden by the trees. The clear depth of each recess is about 1.2 m.
export function courtOpenings130({flights}){
  const cells=[];
  for(const {x} of flights)for(let k=-2;k<=2;k++){
    const loggia=Math.abs(k)===2,u=x+k*3.6;
    for(let row=0;row<6;row++){
      if(k===0&&row===0)continue;
      const s=2.03+2.8*row;
      cells.push(loggia?
        {l:u-1.49,r:u+1.49,b:s-.82,t:s+1.54,row,skol60:true,panes:3,
          balcony:true,recess:1.19,paint:blue,slabPaint:grey,deck:3.10,reach:.215,panel:pale}:
        {l:u-1.08,r:u+1.08,b:s,t:s+1.49,row,skol60:true,panes:3});
    }
  }
  return cells;
}

function porch(f,{x,rise,landing,toe},grade,base,grid,addDoor){
  const y=grade+rise,n=Math.round(rise/.16),width=1.78;
  const steps=[...Array(n)].map((_,j)=>j===0?landing:landing+(toe-landing)*j/(n-1));
  for(let j=0;j<n;j++){
    f.box(x-width,x+width,grade-.41,y-rise*j/n,j?steps[j-1]:-.01,steps[j],stone);
  }
  // Returns on both sides of the raised landing. The covered stair is
  // solid for cars. It is not a through portal to the other street.
  grid.addPolygon([f.at(x-2.08,0),f.at(x-2.08,landing),f.at(x-width,landing),f.at(x-width,toe),
    f.at(x+width,toe),f.at(x+width,landing),f.at(x+2.08,landing),f.at(x+2.08,0)]);
  for(const sign of [-1,1]){
    const u=x+sign*1.93;
    f.box(u-.15,u+.15,grade-.42,y+2.54,-.01,landing,wine);
  }
  const [X,Z]=f.at(x,0);
  addDoor(X,base+y,Z,f.n[0],f.n[2],f.a,f.c,Math.atan2(-f.c,f.a),1.96,2.32);
  // A gable projects about 2.75 m. Steps run under the roof, whose
  // eaves are lower than the next dwelling sill. Close the soffit too.
  for(const side of [-1,1]){
    const u=x+2.19*side,eave=y+2.57,ridge=y+3.33;
    const P=(d,dy)=>[f.p(x,ridge+dy,d),f.p(u,eave+dy,d)];
    const quad=(p,n)=>f.builder.addQuad('burgundyRoof',...p,[0,0],[1,0],[1,1],[0,1],n,null,true);
    const [A,B]=P(-.02,0),[C,D]=P(2.76,0),[a,b]=P(-.02,-.12),[c,d]=P(2.76,-.12);
    quad([A,B,D,C],[0,1,0]);quad([a,b,d,c],[0,-1,0]);
    quad([C,D,d,c],f.n);quad([B,D,d,b],[side*f.a,0,side*f.c]);
  }
}

export function renderCourt130(b,builder,base,dem,grid,addDoor,trim,glass,iron){
  const {start,end,L,flights}=b.court130,wall={...b,p:[start,end]};
  const f=localFacade47(wall,0,builder,base);
  const cells=courtOpenings130(b.court130);
  const patches=[[0,L,-3,1.10,dark],[0,L,1.10,3.67,blue],[0,L,3.67,6.43,mid]];
  for(const flight of flights){
    const {x,toe}=flight,grade=dem.surfaceAt(...f.at(x,toe))-base;
    porch(f,flight,grade,base,grid,addDoor);
    patches.push([x-1.52,x+1.52,3.67,b.h,blue]);
    for(const y of [6.32,9.12])patches.push([x-.60,x+.60,y,y+1.31,blush]);
  }
  wallCourses(L,-3,b.h,cells,patches,grey,f.face);
  const put=(pool,u,y,d,w,h,depth)=>{
    const [X,Z]=f.at(u,d);
    pool.pushBox(X,base+y,Z,w,h,depth,Math.atan2(-f.c,f.a));
  };
  for(const cell of cells){
    const {l,r,b:y,t}=cell;
    if(cell.balcony){
      put(iron,(l+r)/2,y+.55,.16,.065,1.05,.07);
    }else{
      f.side(l,y,t,0,-.14,1,grey);f.side(r,y,t,-.14,0,-1,grey);
      f.slab(l,r,y,-.14,0,[0,1,0],grey);f.slab(l,r,t,0,-.14,[0,-1,0],grey);
    }
    schoolBay60(wall,0,cell,builder,base,put,trim,glass,iron);
  }
}

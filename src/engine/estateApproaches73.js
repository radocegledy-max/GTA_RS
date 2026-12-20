import {localFacade47} from './retail47.js';
// The ground-level service doors on 4885_9 and _13 in the photo atlas
// face the opposite way to the three stepped approaches in SRF1.
// Keep those doors. The eastern cadastral projections contain only
// the treads and the canopies, not shafts extending to the roof.
const rows={
  4885:{vertices:29,front:[19,23,27],rise:1.76,landing:1.17,run:.29,width:3.26},
  3333:{vertices:13,front:[2,7],rise:.32,landing:1.08,run:.36,width:2.86}
};
function section(b){
  const row=rows[b.i];
  if(row&&b.c==='cinziak'&&b.series?.floors===5&&b.p?.length===row.vertices)return row;
}
const len=(a,c)=>Math.hypot(a[0]-c[0],a[1]-c[1]);
function cut(b,i){
  const p=b.p,k=b.i===3333&&i===2?3:i;
  const [x,z]=p[i],[a,d]=p[k+1],w=len(p[i],p[k+1]);
  const tx=(a-x)/w,tz=(d-z)/w;
  const depth=([u,v])=>(u-x)*tz-(v-z)*tx;
  const back=Math.min(depth(p[i-1]),depth(p[(k+2)%p.length]))-.073;
  const range=b.i===3333?[1.15,1.52]:[2.95,3.32];
  if(w<3.61||w>4.22||back<range[0]||back>range[1])return;
  return {i,k,x,z,tx,tz,w,back};
}

export function prepareApproaches73(models){
  for(const b of models){
    const row=section(b);
    if(!row||b.approach73)continue;
    const runs=row.front.map(i=>cut(b,i));
    if(runs.some(r=>!r))continue;
    const edges={...b.series.edges};
    const entrances=(b.series.entrances??[]).filter(d=>!row.front.includes(d.edge));
    for(const {i,k,w,back} of runs){
      edges[i]={windows:[],cellar:[],balconies:[]};
      const d={edge:i,x:w/2,confirmed:true,setback73:back};
      if(i!==k)d.span=len(b.p[i],b.p[k])+len(b.p[k],b.p[k+1]);
      entrances.push(d);
    }
    const series={...b.series,edges,entrances};
    if(b.i===3333)series.entrance=entrances[0];
    b.series=series;
  }
}

// The low steps outside Rožňavská 862 have three measurable levels
// at +.07, +.23 and +.39. Gorkého 1674 has eleven 16 cm risers from
// roughly -.22 to +1.54. The game places the foot on the local DEM.
// Return a matching offset to callers using the unmodified map ring.
export function stairProfile73(b,e){
  const row=section(b);
  if(!row||!row.front.includes(e.i))return;
  const door=b.series.entrances?.find(d=>d.edge===e.i);
  if(!door?.setback73)return;
  return [row.rise,row.width,row.landing,b.approach73?0:door.setback73,0,row.run];
}

export function approachShell73(b){
  const row=section(b);
  if(!row||b.approach73)return b;
  const p=b.p.slice(),edges={...b.series.edges},entrances=b.series.entrances?.map(q=>({...q}));
  for(const i of row.front){
    const run=cut(b,i),door=entrances?.find(d=>d.edge===i);
    if(!run||!door?.setback73)return b;
    const {x,z,tx,tz,k,w,back}=run;
    const at=u=>[x+tz*back+tx*u,z-tx*back+tz*u];
    p[i]=at(0);
    if(k!==i){
      p[k]=at(w-.09);
      door.span=w;
    }
    p[k+1]=at(w);
  }
  // 4885_4 and _5 break one bay exactly at the middle. Move the
  // redundant vertex within the same face without losing an index.
  if(b.i===4885){
    const [x,z]=p[4],[u,v]=p[5],left=len(p[4],p[5]),w=len(p[4],p[6]);
    if(w<3.01||w>3.18)return b;
    const scale=(w-.16)/left;
    p[5]=[x+(u-x)*scale,z+(v-z)*scale];
    edges[4]={windows:[],cellar:[],balconies:[]};
    const door=entrances.find(e=>e.edge===4);
    if(door)door.span=len(p[4],p[5])+len(p[5],p[6]);
  }
  return {...b,p,series:{...b.series,edges,entrances},approach73:true};
}

const ivory=[.828,.792,.715],grey=[.244,.256,.324],ochre=[.747,.246,.093];
function landing(x,w,b,h,row){
  return {axis:0,l:x-w/2,r:x+w/2,b,t:b+h,row,source:'survey',kind:'window',
    skol60:true,panes:3,deck:0,balcony:false};
}
export function approachWall73(b,i,L,stripe){
  if(!b.approach73)return;
  const door=b.series.entrances.find(d=>d.edge===i);
  if(!door)return;
  const bays=[];
  if(b.i===3333){
    // Both openings are centred over the portal after correcting
    // the local origin, which is shifted together with the other axes.
    stripe(0,L,0,2.95,b.series.loggia);
    for(let j=0;j<4;j++)bays.push(landing(door.x,1.98,3.86+2.86*j,1.31,j+1));
    return {paint:b.series.tint[0],bays};
  }
  if(i===4){
    // The full height colour section on this split front confirms
    // three ochre levels. Railing details follow 4885_9 and _13.
    stripe(0,L,0,2.88,grey);
    stripe(0,L,2.88,11.45,ochre);
    for(let j=0;j<5;j++){
      const y=2.93+2.87*j;
      bays.push({axis:0,l:door.x-1.12,r:door.x+1.12,b:y,t:y+2.42,row:j,source:'survey',
        kind:'window',detail56:'core',deck:2.42,balcony:true});
    }
    return {paint:ivory,bays};
  }
  if(i===9||i===13)return;
  stripe(0,L,0,2.88,grey);
  stripe(.08,L-.08,0,4.27,[.741,.635,.454]);
  for(let j=0;j<4;j++)bays.push(landing(door.x,2.37,5.08+2.87*j,1.06,j+1));
  return {paint:ivory,bays};
}

// Gorkého 1674. Both atlas views stop below the roof. The ends have
// different paint boundaries and different fittings on their plinths.
// Distances here are along the gable, relative to its own SRF1 plane.
export function gorkehoEnd143(b,i,stripe,builder,base,amber){
  const f=localFacade47(b,i,builder,base),{p,n}=f;
  const steel=[.419,.447,.509],dark=[.137,.158,.205],pearl=[.783,.76,.731];
  if(i===1){
    stripe(1.59,7.23,6.11,14.53,[.594,.612,.617]);
    stripe(4.78,10.43,2.95,11.50,amber);
    f.box(10.03,11.16,.5,1.14,-.013,.32,dark);
    f.face(10.10,11.09,.57,1.07,.325,steel);
    return;
  }
  stripe(2.16,7.83,6.11,14.48,[.594,.612,.617]);
  stripe(5.35,11.03,2.92,11.43,amber);
  f.box(7.10,7.89,.52,1.38,-.013,.29,steel);
  f.face(7.14,7.85,.56,1.34,.296,pearl);
  // One dish on 4885_16, on the orange panel. The sample cluster at
  // 3.3–4.26 m is well in front of the plaster. Tilt is approximate.
  const x=10.72,y=3.76,mid=p(x,y,.505);
  f.box(x-.04,x+.04,y-.31,y+.07,-.005,.517,dark);
  const rim=t=>p(x+.427*Math.cos(t),y+.463*Math.sin(t),
    .623-.051*Math.cos(t)-.132*Math.sin(t));
  const front=[n[0]*.949+f.a*.111,.294,n[2]*.949+f.c*.111];
  for(let k=0;k<20;k++){
    const a=rim(k*Math.PI/10),c=rim((k+1)*Math.PI/10);
    builder.addTri('plasterClean',mid,a,c,[.5,.5],[1,0],[0,1],front,pearl,true);
    builder.addTri('plasterClean',mid,c,a,[.5,.5],[0,1],[1,0],front.map(v=>-v),steel,true);
  }
}

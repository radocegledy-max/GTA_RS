import {localFacade47} from './retail47.js';

// Gorkého 319/29–31 and Daxnerova 490/38–40. SRF1 through the two
// short plan projections shows a porch at ground level only. Above
// that the ten 3.60 m axes are in one plane. On the other side the
// stairs have a single tall strip of glazing (4798_15 and 4799_2).
const twin={
  4798:{n:17,end:14,rear:15,front:[4,7,9,11,13],sill:1.04,rise:.32,
    depth:1.98,side:1.08,cover:2.79,off:.73,tone:[.64,.369,.283],field:[.788,.646,.598]},
  4799:{n:16,end:13,rear:2,front:[4,6,8,10,12],sill:1.23,rise:.21,
    depth:1.24,side:1.12,cover:2.87,off:.73,tone:[.68,.176,.208],field:[.713,.677,.62]}
};
const white=[.878,.865,.844],smoke=[.373,.371,.36],rail=[.243,.218,.193];
const centre=(length,j)=>length/2+(j-4.5)*3.60;
function width(b,i){const [x,z]=b.p[i],[X,Z]=b.p[(i+1)%b.p.length];return Math.hypot(X-x,Z-z);}

export function preparePair148(b){
  const cfg=twin[b.i];
  if(!cfg||b.c!=='cinziak'||b.p.length!==cfg.n||b.h<14.3||b.h>17.2)return;
  // Positions relative to the original cadastral edges for inspection.
  const [x,z]=b.p[4],[X,Z]=b.p[cfg.end],L=Math.hypot(X-x,Z-z);
  if(L<37||L>38)return;
  const edges={...b.series?.edges};
  const entrances=[cfg.front[1],cfg.front[3]].map((edge,j)=>{
    const [u,v]=b.p[edge];
    const axis=centre(L,j?7:2)-((u-x)*(X-x)+(v-z)*(Z-z))/L;
    edges[edge]={windows:[[axis,2.15]],entryAxes:[0],balconies:[]};
    return {edge,x:axis+cfg.off,confirmed:true};
  });
  if(b.i===4798){b.h=14.55;b.blockHeight=14.55;b.calibrated=false;b.estimate={source:'scan',h:14.55};}
  b.series={...b.series,floors:5,sill:cfg.sill,pitch:2.80,family:'Gorkého a Daxnerova',
    approach147:true,paired148:true,entrances,edges};
}

export function pairShell148(b){
  if(!b.series?.paired148||b.pair148)return b;
  const cfg=twin[b.i],p=b.p.slice(),[x,z]=p[4],[X,Z]=p[cfg.end];
  const L=Math.hypot(X-x,Z-z),a=(X-x)/L,c=(Z-z)/L;
  if(L<37||L>38)return b;
  const at=u=>[x+a*u,z+c*u];
  const edges={...b.series.edges},entrances=[];
  const front=cfg.front;
  const stations={[4]:0,[cfg.end]:L};
  for(const [k,j] of [[1,2],[3,7]]){
    const mid=centre(L,j),i=front[k];
    stations[i]=mid-1.83;stations[i+1]=mid+1.83;
    stations[front[k-1]+1]=mid-1.98;stations[front[k+1]]=mid+1.98;
    if(i>front[k-1]+2)stations[i-1]=mid-1.90;
    entrances.push({edge:i,x:1.83+cfg.off,confirmed:true});
  }
  for(let i=5;i<cfg.end;i++)p[i]=at(stations[i]);
  for(let i=4;i<cfg.end;i++){
    const k=front.indexOf(i),start=stations[i];
    const axes=([[0,1],[2],[3,4,5,6],[7],[8,9]])[k]??[];
    const windows=axes.map(j=>[centre(L,j)-start,2.15]);
    const entryAxes=k===1||k===3?[0]:[];
    const decks=axes.flatMap((j,t)=>[0,4,5,9].includes(j)?[t]:[]);
    edges[i]={...edges[i],windows,entryAxes,balconies:decks};
  }
  const span=width(b,cfg.rear);
  edges[cfg.rear]={...edges[cfg.rear],windows:[0,1,3,4,5,6,8,9].map(j=>[centre(span,j),2.13])};
  return {...b,p,series:{...b.series,edges,entrances},pair148:cfg};
}

export function paintPair148(b,i,source,L,H,stripe){
  const {front,rear,tone,field}=b.pair148,back=i===rear,gork=b.i===4798;
  const plinth=gork?[.45,.284,.221]:[.367,.378,.433];
  stripe(0,L,0,2.99,plinth);
  if(back){
    for(const j of [2,7]){
      const x=centre(L,j);
      stripe(x-1.82,x+1.82,0,H,gork?[.56,.433,.366]:tone);
    }
  }
  const bays=[];
  for(const c of source){
    if(c.kind==='entrance')continue;
    const x=(c.l+c.r)/2,y=b.series.sill+2.8*c.row;
    if(back&&!gork&&c.axis===7&&c.row===0)continue;
    const narrow=back?(gork?c.axis<2:c.axis===6):gork?i===9||i===13:i===4;
    if(c.row===0&&narrow){
      // Short narrow lights in the low service bays of 4798_9, 4798_13,
      // 4799_4 and both rear views.
      for(const offset of [-.86,0,.86])bays.push({...c,l:x+offset-.23,r:x+offset+.23,
        b:y+.21,t:y+1.38,skol60:true,panes:1});
      continue;
    }
    const deck=front.includes(i)&&b.series.edges[i].balconies.includes(c.axis);
    if(deck&&c.row>0){
      const half=Math.min(1.47,x-.12,L-x-.12);
      if(c.row===1)stripe(x-half-.18,x+half+.18,2.99,H,gork?[.689,.468,.415]:tone);
      bays.push({...c,l:x-half,r:x+half,b:y-.78,t:y+1.68,deck:2*half,balcony:true,pair148:true});
    }else{
      bays.push({...c,b:y,t:y+1.47,balcony:false,deck:0,skol60:true,panes:c.r-c.l>1.82?3:2});
    }
  }
  return {paint:field,bays};
}

export function pairLoggia148(b,i,c,builder,base,box,trim,glass){
  const f=localFacade47(b,i,builder,base),{l,r,b:y,t}=c;
  const w=r-l,d=-1.12,col=b.pair148.field;
  f.face(l,r,y,t,d,col);
  f.side(l,y,t,d,0,1,col);f.side(r,y,t,0,d,-1,col);
  f.slab(l,r,y,0,d,[0,1,0],smoke);
  f.slab(l,r,t,d,0,[0,-1,0],white);
  // The door handing is not resolved behind the deep parapets.
  box(glass,(l+r)/2,y+1.46,d+.03,w-.42,1.52,.04);
  for(const u of [l+.19,(l+r)/2,r-.19])box(trim,u,y+1.46,d+.06,.05,1.59,.05);
  for(const h of [y+.69,y+2.23])box(trim,(l+r)/2,h,d+.06,w-.37,.055,.05);
  f.box(l,r,y,y+.94,-.17,-.048,b.i===4799?b.pair148.tone:[.672,.458,.412]);
  f.box(l,r,y+1.02,y+1.06,-.13,-.06,rail);
}

export function rear148(b,builder,base){
  const f=localFacade47(b,b.pair148.rear,builder,base);
  for(const j of [2,7]){
    const x=centre(f.L,j),lo=b.i===4798?1.56:1.94,hi=lo+11.20;
    f.face(x-.57,x+.57,lo,hi,.014,undefined,'winGlassModern');
    for(let k=0;k<4;k++){
      const u=x-.57+.38*k;
      f.box(u-.026,u+.026,lo,hi,.02,.061,white);
    }
    for(let k=0;k<=8;k++){
      const y=lo+1.40*k;
      f.box(x-.59,x+.59,y-.033,y+.033,.019,.067,white);
    }
  }
}

export function entry148(b,i,x,builder,base,dem,grid,addDoor){
  const {front,off,tone,rise,cover,side,depth}=b.pair148;
  if(i!==front[1]&&i!==front[3])return false;
  const f=localFacade47(b,i,builder,base),u=x-off;
  const ground=dem.surfaceAt(...f.at(u,depth+.34))-base;
  // The two shallow rises are measured in the same strip as the
  // pavement. The portal is right of centre inside the covered area.
  f.box(u-1.81,u+1.81,ground-.4,ground+rise,-.02,side,smoke);
  f.box(u-1.81,u+1.81,ground-.4,ground+rise/2,side,side+.39,smoke);
  for(const sign of [-1,1]){
    const v=u+sign*1.83;
    f.box(v-.09,v+.09,ground-.28,ground+cover,-.015,side,tone);
  }
  f.box(u-2.23,u+2.23,ground+cover-.19,ground+cover,-.025,depth,tone);
  f.box(u-2.24,u+2.24,ground+cover,ground+cover+.053,-.02,depth+.02,rail);
  grid.addPolygon([f.at(u-1.92,0),f.at(u-1.92,side+.39),f.at(u+1.92,side+.39),f.at(u+1.92,0)]);
  const [X,Z]=f.at(x,0);
  addDoor(X,base+ground+rise,Z,f.n[0],f.n[2],f.a,f.c,Math.atan2(-f.c,f.a),1.44,2.18);
  return true;
}

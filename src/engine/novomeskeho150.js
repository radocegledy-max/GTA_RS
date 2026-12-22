import {localFacade47} from './retail47.js';

// L. Novomeského 1735/2–8, outer wall in 931_1…21. SRF1 measures
// four projections at 9.1, 23.5, 41.5, 55.9 m. The second return is
// shorter than the cadastral outline and the bay at 48.7 is only a
// hood (931_15), the same as the one at 16.3 (931_5).
const cores=[3,7,11,19],front=[0,0,7.1,7.1,11.1,11.1,21.5,21.5,25.5,25.5,
  39.5,39.5,43.5,43.5,46.74,46.89,50.51,50.66,53.9,53.9,57.9,57.9];
const fields={1:[0,1],5:[3,4,5],9:[7,8,9,10],13:[12],15:[13],17:[14],21:[16,17]};
const projecting=[2,6,11,15],inset=[0,8,9,17];
const deckStart=[0,44.55,59.02],deckEnd=[44.55,59.02,66.1];
const ochre=[.669,.422,.155],white=[.863,.846,.807],grey=[.585,.595,.635],
  red=[.558,.181,.235],pink=[.738,.322,.41],stone=[.483,.464,.42],metal=[.183,.154,.147];
const axis=(j,back)=>back&&j===17?64.13:(back?3.10:1.90)+3.6*j;
const door=(edge,x,span)=>({edge,x,confirmed:true,...(span?{span}:{})});
function length(b,i){return Math.hypot(b.p[i+1][0]-b.p[i][0],b.p[i+1][1]-b.p[i][1]);}

export function prepareNovomeskeho150(b){
  if(b.c!=='cinziak'||b.p.length!==26||!b.blockRoof||b.rf?.m!=='flat'||b.h<24.5||b.h>28.0||
     b.p[1][0]!==-1632.7||b.p[22][1]!==233.8)return;
  // Two driveway doors and four red portals below the projecting
  // loggias. The two rightmost portals cross map vertex boundaries.
  const a=length(b,23),c=length(b,24),d=Math.hypot(b.p[0][0]-b.p[25][0],b.p[0][1]-b.p[25][1]);
  const entrances=[door(5,5.52),door(15,1.78),door(23,10.3),door(23,24.7),
    door(23,42.7,a+c),door(24,57.1-a,c+d)];
  const edges={...b.series?.edges};
  for(const i of [23,24,25]){
    const from=i===23?0:i===24?a:a+c,to=i===23?a:i===24?a+c:a+c+d;
    const windows=[],balconies=[];
    for(let j=0;j<18;j++){
      const x=axis(j,true),w=width(j,true);
      if(x-w/2<from+.08||x+w/2>to-.08)continue;
      if(inset.includes(j)||projecting.includes(j))balconies.push(windows.length);
      windows.push([x-from,w]);
    }
    edges[i]={windows,balconies};
  }
  b.series={...b.series,approach147:true,novomeskeho150:true,entrances,edges,sill:3.72,pitch:2.8,
    serviceBand:[.94,1.87],floors:8};
}

function width(j,back){
  return back&&[...projecting,...inset].includes(j)?2.1:[0,4,8,9,13,17].includes(j)?2.08:1.47;
}
export function novomeskehoShell150(b){
  if(!b.series?.novomeskeho150||b.novomeskeho150)return b;
  const p=b.p.slice(),[x,z]=p[1],[X,Z]=p[22],L=Math.hypot(X-x,Z-z),a=(X-x)/L,c=(Z-z)/L;
  if(L<65.8||L>66.2)return b;
  const at=(u,v)=>[x+a*u-c*v,z+c*u+a*v];
  for(let i=2;i<22;i++)p[i]=at(front[i],cores.some(j=>j===i||j+1===i)?1.68:0);
  // Repartition only the long straight court wall in the render copy.
  // Neither original 931_23/24 nor the inspection polygon is rewritten.
  const rear=Math.hypot(p[0][0]-p[23][0],p[0][1]-p[23][1]);
  for(let i=1;i<=2;i++)p[23+i]=p[23].map((q,k)=>q+(p[0][k]-q)*deckStart[i]/rear);
  const edges={},entrances=[door(5,5.2),door(15,1.81)];
  for(let i=0;i<26;i++){
    const windows=[],balconies=[];
    for(const j of fields[i]??[])windows.push([axis(j,false)-front[i],width(j,false)]);
    if(i>=23){
      for(let j=0;j<18;j++){
        const u=axis(j,true);
        if(u<deckStart[i-23]||u>=deckEnd[i-23])continue;
        const x=u-deckStart[i-23];
        if(projecting.includes(j))entrances.push(door(i,x));
        if(inset.includes(j)||projecting.includes(j))balconies.push(windows.length);
        windows.push([x,width(j,true)]);
      }
    }
    edges[i]={windows,balconies};
  }
  return {...b,p,series:{...b.series,edges,entrances},novomeskeho150:true,
    blockRoof:{...b.blockRoof,tint:ochre}};
}

export function paintNovomeskeho150(i,L,H,stripe){
  const bays=[],back=i>=23,core=cores.includes(i);
  const add=(axis,row,x,w,b,t,extra={})=>bays.push({axis,row,kind:'window',source:'survey',
    l:x-w/2,r:x+w/2,b,t,balcony:false,deck:0,skol60:true,panes:w>1.8?3:2,...extra});
  // Narrow left stair light, never a pair across the blind lift.
  // The outer two shafts show one more recessed upper light in SRF1.
  if(core){
    for(let k=0;k<8;k++)add(0,k,1.42,1.08,1.61+2.8*k,3.54+2.8*k,{panes:1,transom:true});
    if(i===3||i===19)add(0,8,1.42,1.08,24.12,25.45,{panes:1});
  }
  const slots=back?Array.from({length:18},(_,j)=>j):fields[i]??[];
  for(const j of slots){
    const x=axis(j,back)-(back?deckStart[i-23]:front[i]);
    if(x<0||x>L)continue;
    const deck=back&&(projecting.includes(j)||inset.includes(j));
    const w=width(j,back);
    if(deck){
      const ext=projecting.includes(j);
      stripe(x-1.78,x+1.78,0,H,red);
      for(let k=0;k<8;k++){
        const y=2.84+2.8*k;
        add(j,k,x,3.33,y,y+2.59,{nov150:true,ext,skol60:false,balcony:true,deck:3.33});
      }
    }else{
      for(let k=0;k<8;k++)add(j,k,x,w,3.72+2.8*k,5.17+2.8*k);
      if(back||j!==4&&j!==13)add(j,-1,x,w,.94,1.87,{cellar:true});
    }
  }
  const stair=core||cores.some(k=>Math.abs(k-i)===1);
  return {paint:stair?ochre:i===22?pink:back?white:grey,bays};
}

export function novomeskehoDeck150(b,i,c,builder,base,box,trim,glass){
  const f=localFacade47(b,i,builder,base),{l,r,b:y,t,ext}=c;
  // Four stacks stand 1.57 m proud of the facade above the entries.
  // The end stacks and the middle pair have their slabs *behind* it.
  const d=ext?.012:-1.45,edge=ext?1.57:-.012,w=r-l;
  f.face(l,r,y,t,d,red);
  f.side(l,y,t,edge,d,1,red);f.side(r,y,t,d,edge,-1,red);
  f.slab(l,r,y,edge,d,[0,1,0],stone);
  f.slab(l,r,t,d,edge,[0,-1,0],white);
  if(ext){
    for(const u of [l-.075,r+.075])f.box(u-.075,u+.075,y-.20,t+.01,-.02,edge,red);
    f.box(l,r,y-.21,y,-.02,edge,pink);
    if(c.row===7)f.box(l,r,t,t+.19,-.02,edge,pink);
  }
  // The recess hides the exact handing of the door behind the rail.
  box(glass,(l+r)/2,y+1.46,d+.035,w-.54,1.49,.045);
  for(const u of [l+.26,(l+r)/2,r-.26])box(trim,u,y+1.46,d+.075,.054,1.55,.058);
  for(const h of [y+.71,y+2.21])box(trim,(l+r)/2,h,d+.075,w-.49,.054,.058);
  f.box(l,r,y+.04,y+.96,edge-.16,edge-.037,pink);
  f.box(l,r,y+1,y+1.046,edge-.13,edge-.045,metal);
}

export function novomeskehoEntry150(b,i,x,builder,base,dem,grid,addDoor){
  const f=localFacade47(b,i,builder,base),back=i>=23,d=back?1.57:1.64;
  const ground=dem.surfaceAt(...f.at(x,d+.6))-base;
  // In the same scan the pavement/landing bands are separated by
  // .22 m on the driveway and .22–.44 m under the four loggias.
  const rise=back?.31:.21,top=ground+rise,half=back?1.81:1.74;
  f.box(x-half,x+half,ground-.3,top,-.02,d,stone);
  f.box(x-half,x+half,ground-.3,ground+rise/2,d,d+.32,stone);
  const cover=back?2.63:2.46;
  for(const sign of [-1,1]){
    const u=x+sign*(half-.085);
    f.box(u-.085,u+.085,ground-.22,cover,-.02,back?d:1.27,back?red:ochre);
    if(!back)f.face(Math.min(u,x+sign*.68),Math.max(u,x+sign*.68),top,cover,.016,ochre);
  }
  if(!back){
    f.box(x-1.81,x+1.81,cover,2.65,-.02,d,ochre);
    f.box(x-1.84,x+1.84,2.65,2.70,-.02,d+.045,metal);
  }
  const [X,Z]=f.at(x,0);
  addDoor(X,base+top,Z,f.n[0],f.n[2],f.a,f.c,Math.atan2(-f.c,f.a),1.43,Math.min(2.12,cover-top-.055));
  grid.addPolygon([f.at(x-half,0),f.at(x-half,d+.32),f.at(x+half,d+.32),f.at(x+half,0)]);
  return true;
}

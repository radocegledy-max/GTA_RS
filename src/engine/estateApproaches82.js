import {localFacade47} from './retail47.js';

// Železničná 702/6. The short-wall projection 4347_0 shows three pairs
// of main windows and four narrow grilles below, while the two long
// elevations have different grids. Use the independent SRF1 sections.
const rose=[.652,.352,.317],plinth=[.412,.306,.283];
const steel=[.17,.169,.185],brown=[.235,.154,.156],navy=[.069,.138,.226];
const green=[.087,.227,.221],blue=[.221,.362,.515],pale=[.677,.661,.639];
const valid=b=>b.i===4347&&b.c==='cinziak'&&b.series?.zeleznicna82;
export function prepareZeleznicna82(series){
  const edges=series.edges;
  edges[0]={...edges[0],cellar:[3.11,4.17,5.58,6.47]};
  edges[1]={windows:[[2.85,1.73],[6.26,2.1],[10.77,1.9],[14.46,1.82],[18.05,1.79],[22.24,2.11]],
    balconies:[1,5]};
  edges[3]={windows:[[5.67,2.12],[10.17,1.91],[13.66,2.35],[17.42,1.84],[21.78,2.12]],
    balconies:[0,4],cellar:[5.67,10.17,17.42,21.78]};
  // The head of the entrance is visible under the canopy. No steps
  // are discernible under that shadow. Leave the tread count unknown.
  Object.assign(series,{floors:3,pitch:3.06,sill:3.92,basement:plinth,
    serviceBand:[1.14,2.28],entrances:[{edge:1,x:14.31,confirmed:true}],zeleznicna82:true});
}
export function paintZeleznicna82(b,i,source,L,stripe){
  if(!valid(b)||![0,1,3].includes(i))return;
  stripe(0,L,0,.81,plinth);
  const bays=source.map(c=>{
    const x=(c.l+c.r)/2;
    if(c.cellar){
      const half=i===0?.285:i===1?.865:.785;
      // The leftmost opening on the courtyard side is behind a tree.
      const inferred=i===3&&c.axis===-1;
      return {...c,l:x-half,r:x+half,skol60:true,panes:i===0?1:3,
        grille82:i===0&&c.axis===-1,inferred,source:inferred?'repeat':'survey'};
    }
    if(i===3&&c.axis===2){
      const s=2.22+3.06*c.row;
      return {...c,b:s,t:s+1.52,skol60:true,panes:3,landing82:true};
    }
    if(c.balcony)return {...c,b:2.99+3.06*c.row,deck:i===1?2.89:2.76,deck82:true};
    return {...c,skol60:true,panes:i===0?2:3};
  });
  return {paint:rose,bays};
}

export function zeleznicnaGrille82(c,box,iron){
  for(let j=0;j<6;j++)box(iron,(c.l+c.r)/2,c.b+.123+.18*j,.037,c.r-c.l-.044,.038,.071);
}

// SRF1: opposite sides are offset along the building's transverse
// axis by ~1.27 m from the cadastral lines. Measure rail depths from
// the plaster on that same side. Keep the whole footprint in place.
export function zeleznicnaDeck82(b,i,c,builder,base,box,trim,iron){
  if(!valid(b)||!c.deck82)return false;
  const f=localFacade47(b,i,builder,base),x=(c.l+c.r)/2,w=c.deck;
  const y=c.b-.04,d=i===1?.72:.705,l=x-w/2,r=x+w/2;
  const left=x<10;
  const fill=i===1?(left?brown:[green,blue,navy][c.row]):[pale,green,steel][c.row];
  box(trim,x,y-.066,d/2,w,.132,d);
  f.face(l,r,y-.132,y,d+.004,i===1?brown:steel);
  // Estimated open bars on the left stack and coloured panels on the
  // others. Fixture shapes are estimates.
  for(const s of [-1,1]){
    box(iron,x+s*(w/2-.022),y+1.019,d/2,.045,.044,d);
    box(trim,x+s*(c.r-c.l)/6,(c.b+c.t)/2,-.073,.052,c.t-c.b-.1,.083);
    for(const offset of [.071,d-.051])
      box(iron,x+s*(w/2-.022),y+.51,offset,.046,1.02,.051);
  }
  for(const v of [.051,1.02])box(iron,x,y+v,d-.033,w,.047,.061);
  if(i===1&&left){
    for(let n=1;n<19;n++)box(iron,l+w*n/19,y+.535,d-.035,.027,.93,.028);
  }else for(let n=0;n<3;n++)
    f.box(l+n*w/3+.035,l+(n+1)*w/3-.035,y+.102,y+.978,d-.061,d-.027,fill);
  return true;
}

export function zeleznicnaDoor82(b,i,u,box,trim,frame){
  if(!valid(b)||i!==1||Math.abs(u-14.31)>.01)return false;
  // 31 returns on the slab at 2.67 and 2.83 m. The threshold is hidden.
  box(trim,u,2.735,.41,2.66,.13,.82);
  box(frame,u,2.817,.416,2.71,.045,.85);
  return true;
}

import {localFacade47} from './retail47.js';

// Gorkého 307/1–5. Positions from the registered colour strips
// 4711_0 and 4711_2. The front has pairs of narrow basement vents.
// The extreme right one is a single wider opening. The garden side
// has larger gaps, including one extra light between the first two
// window stacks. Keep the centre clear for the basement approach.
const green=[.296,.487,.348],mint=[.683,.79,.702],light=[.758,.791,.753];
const eligible=b=>b.i===4711&&b.c==='cinziak'&&b.p?.length===4&&
  b.series?.floors===3&&b.series.entrances?.length===3;

export function gorkehoWall84(b,i,source,L,stripe){
  if(!eligible(b)||i===3)return;
  if(i===1){
    // Historical gable panel sits above this light painted strip.
    // The independently editable panel uses AdStudio's normal path.
    stripe(1.37,9.37,4.14,6.11,[.827,.831,.845]);
    stripe(0,L,0,1.32,[.35,.395,.429]);
    return {paint:[.633,.648,.701],bays:source};
  }
  const front=i===0;
  stripe(0,L,0,1.27,green);
  const bays=[];
  const vent=(x,w,inferred=false)=>{
    bays.push({axis:-bays.length-1,row:-1,cellar:true,kind:'window',
      source:inferred?'repeat':'survey',inferred,skol60:true,panes:1,
      l:x-w/2,r:x+w/2,b:.365,t:.78,balcony:false,deck:0});
  };
  if(!front){
    for(const a of [22,43,63,106,147,188,229,272,312,354,396,437,481])
      vent(L*a/512,.677,a===437);
  }
  for(const c of source){
    if(c.cellar||c.kind==='entrance')continue;
    const x=(c.l+c.r)/2;
    if(front&&b.series.entrances.some(d=>Math.abs(d.x-x)<.12)){
      // The stair glazing straddles the floor, it does not share
      // either the sill or the upper edge with a living room.
      const y=c.row===1?3.54:6.68;
      bays.push({...c,l:x-.66,r:x+.66,b:y,t:y+1.91,landing84:true,
        skol60:true,panes:1,transom:true,transomHeight:.73});
      continue;
    }
    if(front&&c.row===0){
      if(x>L-2)vent(x,.726);
      else for(const offset of [-.362,.362])vent(x+offset,.45);
    }
    bays.push({...c,skol60:true,panes:front?2:3});
    if(front&&c.row===0)stripe(c.l-.07,c.r+.07,c.t,c.t+.24,green);
  }
  return {paint:front?mint:light,bays};
}

export function gorkehoEntry84(b,u,base,ground,builder,grid,box,trim){
  if(!eligible(b)||!b.series.entrances.some(d=>d.edge===0&&Math.abs(d.x-u)<.005))return false;
  const f=localFacade47(b,0,builder,base);
  const d=.39,top=2.61;
  // The scan shows short green jambs, a wider lintel and a level
  // approach. A single 16 cm change on the left pass is unresolved.
  for(const side of [-1,1]){
    const x=u+side*1.1,l=x-.16,r=x+.16;
    f.box(l,r,ground-.17,top,-.012,d,green);
    grid.addPolygon([f.at(l,-.02),f.at(l,d),f.at(r,d),f.at(r,-.02)]);
  }
  f.box(u-1.42,u+1.42,top,top+.18,-.02,.52,green);
  box(trim,u,top+.21,.252,2.95,.06,.567);
  box(trim,u,ground+.458,.096,1.28,.732,.019);
  box(trim,u+.145,ground+1.478,.103,.057,1.31,.036);
  return true;
}

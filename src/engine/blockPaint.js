import {maloBands} from './malo.js';
// Approximate linear colours from the registered elevations. A paint zone
// ends in clear plaster between two rows or two window stacks. Keep the
// underlying wall intact and share one UV origin across the entire face.
import {perforatedWall} from './facadePlan.js';

const ivory=[.81,.777,.692], pearl=[.788,.789,.756], ash=[.49,.514,.536];
const clay=[.589,.168,.096], berry=[.405,.063,.078], sand=[.788,.553,.389];
const gold=[.843,.503,.163], cream=[.812,.748,.611], lilac=[.685,.688,.778];
const redPanels=new Set([3328,3331,3334,933,928,1276,1277]);
export function railing(b) {
  if(b.i===915 || redPanels.has(b.i))return 'balconyPanelRed';
  return 'balconyPanel';
}

function bands(b,e,info,tint) {
  const shaft=e.blind;
  const malo=maloBands(b,e.i);
  if(malo)return malo;
  const paint=b.series?.tint?.[e.i];
  if(paint){
    if(!shaft && e.len>=6 && b.series.rows)return {base:paint,rows:b.series.rows};
    if(!shaft && b.i===2350&&e.len>11)return {base:paint,accent:b.series.loggia,columns:'inner'};
    if(!shaft && b.series.loggia)return {base:paint,accent:b.series.loggia,columns:'loggia'};
    if(![2309,2310].includes(b.i))return {base:paint};
  }
  switch(b.i) {
    case 2310: case 2309: case 2350:
      // Window bands seen on Rimava 1062, e.g. 2310_7, _11 and _15.
      if(shaft || !e.side || e.len<2.1)return {base:ash};
      return {base:pearl,rows:[[0,ash],[1,pearl],[4,[.83,.572,.248]],[6,clay],[7,pearl]]};
    case 921: case 918: case 915:
      return shaft?{base:gold}:{base:ivory,accent:gold,columns:'outer'};
    case 933:
      return shaft?{base:berry}:{base:sand,accent:berry,columns:'loggia'};
    case 928:
      return shaft?{base:gold}:{base:lilac,accent:berry,columns:'loggia'};
    case 927:
      return shaft?{base:clay}:{base:ivory,rows:[[1,cream],[3,gold],[4,ivory],[5,sand],[6,ivory]]};
    case 3328: case 3334: case 3331:
      if(e.side && e.len>63)return {base:pearl,accent:clay,columns:'centre'};
      return {base:e.len<=3.35?clay:pearl};
    case 2201: case 2203:
      return shaft?{base:cream}:{base:ivory,accent:[.801,.386,.168],columns:'inner'};
    case 2376:
      return {base:sand,accent:berry,columns:'landing'};
    case 3081:
      return {base:[.785,.55,.219],accent:pearl,columns:'landing'};
    case 1276: case 1277:
      // Atlas frames 1276_0/1/21 and 1277_15: light cool-grey main body,
      // dark grey ground plinth, and bright terracotta/red top-floor accent band.
      if(shaft || !e.side) return {base:ash};
      return {base:pearl,rows:[[0,ash],[1,pearl],[7,clay]]};
    case 2223: case 2225: case 2192: case 2193:
      // Povstania & Daxnerovo námestie 4-storey residential blocks: warm cream/ivory
      // urban plaster with soft sand accent instead of gloomy dark grey fallback.
      return shaft?{base:cream}:{base:ivory,rows:[[0,cream],[1,ivory],[4,sand]]};
    default:return {base:tint};
  }
}

export function paintBlock(builder,b,info,i,origin,tangent,n,base,bottom,cells,tint,opening) {
  const e=info.edges[i], L=e.len, top=b.h;
  const paint=bands(b,e,info,tint);
  function wall(left,right,low,high,holes,color) {
    const start=[origin[0]+left*tangent[0],origin[1]+left*tangent[1]];
    const local=left?holes.map(q=>({...q,l:q.l-left,r:q.r-left})):holes;
    perforatedWall(builder,start,tangent,n,right-left,base,low,high,local,color,
      'plasterClean',(x,y)=>[(x+left)/4.2,y/4.2],opening);
  }
  if(info.basement&&!opening) {
    const {cut,color}=info.basement;
    wall(0,L,bottom,cut,cells.filter(c=>c.cellar),color);
    bottom=cut;
    cells=cells.filter(c=>!c.cellar);
  }
  if(opening||!cells.length||(!paint.rows&&!paint.columns)){
    wall(0,L,bottom,top,cells,paint.base);
    return;
  }
  if(paint.rows) {
    let y=bottom, color=paint.base;
    for(const [row,next] of paint.rows) {
      if(row===0){color=next;continue;}
      if(row>=info.floors)break;
      const below=cells.filter(s=>s.row<row),above=cells.filter(s=>s.row>=row);
      const a=Math.max(y,...below.map(s=>s.t)),z=Math.min(top,...above.map(s=>s.b));
      if(!above.length || z-a<.025)continue;
      const cut=(a+z)*.5;
      wall(0,L,y,cut,below.filter(s=>s.b>=y),color);
      y=cut;color=next;
    }
    wall(0,L,y,top,cells.filter(s=>s.b>=y),color);
    return;
  }
  const axes=[...new Map(cells.map(q=>[q.axis,q])).values()].sort((a,b)=>a.l-b.l);
  if(!e.side || axes.length<2){wall(0,L,bottom,top,cells,paint.base);return;}
  const stripes=[];
  for(const [j,q] of axes.entries()){
    const x=(q.l+q.r)*.5/L;
    let accent=false;
    switch(paint.columns){
      case 'outer':accent=j===0||j===axes.length-1;break;
      case 'loggia':accent=q.balcony;break;
      case 'inner':accent=!q.balcony&&axes.length>2;break;
      case 'centre':accent=Math.abs((x*3)%1-.5)<.14;break;
      case 'landing':accent=Math.abs(Math.abs(x-.5)-.24)<.058;break;
    }
    const color=accent?paint.accent:paint.base;
    if(color!==stripes.at(-1)?.color)stripes.push({x:j?(axes[j-1].r+q.l)/2:0,color});
  }
  for(const [k,{x,color}] of stripes.entries()){
    const end=stripes[k+1]?.x??L;
    wall(x,end,bottom,top,cells.filter(s=>s.l>=x&&s.r<=end),color);
  }
}

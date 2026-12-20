import {Color} from 'three';
import earcut from 'earcut';
import {housePitch62} from './houseSections.js';
import {localFacade47} from './retail47.js';
import {perforatedWall} from './facadePlan.js';

// Mlynská 5712/1A. XGRIDS 1776946884.834581, 1776946896.527303,
// 1778490557.317027, 1778490552.719891, 1778490550.821074,
// 1776946907.920215. The red gable above the street fascia in the more
// distant view belongs to Školská (#2021). The orthophoto (GKÚ/NLC)
// separates it from the dark low roof on this corner.
const rgb=c=>new Color('#'+c).toArray();
const wall=rgb('e6d5cf'),shade=rgb('cbb9b4'),plinth=rgb('ad6954');
const dark=rgb('362827'),edge=rgb('524441'),gutter=rgb('797875'),glass=rgb('43434d');
const white=rgb('d6d5ce'),black=rgb('282531'),tin=rgb('aca69c');
const lobby={l:.15,r:1.88,b:-.6,t:2.48,d:1.68};
const doors=[lobby,{l:10.76,r:11.71,b:-.6,t:2.48,d:.39},{l:15.05,r:15.98,b:-.6,t:2.48,d:.42}];

function windowRows(axes){
  return axes.flatMap(([x,w,low=.20,high=.19])=>[[.82,2.48],[4.32,5.92]].map(([b,t])=>({l:x-w/2,r:x+w/2,b,t,d:b<2?low:high})));
}
function openings(f,base,cells){
  perforatedWall(f.builder,[f.x,f.z],[f.a,f.c],f.n,f.L,base,-2,6.39,cells,wall);
  for(const {l,r,b,t,d} of cells){
    f.side(l,b,t,-d,0,1,shade);f.side(r,b,t,-d,0,-1,shade);
    f.slab(l,r,t,-d,0,[0,-1,0],shade);
    if(b>0){
      f.face(l,r,b,t,-d,glass,'winGlassModern');
      for(const x of [l,(r+l)/2-.046,r-.065])f.box(x,x+.065,b,t,-d,-d+.045,dark);
      for(const y of [b,t-.06])f.box(l,r,y,y+.06,-d,-d+.045,dark);
      f.box(l-.03,r+.03,b-.041,b,-d,.065,edge);
    }else{
      const s=d>1?l+.36:l,e=d>1?r-.36:r;
      if(d>1)f.face(l,r,b,t,-d,shade);
      f.face(s,e,b,d>1?2.16:t,-d+.011,dark);
      f.box(e-.18,e-.15,.86,1.14,-d+.011,-d+.071,tin);
      if(d>1){
        f.face(s+.41,s+.56,.75,1.85,-d+.022,tin);
        for(let i=0;i<3;i++)f.box(l,l+.09,1.20,1.54,-1.22+i*.23,-1.03+i*.23,edge);
      }
    }
  }
}

function canopy(f,x,w,span,peak){
  for(let i=0;i<12;i++){
    const a=2*i/12-1,b=2*(i+1)/12-1;
    const l=x+a*w/2,r=x+b*w/2,s=2.65+peak*(1-a*a),t=2.65+peak*(1-b*b);
    const top=[f.p(l,s,0),f.p(r,t,0),f.p(r,t,span),f.p(l,s,span)];
    const low=top.map(([u,y,v])=>[u,y-.045,v]);
    const quad=(q,n,col)=>f.builder.addQuad('plasterClean',...q,[0,0],[1,0],[1,1],[0,1],n,col);
    const a0=(s-t)/(r-l),n=[a0*f.a,1,a0*f.c].map(q=>q/Math.hypot(a0,1));
    quad(top,n,tin);quad(low,n.map(q=>-q),edge);
    quad([low[3],low[2],top[2],top[3]],f.n,dark);
  }
  for(const u of [x-w/2,x+w/2-.046])f.box(u,u+.046,2.56,2.65,0,span,dark);
}

function equipment(f){
  f.box(6.34,7.36,3.83,4.50,0,.39,white);
  f.box(6.92,6.95,4.5,5.65,0,.04,tin);
  f.face(7.10,7.31,4.34,4.42,.394,glass);
  for(let i=0;i<20;i++){
    const at=i=>f.p(6.72+.272*Math.cos(i*Math.PI/10),4.165+.272*Math.sin(i*Math.PI/10),.399);
    f.builder.addTri('plasterClean',f.p(6.72,4.165,.399),at(i),at(i+1),[0,0],[0,1],[1,1],f.n,black);
  }
  for(let i=-4;i<=4;i++){
    const y=4.165+.055*i,r=Math.sqrt(.26**2-(.055*i)**2);
    f.face(6.72-r,6.72+r,y,y+.009,.401,gutter);
  }
}

export function renderMlynska3195(b,builder,grid){
  if(b.i!==3195||!b.outbuilding||b.h!==6.39||b.surveyRidge!==6.90||b.zbgis||b.ho?.length||
    JSON.stringify(b.p)!=='[[195.2,321.6],[196,322.1],[198.2,319],[191,313.9],[183,328.4],[187.3,331.6],[187.9,331],[186.8,330.3],[192.6,322.3],[193.9,323.3]]')return false;
  const base=b.yg+.14,f=localFacade47(b,3,builder,base);
  const cuts=doors.map(({l,r,d})=>[f.at(l,0),f.at(l,-d),f.at(r,-d),f.at(r,0)]);
  grid.addPolygon([...b.p.slice(0,4),...cuts.flat(),...b.p.slice(4)]);
  for(const cut of cuts)grid.addCeiling?.(cut,base+2.48);
  openings(f,base,[...windowRows([[4.72,1.86,.30,.16],[8.49,1.84,.25,.12],[13.46,1.79,.26,.20]]),...doors]);
  for(const [l,r] of [[0,lobby.l],[lobby.r,10.76],[11.71,15.05],[15.98,f.L]])f.face(l,r,-1.8,.24,.012,plinth);
  canopy(f,1.01,1.99,.84,.27);
  canopy(f,11.24,1.46,1.12,.09);
  canopy(f,15.49,1.45,1.08,.09);
  equipment(f);
  for(let i=0;i<b.p.length;i++){
    if(i===3)continue;
    const g=localFacade47(b,i,builder,base);
    if(i===2)openings(g,base,windowRows([[3.51,1.52],[5.99,1.62]]));
    else g.face(0,g.L,-2,6.39,0,wall);
    if(i===2||i===4)g.face(0,g.L,-1.8,.24,.012,i===2?plinth:shade);
    if(i===4)g.box(.09,.18,0,6.35,0,.09,gutter);
    if(i===2||i===4)g.box(0,g.L,6.25,6.43,0,.28,gutter);
  }
  f.box(3.28,f.L+.18,6.21,6.39,0,.43,edge);
  f.box(3.28,f.L+.18,6.29,6.45,.42,.55,gutter);
  // SRF1 measures only the edges. Interpolate the unseen low roof
  // surface and the short rising lip, not a second storey or dormer.
  const ids=earcut(b.p.flat()),pt=i=>[b.p[i][0],base+6.39,b.p[i][1]];
  for(let i=0;i<ids.length;i+=3)housePitch62(builder,b.r,undefined,...ids.slice(i,i+3).map(pt));
  const top=(u,d)=>f.p(u,6.54+(u+.08)*.36/3.36,d);
  const bottom=(u,d)=>f.p(u,6.37,d);
  housePitch62(builder,b.r,undefined,top(-.08,.20),top(3.28,.20),top(3.28,-.16));
  housePitch62(builder,b.r,undefined,top(-.08,.20),top(3.28,-.16),top(-.08,-.16));
  const lip=(l,r,d,n,color)=>builder.addQuad('plasterClean',bottom(l,d),bottom(r,d),top(r,d),top(l,d),
    [0,0],[1,0],[1,1],[0,1],n,color);
  lip(-.08,3.28,.20,f.n,wall);lip(3.28,-.08,-.16,f.n.map(q=>-q),edge);
  for(const u of [-.08,3.28])f.side(u,6.37,top(u,0)[1]-base,-.16,.20,u>0?1:-1,edge);
  return true;
}

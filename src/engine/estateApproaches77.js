import {localFacade47} from './retail47.js';

// Jánošíkova 1531. Source 2202_2 is a rectified photograph. On
// the opposite side 2202_0 is a registered colour projection.
// SRF1 also distinguishes the bottom 2 balcony positions from
// the four above them by the absence of a front slab/rail return.
const cream=[.815,.774,.657],peach=[.764,.352,.269],warm=[.85,.56,.317];
const white=[.861,.859,.813],metal=[.305,.308,.32],dark=[.142,.155,.171];
const shutter=[.694,.708,.717],ash=[.63,.65,.637],pale=[.492,.636,.686];
const units={0:[[9.67,9.34],[15.48,2.24]],2:[[8.56,3.21],[12.68,3.21],[19.95,9.12]]};
function condenser(f,x,y){
  f.box(x-.37,x+.37,y-.277,y+.277,-.015,.368,white);
  f.box(x-.325,x+.325,y-.319,y-.279,-.015,.40,metal);
  for(let j=-5;j<=5;j++){
    const dy=.039*j,dx=Math.sqrt(.216**2-dy*dy);
    f.face(x-.063-dx,x-.063+dx,y+dy-.015,y+dy+.015,.372,dark);
  }
  f.face(x+.235,x+.253,y-.26,y+.26,.372,metal);
}
function blind(f,l,r,a,t,col=shutter){
  f.box(l-.023,r+.023,a,t,.015,.071,col);
  for(let v=a+.087;v<t-.03;v+=.103)f.face(l,r,v,v+.009,.077,metal);
  f.box(l-.038,r+.038,t,t+.06,-.013,.09,metal);
}
export function janosikova77(b,i,source,L,H,stripe,builder,base){
  if(b.i!==2202||b.c!=='cinziak'||!units[i]||b.series?.floors!==3||
     H<10.49||!source.length||b.p?.length!==9)return;
  const f=localFacade47(b,i,builder,base);
  const bays=[];
  // A pair of narrow single lights with a solid central pier is
  // distinct from a two-pane frame. Keep the piers down to the
  // basement, including on the two outside stacks of the photo.
  const twin=(q,x,service)=>{
    const dx=service?(i===2?.565:.421):.431;
    const half=service?(i===2?.406:.272):.272;
    for(const dir of [-1,1]){
      const u=x+dir*dx,hidden=i===2&&q.axis===6&&dir===1;
      const c={...q,l:u-half,r:u+half,skol60:true,deck:0,panes:1,split77:dir,
        inferred:hidden,source:hidden?'repeat':'survey'};
      if(i===0&&q.axis===6&&q.row===1){
        blind(f,c.l,c.r,c.b,c.t);
        c.shutter77=true;
      }
      bays.push(c);
    }
  };
  for(const q of source){
    const x=(q.l+q.r)/2,k=q.axis;
    const isStair=i===0&&k===5;
    const paired=i===0?[0,4,6].includes(k):k%2===0;
    if(q.row===0&&!isStair){
      const cell={axis:k,row:-1,kind:'window',source:'survey',cellar:true,
        b:.84,t:1.35,balcony:false,deck:0,skol60:true,panes:1};
      if(paired)twin(cell,x,true);
      else bays.push({...cell,l:x-.55,r:x+.55});
    }
    if(isStair){
      if(q.row===0)continue;
      // The window behind the dark shutter sits above both landing
      // doors. The first shallow deck itself covers the entrance.
      const low=3.04+(q.row-1)*2.96;
      bays.push({...q,b:low,t:low+2.31,deck:1.47,deck56:'rail',landing77:true});
      if(q.row===2){
        bays.push({axis:5,row:3,l:x-1.11,r:x+1.11,b:9.15,t:9.97,
          kind:'window',source:'survey',shutter77:true,landing77:true,
          balcony:false,deck:0,skol60:true,panes:3});
        blind(f,x-1.11,x+1.11,9.15,9.97,[.228,.278,.309]);
      }
      continue;
    }
    const lowWindow=q.row===0&&(i===0?k===2:k===1||k===7);
    if(q.balcony&&!lowWindow){
      const c={...q,deck:1.44,deck56:'rail'};
      if(i===2&&k===1&&q.row===1){
        blind(f,c.l,c.r,c.b+.05,c.t);
        c.shutter77=true;
      }
      if(q.row===2)f.box(x-.91,x+.91,10.19,10.31,-.024,.72,warm);
      bays.push(c);
    }else if(i===0&&paired)twin(q,x,false);
    else{
      const c={...q,skol60:true,panes:i===2&&paired?3:2,balcony:false,deck:0};
      if(lowWindow){
        c.b=2.64;
        delete c.deck56;
      }
      if(i===2&&k===0&&q.row===1){
        blind(f,c.l,c.r,c.b,c.t);
        c.shutter77=true;
      }
      bays.push(c);
    }
  }
  if(i===0){
    stripe(10.43,16.01,5.25,8.01,peach);
    stripe(2.84,4.12,2.77,4.06,peach);
    stripe(1.11,5.97,7.26,8.47,pale);
    stripe(24.55,25.55,5.31,9.43,pale);
  }else{
    stripe(16.24,19.51,7.96,10.26,warm);
    stripe(8.68,11.73,5.04,7.67,[.778,.774,.633]);
  }
  stripe(0,L,0,1.81,[.658,.494,.385]);
  for(const [x,y] of units[i])condenser(f,x,y);
  return {paint:cream,bays};
}

import {localFacade47} from './retail47.js';
import {schoolBay60} from './estateFacades60.js';

const pearl=[.754,.731,.679],warm=[.79,.477,.27],pale=[.82,.732,.678];
const zinc=[.45,.42,.41],shade=[.54,.397,.296],gold=[.76,.417,.143];
const wine=[.37,.059,.091],stone=[.425,.383,.371];

// The last axis of 854_4 is faint on the atlas but clear on the
// eight aligned SRF1 window bands. Five recesses on this wall and
// one at the end of 854_12. Preserve the opposite lift shaft faces.
export function prepareWest64(models){
  for(const b of models){
    if(b.i!==854||b.c!=='cinziak'||b.p.length!==47||b.series?.floors!==8)continue;
    const windows=[2.09,2.11,1.48,2.11,2.09,1.48,2.09,2.11,1.48,2.11,2.11,1.48]
      .map((width,j)=>[1.74+3.61*j,width]);
    const edges={...b.series.edges,
      // Inside the elbow next to #850. In SRF1 the two orthogonal
      // plaster planes lie 0.56 and 0.88 m behind the mapped corner.
      // Measure from their intersection, preserving the party wall.
      1:{windows:[[1.02,1.43]],balconies:[],surveyKey:'854_1'},
      2:{windows:[[1.37,1.45],[4.98,1.45]],balconies:[],cellar:[1.37]},
      4:{windows,balconies:[1,3,7,9,10],surveyKey:'854_4'},
      12:{windows:[[1.98,2.08],[5.60,2.08]],balconies:[1],surveyKey:'854_12'},
      // Return towards Dr. V. Clementisa. SRF1 -19_1 shows a 3.60 m
      // rhythm around the corner and no party wall before u=15.28.
      46:{windows:[[2.42,1.48],[6.02,2.11],[9.62,2.11],[13.22,2.08]],balconies:[1,2]}};
    // Aperture bands on 854_4, _8, _12 and _14 put the first sill
    // near 4.26 m, on _20 through _45 near 4.16 m.
    b.series={...b.series,sill:4.20,edges};
  }
}
const glazed={1:[1,4],3:[2,4,5],9:[1,3],10:[2,3]};
// The last window axis is on a plane 1.18 m behind the left plaster,
// including its service window. Close the return and reveal below
// the common roof. Do not cut into the contiguous #850 footprint.
const inset=1.18,left=11.52,right=14.88;
function step46(b,i,H,builder,base,bottom,quad){
  const f=localFacade47(b,i,builder,base),top=H-.39;
  f.side(left,bottom,top,0,-inset,1,pearl);
  f.side(right,bottom,top,-inset,0,-1,pearl);
  f.slab(left,right,bottom,0,-inset,[0,1,0],zinc);
  f.slab(left,right,top,-inset,0,[0,-1,0],pearl);
  return (l,r,y,h,d,col)=>quad(l,r,y,h,
    l>=left&&r<=right&&h<=top?-inset:d,col);
}

function novomeskeho(i,source,L,H,stripe){
  const bays=[];
  stripe(0,L,0,3.04,[.625,.584,.541]);
  stripe(0,L,H-.39,H,wine);
  const stacks=source.filter(c=>c.row===0&&c.balcony).map(c=>(c.l+c.r)/2);
  for(const c of source){
    const x=(c.l+c.r)/2;
    if(c.cellar){
      if(stacks.some(u=>Math.abs(u-x)<.4)){
        // The ground floor recedes below the first slab, too. There
        // is no evidence for cellar glazing in these six cut-outs.
        bays.push({...c,l:x-1.6,r:x+1.6,b:.36,t:3.09,west64:true,niche64:true});
      }else bays.push({...c,b:1.55,t:2.48,skol60:true,panes:3});
    }else if(c.balcony){
      const y=3.24+c.row*2.8;
      bays.push({...c,l:x-1.598,r:x+1.598,b:y,t:y+2.64,deck:3.33,recess:1.26,
        west64:true,skol60:true,reach:.27,paint:shade,slabPaint:gold,panes:3,
        hood:c.row===7,panel:gold,closed64:i===4&&!!glazed[c.axis]?.includes(c.row)||i===46&&c.axis===2&&c.row===3});
    }else bays.push({...c,skol60:true,panes:2});
  }
  if(i===2){
    // There is a projecting canopy over a dark, inset ground panel.
    // The scan does not identify a new numbered entrance or steps.
    stripe(3.47,6.18,.36,2.95,[.52,.251,.088]);
    const vent=bays.find(c=>c.cellar);
    if(vent)Object.assign(vent,{l:.69,r:2.05});
    bays.push({l:4.29,r:5.68,b:.42,t:2.61,row:-1,axis:-2,kind:'servicePanel',
      source:'survey',west64:true,panel119:true,balcony:false,deck:0});
  }
  if(i===46){
    // Split the wall courses at both returns, above and below the ledge.
    stripe(left,right,0,3.04,[.625,.584,.541]);
    stripe(left,right,3.04,H-.39,pearl);
    for(const c of bays)if(c.l>=left&&c.r<=right){c.west64=true;c.step46=true;}
    return {paint:pearl,bays,step46};
  }
  return {paint:pearl,bays};
}

// On Kirejevská 1173 the warm surface changes to pale plaster above
// the horizontal breaks visible in registered colour strips. Count
// warm rows from the lowest residential sill, excluding the basement.
const warmRows={1:1,5:6,9:6,13:1,17:8,21:6,25:1,27:1,33:6,39:6,45:1,51:6,57:6,63:1};
function kirejevska(i,source,L,H,stripe){
  const n=warmRows[i];
  stripe(0,L,0,2.8,stone);
  stripe(0,L,2.8,n===8?H:3.22+n*2.8,warm);
  const bays=source.map(c=>{
    const x=(c.l+c.r)/2;
    if(c.cellar)return {...c,b:1.49,t:2.37,skol60:true,panes:3};
    if(c.balcony){
      // 856_17 has a projection instead of a recess. The outer
      // parapets lie 1.3–1.4 metres in front of the adjacent plaster.
      const y=3.03+c.row*2.80;
      return {...c,b:y,t:y+2.4,deck:Math.min(3.21,2*(L-x)-.08),reach:1.36,
        skol60:true,panes:3,slabPaint:pearl,panel:pearl,hood:c.row===7};
    }
    const y=i===17?4.16+c.row*2.8:c.b;
    return {...c,b:y,t:y+1.46,skol60:true,panes:2};
  });
  return {paint:pale,bays};
}

export function west64(b,i,source,L,H,stripe){
  if((b.i!==854&&b.i!==856)||b.c!=='cinziak'||b.series?.floors!==8||!source.length)return;
  if(b.i===854&&([1,2,4,8,12,14,20,27,33,39,45].includes(i)||i===46&&L>15&&L<15.5))return novomeskeho(i,source,L,H,stripe);
  if(b.i===856&&warmRows[i])return kirejevska(i,source,L,H,stripe);
}

export function renderWest64(b,i,c,builder,base,box,trim,glass,iron){
  if(c.step46){
    const shift=(key,x,y,z,...dims)=>box(key,x,y,z-inset,...dims);
    return schoolBay60(b,i,c,builder,base,shift,trim,glass,iron);
  }
  if(!c.west64)return false;
  const {l,r,b:y,t}=c,w=r-l,x=(l+r)/2;
  if(c.panel119){
    const f=localFacade47(b,i,builder,base);
    f.box(l,r,y,t,-.16,-.09,[.125,.127,.144]);
    f.side(l,y,t,0,-.09,1,zinc);f.side(r,y,t,-.09,0,-1,zinc);
    f.slab(l,r,y,0,-.09,[0,1,0],zinc);f.slab(l,r,t,-.09,0,[0,-1,0],zinc);
    f.box(3.47,6.18,2.95,3.19,-.02,1.54,[.233,.098,.056]);
    return true;
  }
  if(c.niche64){
    const f=localFacade47(b,i,builder,base),d=-1.24;
    f.face(l,r,y,t,d,shade);
    f.side(l,y,t,0,d,1,shade);f.side(r,y,t,d,0,-1,shade);
    f.slab(l,r,y,0,d,[0,1,0],zinc);f.slab(l,r,t,d,0,[0,-1,0],shade);
    return true;
  }
  schoolBay60(b,i,c,builder,base,box,trim,glass,iron);
  if(c.closed64){
    const lower=y+1.08,h=t-lower;
    box(glass,x,lower+h*.5,.014,w-.027,h,.028);
    for(let j=0;j<=4;j++)box(trim,l+.032+(w-.064)*j/4,lower+h*.5,.052,.045,h,.051);
    for(const level of [lower+.024,t-.024])box(trim,x,level,.052,w,.048,.051);
  }
  return true;
}

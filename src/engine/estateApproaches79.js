import {localFacade47} from './retail47.js';

// Jánošíkova 1574/4–14. The service openings occur in threes, not as
// full-width apartment windows. Centres read independently on each
// image: recesses in the plan shift the origins by up to 60 cm.
// 2203_1/_10/_12/_17/_22/_36 are photos. The other strips are SRF1.
const centres={
  1:[2.59,6.12],5:[1.57,5.31,8.96,12.49],10:[1.74,5.27],
  12:[1.12,4.55],17:[1.66,5.35,8.84,12.49],22:[1.66,5.18],
  24:[2.59,6.12],28:[1.61,5.35,8.96,12.49],33:[1.57,5.14],
  35:[2.68,6.33],36:[],37:[2.17,5.78,9.35,13.0,20.01,23.62],
  39:[2.8,6.46],40:[5.56,9.22,12.74,16.44,23.62,27.23],
  42:[1.32,4.93,12.28,15.85,19.46,22.98,30.29,33.81]
};
// Tree, clipped window at the corner and heavily shaded groups.
const uncertain={12:[0],17:[5,6],28:[0,1,2],37:[6,7,8,9,10,11]};
const plaster=[.804,.737,.672],salmon=[.645,.379,.335],mocha=[.244,.125,.095];
const mustard=[.781,.387,.151],umber=[.39,.202,.149];
const bronze=[.214,.082,.046],dark=[.142,.052,.041],ivory=[.842,.848,.798];
const amber=[.539,.329,.213];
const valid=b=>b.i===2203&&b.c==='cinziak'&&b.p?.length===43&&b.series?.floors===5;
export function janosikova79(b,i,source,L,H,stripe){
  if(!valid(b)||!centres[i]||!source.length||H<17.86)return;
  const courtyard=i<=33,bays=[],doors=b.series.entrances.filter(d=>d.edge===i);
  stripe(0,L,0,3.04,courtyard?salmon:mocha);
  for(const {x} of doors){
    stripe(x-1.82,x+1.82,3.04,5.52,mustard);
    // Staircase lights, offset vertically from the apartments. Four
    // clear bands on _40 and _42. Repeat on _36 and _37, whose high returns are noisy.
    for(let k=0;k<4;k++){
      const y=5.61+2.83*k,side=k%2?-1:1;
      stripe(x-1.72,x+1.72,y-.18,y+.99,mustard);
      stripe(x+side*1.72,x+side*1.72+.38,y-.18,y+2.65,umber);
    }
  }
  // Complementary staggered ochre patches between the ordinary bays.
  if(!courtyard){
    const accents={35:[[4.25,1]],37:[[3.97,2],[7.56,1],[11.17,2],[21.83,2]],
      39:[[4.39,1]],40:[[7.41,2],[11.03,1],[14.65,2],[25.45,2]],
      42:[[3.22,2],[14.20,2],[17.79,1],[21.39,2],[32.31,2]]};
    for(const [x,k] of accents[i]??[]){
      const y=3.33+2.83*k;
      stripe(x-.62,x+.62,y,Math.min(H,y+4.25),mustard);
    }
  }
  for(const c of source){
    if(c.cellar)continue;
    const x=(c.l+c.r)/2;
    const stair=doors.find(d=>Math.abs(d.x-x)<.13);
    if(stair){
      if(c.row===0)continue;
      const y=5.61+2.83*(c.row-1);
      const half=Math.min(1.13,L-stair.x-.09,stair.x-.09);
      bays.push({...c,l:stair.x-half,r:stair.x+half,b:y,t:y+.78,
        landing79:true,skol60:true,panes:2});
    }else if(c.balcony){
      const deck=Math.min(3.54,2*(L-x-.066),2*(x-.066));
      const screen=i===24&&c.row===2||i===28&&c.axis===1&&c.row===1;
      bays.push({...c,deck,deck79:true,screen79:screen});
    }else bays.push({...c,skol60:true,panes:3});
  }
  let n=0;
  for(const x of centres[i])for(const offset of [-.878,0,.878]){
    const u=x+offset,half=Math.min(.235,u-.03,L-u-.03);
    const inferred=uncertain[i]?.includes(n)??false;
    bays.push({axis:-(++n),row:-1,l:u-half,r:u+half,b:1.55,t:2.61,
      source:inferred?'repeat':'survey',inferred,kind:'window',cellar:true,
      deck:0,balcony:false,skol60:true,panes:1});
  }
  return {paint:plaster,bays};
}

// In SRF1 the rail fronts are ~1.05 m outside the window plane.
// Actual trim and infill differ between sections, especially the
// dark framed three-part screens on _24 and _28.
export function janosikovaDeck79(b,i,c,builder,base,box,trim,glass){
  if(!valid(b)||!c.deck79)return false;
  const f=localFacade47(b,i,builder,base);
  const x=(c.l+c.r)/2,w=c.deck,y=c.b-.04,d=1.07;
  const l=x-w/2,r=x+w/2,top=y+2.83-.15;
  const white=i===24||i===28,edge=white?dark:bronze,fill=white?ivory:amber;
  box(trim,x,y-.075,d*.5,w,.15,d);
  f.face(l,r,y-.15,y,d+.003,white?mustard:umber);
  for(const u of [l+.047,r-.047])box(trim,u,(top+y)/2,d*.5,.094,top-y,d);
  if(c.row===4)box(trim,x,top+.075,d*.5,w,.15,d);
  const a=l+.094,z=r-.094;
  // A continuous sill and separate three-panel infill, without a
  // second generic railing under the glazed loggias.
  for(let k=0;k<=3;k++){
    const u=a+.021+(z-a-.042)*k/3;
    f.box(u-.021,u+.021,y+.047,y+1.057,d-.067,d,edge);
    if(k<3)f.box(u+.024,u+(z-a-.042)/3-.024,y+.112,y+.995,d-.052,d-.024,fill);
  }
  for(const v of [y+.065,y+1])f.box(a,z,v,v+.057,d-.072,d,edge);
  if(c.screen79){
    const low=y+1.057;
    box(glass,x,(low+top)/2,d-.075,z-a,top-low,.029);
    for(let k=0;k<=3;k++)box(trim,a+k*(z-a)/3,(low+top)/2,d-.051,.056,top-low,.055);
    for(const v of [low+.025,top-.025])box(trim,x,v,d-.051,z-a,.05,.055);
  }
  return true;
}

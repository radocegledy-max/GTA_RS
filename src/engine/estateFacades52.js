import {roofBox} from './rimava.js';
import {localFacade47} from './retail47.js';

// Registered wall coordinates in metres from p[edge]. Never replace
// the measured street silhouette with the top of an isolated aerial.
const stone=[.77,.734,.655],amber=[.818,.36,.14],blush=[.694,.161,.152];
const wine=[.369,.074,.071],ochre=[.691,.498,.207],slate=[.232,.196,.183];
const pale=[.628,.663,.642],peach=[.764,.352,.269];

export function prepareEstateFacades52(models){
  for(const b of models){
    if(b.c!=='cinziak')continue;
    if(b.i===3128&&b.p.length===4&&b.series?.edges?.[1]?.surveyKey==='3128_1'){
      // The deep entrance spans u=25.14–27.38 and replaces the seventh
      // lower window. On edge 2 the stair side of the gable stays solid.
      const edges={...b.series.edges};
      edges[1]={...edges[1],entryAxes:[6]};
      edges[2]={windows:[[2.05,1.58],[7.01,1.58]],balconies:[],noDoor:true};
      const entrance={edge:1,x:26.26,confirmed:true,recess129:[25.14,27.38,2.95]};
      b.series={...b.series,edges,entrances:[entrance]};
    }else if(b.i===3324){
      // Rims 31.0–31.5 m. Ten residential rows at y=4.4..29.6 m,
      // above the small vents in 3324_11 and _15, not eleven.
      // The end panel scan has two recesses centred on u=2.14 and
      // 5.42. The adjacent wall sits at 7.79 m, .79 beyond the plan.
      const edges={...b.series.edges,4:{...b.series.edges[4],
        windows:[[1.35,1.4],[4.63,1.4]],balconies:[]}};
      b.series={...b.series,edges,floors:10,pitch:2.79,sill:3.64,basement:slate};
    }else if(b.i===4605){
      // 4605_17 has groups of five, with twin landing lights in
      // place of the centre window. Recesses recur every 18 m.
      const windows=[];
      for(const u of [9.47,27.47,45.47]){
        for(const x of [-7.2,-3.6,-.81,.81,3.6,7.2]){
          windows.push([u+x,Math.abs(x)<1?.61:1.28]);
        }
      }
      const rear={windows,balconies:[],surveyKey:'4605_17'};
      b.series={...b.series,floors:5,pitch:2.80,sill:1.37,edges:{...b.series.edges,17:rear}};
    }else if(b.i===2202){
      b.series={...b.series,floors:3,pitch:2.98,sill:2.64};
    }
  }
}

function service(cells,x,w,low,height,index){
  if(cells.some(c=>c.l<x+w/2+.1&&c.r>x-w/2-.1&&c.b<low+height+.1))return;
  cells.push({axis:-1-index,l:x-w/2,r:x+w/2,b:low,t:low+height,source:'survey',
    kind:'window',cellar:true,row:-1,balcony:false,deck:0});
}

// The painter in estateFacades50 partitions all these colours around
// the same openings that are handed back to the glazing renderer.
export function paintEstateFacades52(b,i,bays,L,H,stripe,end,quad,triangle){
  let paint=stone;
  if(b.i===3128&&b.series?.entrances?.[0]?.recess129&&(i===1||i===2)){
    // 3128_1 and SRF1: cool grey base up to 3.70 m. The end-wall
    // recesses are paired at 6.45, 9.98, 13.2, 16.35 on the upper pass.
    paint=[.776,.476,.248];
    stripe(0,L,0,3.70,[.423,.411,.51]);
    bays=bays.map(c=>{
      const y=c.row===0?1.26:4.82+(c.row-1)*3.18;
      return {...c,b:y,t:y+(c.row===0?1.53:1.24),skol60:true,panes:2};
    });
  }else if(b.i===3324){
    paint=amber;
    const front=i===11||i===15;
    if(front){
      paint=blush;
      const x=i===11?5.75:5.45;
      // The light panels are bounded by the firewalls, separate from
      // the narrow rose outline around the sheltered middle bay.
      if(i===11){
        stripe(.56,4.0,2.52,H,amber);
        for(const low of [5.89,22.64])stripe(.56,4,low,low+5.58,pale);
        stripe(8.15,L,5.87,H,pale);
      }else{
        stripe(0,3.04,5.88,H,pale);
        stripe(7.43,L,2.52,5.91,amber);
        stripe(7.43,L,5.91,H,pale);
      }
      stripe(x-1.83,x+1.83,2.52,H,amber);
      // The triangular crowns in both registered views are painted
      // on the infill. They do not form projecting pitched roofs.
      for(const y of [5.88,8.67]){
        triangle(x-1.78,x+1.78,y,y+1.10,.018,wine);
      }
      if(i===15)triangle(7.45,L,5.90,7.03,.018,blush);
      const old=bays.filter(q=>!q.cellar);
      bays=[...old];
      const vents=i===11?[2.48,5.81,8.97,9.79]:[1.53,2.35,5.47,9.09];
      vents.forEach((v,j)=>service(bays,v,.51,1.79,.57,j));
    }else if(i<=3||i>=6&&i<=9){
      // Blank upper gable across the two low projections.
    }else if(i===4){
      stripe(2.46,L,8.32,H,blush);
      stripe(3.13,L,8.94,H,pale);
      stripe(0,L,2.39,3.04,blush);
    }else if(i===10){
      stripe(L-.62,L,2.58,H,blush);
      stripe(0,L,2.45,3.24,blush);
    }else return;
    stripe(0,L,0,2.48,slate);
  }else if(b.i===4605&&i===17){
    paint=ochre;
    const band=(l,r,b,t,c)=>stripe(l,r,b,t,c);
    // Material boundaries are taken from the full registered wall,
    // not from the untextured side where most of the scan is missing.
    band(7.61,11.23,1.38,H,peach);
    band(11.23,18.42,1.38,H,[.606,.534,.388]);
    band(18.42,25.61,1.38,H,peach);
    band(29.27,36.48,1.38,11.55,peach);
    band(36.48,L,8.90,H,stone);
    band(43.69,47.26,1.38,8.91,peach);
    stripe(0,L,0,1.37,[.451,.377,.287]);
    // The small pairs sit between residential levels on the stairs.
    bays=bays.map(q=>q.r-q.l<.72?{...q,b:q.b-.55,t:q.t-1.09}:q);
  }else if(b.i===2202&&[0,2].includes(i)){
    bays=[...bays];
    const centres=i===0?[1.85,5.30,8.47,11.67,15.10,21.76]:[2.54,10.19,17.84,25.48,33.13];
    centres.forEach((x,j)=>service(bays,x,1.18,.88,.53,j));
    stripe(0,L,0,1.83,[.658,.494,.385]);
    if(i===0){
      end(.38,.60,.48,.735,[.83,.278,.167]);
      end(.103,.178,.245,.397,[.83,.278,.167]);
      end(.026,.327,.660,.726,[.492,.636,.686]);
    }else{
      end(.426,.559,.775,.958,[.846,.483,.273]);
      end(.05,.268,.557,.617,[.75,.569,.304]);
    }
    for(const q of bays)if(q.balcony){
      const x=(q.l+q.r)*.5,w=q.deck*.5-.065;
      quad(x-w,x+w,q.b+.065,q.b+.326,1.107,ochre);
    }
  }else if(b.i===2796&&i===5&&b.p.length===6&&b.series?.edges?.[5]?.noDoor){
    // Gable above the single-storey annex. The pair at 9.74 m
    // starts one level up: at the crest of the red roof SRF1 shows
    // continuous plaster, including the strip just above the ridge.
    paint=[.776,.476,.248];
    for(const y of [6.74,10.11])stripe(0,L,y,y+.39,[.539,.293,.123]);
    bays=bays.filter(c=>c.row>0&&(c.axis!==2||c.row>1)).map(c=>{
      const sill=4.93+3.16*(c.row-1);
      return {...c,b:sill,t:sill+1.14,skol60:true,panes:2};
    });
  }else if(b.i===2796&&b.series?.edges?.[i]&&(
    b.h===12.56&&i===3||b.h===3.06&&i===2)){
    // Mlynská: this is a rendering section, not the parent polygon.
    // The first half is the low link, the other half shows three bays.
    paint=[.776,.476,.248];
    stripe(0,L,0,.62,[.479,.302,.211]);
    if(i===3){
      for(const y of [3.36,6.52,9.68])stripe(0,L,y,y+.19,[.483,.271,.11]);
      stripe(0,L,H-.15,H,[.32,.19,.087]);
      bays=bays.map(c=>{
        const y=c.row===0?.91:4.69+3.16*(c.row-1);
        return {...c,b:y,t:y+(c.row===0?1.83:1.29),skol60:true,panes:2,
          transom:c.row===0,transomHeight:1.16};
      });
    }else{
      bays=bays.map(c=>{
        const short=c.axis===5||c.axis===6;
        return {...c,b:short?1.58:1.02,t:2.66,skol60:true,panes:1,transom:!short,transomHeight:1.11};
      });
    }
  }else return;
  return {paint,bays};
}

export function renderEstateRoofs52(b,builder,base){
  if(b.i===2796&&b.p.length===6&&b.series?.edges?.[3]?.noDoor){
    const f=localFacade47(b,3,builder,base),dark=[.136,.122,.11];
    // The string courses in 2796_5 terminate at the corner rainwater pipe.
    for(const y of [3.36,6.52,9.68])f.box(0,f.L-.08,y+.085,y+.19,.005,.107,[.795,.538,.303]);
    f.box(f.L-.13,f.L-.02,.13,b.h,.028,.143,dark);
    // Lamp head: 18 points in t_0_5 place the bracket at u≈26.4 m
    // from p[5], roughly .76 m forward of the scanned wall.
    const x=10.31;
    f.box(x-.077,x+.077,4.36,4.61,.01,.16,dark);
    f.box(x-.039,x+.039,4.47,5.24,.099,.176,dark);
    f.box(x-.041,x+.041,5.17,5.25,.148,.82,dark);
    f.box(x-.169,x+.169,5.17,5.38,.61,.94,dark);
    f.slab(x-.128,x+.128,5.164,.65,.90,[0,-1,0],[.793,.771,.679]);
  }
  if(b.i!==4605||b.c!=='cinziak'||b.rf?.m!=='flat')return;
  // GKÚ/NLC 2024 orthomosaic and the SRF1 rooftop clusters at u=26.7
  // and 47.8. The 17.45 m room is built by apartmentRoofDetails.
  const frame={x:-359.2,z:-512.3,dx:.85046,dz:.526039};
  const y=base+b.h;
  const box=(u,v,w,d,lo,hi,key,color)=>roofBox(builder,frame,u,v,y+lo,y+hi,w,d,key,color);
  for(const [u,v]of [[7.35,3.21],[11.42,3.21],[25.18,3.21],[29.21,3.21],[10.49,9.28],[28.42,9.31],[46.37,9.32]]){
    box(u,v,.56,1.12,.06,1.34,'plasterClean',[.478,.431,.343]);
    box(u,v,.68,1.26,1.32,1.45,'anthraciteMetal');
  }
  for(const [u,v,tip]of [[26.74,5.27,6.42],[47.77,5.12,7.55]]){
    builder.antennaPass?.(true);
    box(u,v,.097,.097,.06,tip,'anthraciteMetal');
    box(u,v,1.81,.09,tip-1.27,tip-1.18,'anthraciteMetal');
    box(u,v,.08,1.54,tip-.75,tip-.67,'anthraciteMetal');
    builder.antennaPass?.(false);
  }
}

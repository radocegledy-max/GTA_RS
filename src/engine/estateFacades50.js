import {janosikova159} from './janosikova159.js';
import {prepareSportova157,sportova157} from './sportova157.js';
import {prepareRimava96,rimavaWall96} from './estateRimava96.js';
import {gorkehoWall84} from './estateApproaches84.js';
import {roznavskaWall83} from './estateApproaches83.js';
import {prepareZeleznicna82,paintZeleznicna82} from './estateApproaches82.js';
import {prepareBartok78,paintBartok78} from './estateApproaches78.js';
import {janosikova77} from './estateApproaches77.js';
import {malohontska76} from './estateApproaches76.js';
import {westLanding75} from './estateApproaches75.js';
import {courtyardWall74,courtyardSection74} from './estateApproaches74.js';
import {prepareApproaches73,approachWall73,gorkehoEnd143} from './estateApproaches73.js';
import {prepareSidlisko97,paintSidlisko97} from './estateSidlisko97.js';
import {prepareApproaches90} from './estateApproaches90.js';
import {svobodu91} from './svobodu91.js';
import {svobodu90} from './svobodu90.js';
import {prepareSvobodu72,svobodu72} from './estateFacades72.js';
import {prepareNovomeskeho71,novomeskeho71} from './estateFacades71.js';
import {prepareGables102,gable102} from './estateGables102.js';
import {prepareVansovej70,vansovej70} from './estateFacades70.js';
import {prepareFacades69,paintFacades69} from './estateFacades69.js';
import {gables67} from './estateFacades67.js';
import {prepareSvobodu66,svobodu66} from './estateFacades66.js';
import {malohontska65} from './estateFacades65.js';
import {prepareWest64,west64} from './estateFacades64.js';
import {rear63} from './estateFacades63.js';
import {rybarska62,rybarskaEnds} from './estateFacades62.js';
import {druzstevna61} from './estateFacades61.js';
import {skolska60} from './estateFacades60.js';
import {shapeEstateFacades59,prepareMladeze59,skolska59} from './estateFacades59.js';
import {prepareEstateFacades58,paintEstateFacades58} from './estateFacades58.js';
import {prepareEstateFacades57,paintEstateFacades57,loggias57} from './estateFacades57.js';
import {prepareEstateFacades56,shapeEstateFacades56,paintEstateFacades56} from './estateFacades56.js';
import {prepareEstateFacades54,paintEstateFacades54} from './estateFacades54.js';
import {prepareEstateFacades53,paintEstateFacades53} from './estateFacades53.js';
import {prepareEstateFacades52,paintEstateFacades52} from './estateFacades52.js';
import {prepareEstateFacades51,paintEstateFacades51} from './estateFacades51.js';
import {paintBlock} from './blockPaint.js';
import {surveyedEntries,landingSlot} from './blockStairs.js';

// Dimensions are in metres from p[edge]. Projected street photographs
// constrain the opening widths and finishes. Use the complete SRF1 wall
// section to count levels when the panorama cuts off the upper rows.
const length=(b,j)=>Math.hypot(...b.p[j].map((p,k)=>p-b.p[(j+1)%b.p.length][k]));
const profile=(centres,w,balconies=[])=>({
  windows:centres.map((x,j)=>[x,Array.isArray(w)?w[j]:w]),balconies
});
const stone=[.681,.692,.666], eggshell=[.812,.789,.725], grey=[.317,.352,.419];
const amber=[.817,.247,.067], rose=[.72,.218,.193], paleRose=[.85,.56,.48];
const lightGreen=[.48,.748,.179], grass=[.189,.433,.049];
const survey=new Set([2202,2377,2380,2381,2383,3333,3341,4045,4347,4885]);

export function prepareEstateFacades50(models){
  prepareEstateFacades51(models);
  prepareEstateFacades52(models);
  prepareEstateFacades53(models);
  prepareEstateFacades54(models);
  prepareEstateFacades56(models);
  prepareEstateFacades57(models);
  prepareEstateFacades58(models);
  prepareMladeze59(models);
  prepareWest64(models);
  prepareSvobodu66(models);
  prepareFacades69(models);
  prepareVansovej70(models);
  prepareGables102(models);
  prepareNovomeskeho71(models);
  prepareSvobodu72(models);
  for(const b of models){
    if(b.c!=='cinziak'||!survey.has(b.i))continue;
    const series={...b.series,edges:{...b.series?.edges}};
    const edges=series.edges;
    switch(b.i){
      case 2202:
        // 2202_4 has one pair to the right of a blank red panel.
        edges[4]={...profile([length(b,4)*.79],1.53),surveyKey:'2202_4'};
        break;
      case 3341:
        // Družstevná 839/8. Two rows at y~3.15 and 6.05, not three
        // small rows inserted between the plinth and the eave.
        Object.assign(series,{floors:2,pitch:2.96,sill:2.35});
        break;
      case 4347:
        prepareZeleznicna82(series);
        break;
      case 2377:
        // Eight full rows, centred at 4.7…24.9 on the lower SRF1 pass.
        // Match the pavement and BU parapet before fitting the sill.
        Object.assign(series,{floors:8,sill:3.22,pitch:2.88,dob126:true});
        // The last pair on 2377_0 aligns with the seam at the first
        // entrance. Preserve the regular opening grid. This block has
        // individually mounted decks, see the surveyed locations below.
        edges[0]={...profile([2.81,6.42,9.71],[2.2,2.2,1.19]),entryAxes:[2],floors:8};
        edges[2]={...edges[2],windows:[[1.68,1.04],[7.64,1.81]],balconies:[]};
        break;
      case 4045:
        // Cukrovarská. The small service openings sit below a dark
        // plinth. The five rows on 4045_7 start at y≈4.1 m and end
        // below the eaves. Use the seven existing measured stair axes
        // to avoid basement openings behind the landings.
        Object.assign(series,{floors:5,pitch:2.85,sill:4.08,basement:grey,
          entrances:surveyedEntries(b)});
        for(const [j,ref] of Object.entries(edges)){
          if(!ref.windows?.length)continue;
          const L=length(b,+j),count=Math.round(L/1.76);
          edges[j]={...ref,cellar:Array.from({length:count},(_,n)=>L*(n+.5)/count)};
        }
        break;
      case 4885:
        // Gorkého 1674. 4885_21 and _25 show five rows, with narrow
        // ventilators below. Window centres at 4.5, 7.4, 10.3, 13.2, 16.0.
        Object.assign(series,{floors:5,pitch:2.87,sill:3.76,basement:grey});
        for(const [j,ref] of Object.entries(edges)){
          const door=series.entrances.find(d=>d.edge===Number(j));
          const cellar=ref.windows.map(([x])=>x).filter(x=>!door||Math.abs(x-door.x)>1.18);
          edges[j]={...ref,cellar};
        }
        break;
    }
    b.series=series;
  }
  prepareSidlisko97(models);
  prepareApproaches73(models);
  prepareBartok78(models);
  prepareApproaches90(models);
  prepareRimava96(models);
  prepareSportova157(models);
}

// P. Dobšinského 40/42. Only at these particular windows is there
// a 2.4 m wide return 1.8 m out from the registered plan (about 2.1 m
// out from the plaster). The SRF1 face remains visible on intervening
// levels. Rows count from zero, axes follow the direction of each edge.
// Never copy these offsets to neighbouring buildings. The upper portion
// of one gable includes a second, vertically displaced pass.
const decks2377={
  0:{0:[2,5],1:[6]},
  1:{0:[1,3,5,7],2:[4,6],3:[3],5:[1,3,7],6:[6]},
  2:{1:[3,5]},
  3:{0:[2,4],1:[6],3:[7],4:[2,5],5:[4,7],6:[2,6],8:[4],9:[3,7]}
};
function mountedDecks(i,bays){
  const axes=decks2377[i];
  if(!axes)return bays;
  return bays.map(c=>axes[c.axis]?.includes(c.row)
    ?{...c,b:c.b-.83,balcony:true,deck:2.44}:c);
}

// Green horizontal panels between ordinary rows of Cukrovarská 1604.
// The phase restarts at each landing, as in 4045_7, _9 and _11.
const greenAxes={7:[0,3,5,8,10],9:[0,2,5],11:[0,3,5,8,10,13]};

// A patch is a measured rectangle of render, not an image pasted across
// windows. Decompose each horizontal course into the complement of the
// openings. All colours share one UV origin. No coincident paint planes.
export function wallCourses(width,low,top,cells,patches,base,quad){
  const limit=(v,min,max)=>Math.max(min,Math.min(max,v));
  const cuts=[...new Set([low,top,...cells.flatMap(c=>[c.b,c.t]),...patches.flatMap(r=>[r[2],r[3]])]
    .map(y=>limit(y,low,top)))].sort((a,b)=>a-b);
  for(let k=1;k<cuts.length;k++){
    const b=cuts[k-1],t=cuts[k],mid=(b+t)*.5;
    if(t-b<1e-7)continue;
    const holes=cells.filter(q=>q.b<mid&&q.t>mid);
    const spans=patches.filter(r=>r[2]<mid&&r[3]>mid);
    const ends=[...new Set([0,width,...holes.flatMap(q=>[q.l,q.r]),...spans.flatMap(r=>[r[0],r[1]])]
      .map(x=>limit(x,0,width)))].sort((a,b)=>a-b);
    for(let j=1;j<ends.length;j++){
      const l=ends[j-1],r=ends[j],x=(l+r)*.5;
      if(r-l<1e-7||holes.some(c=>c.l<x&&c.r>x))continue;
      let rgb=base;
      for(const row of spans)if(row[0]<x&&row[1]>x)rgb=row[4];
      quad(l,r,b,t,0,rgb);
    }
  }
}

// Replaces paintBlock at its call site and returns the same cells that
// the renderer must glaze. The unreviewed walls use the original path.
export function paintEstateFacades50(builder,b,info,i,origin,tangent,n,base,bottom,bays,tint,opening){
  const normal=()=>{
    paintBlock(builder,b,info,i,origin,tangent,n,base,bottom,bays,tint,opening);
    return bays;
  };
  if(opening&&b.i===4529&&(i===32||i===33)&&b.series?.floors===5)bays=loggias57(bays);
  const recess129=opening&&b.i===3128&&i===1&&b.series?.entrances?.[0]?.recess129;
  const skolska10=b.i===2629&&b.p.length===17&&b.h===11.69&&(i===16||i===0||i===1);
  if((opening&&!recess129)||(info.edges[i].party&&!skolska10))return normal();
  bays=shapeEstateFacades56(b,i,info,bays);
  bays=shapeEstateFacades59(b,i,info,bays);
  const L=info.edges[i].len,H=b.h;
  const patches=[],stripe=(l,r,low,top,color)=>patches.push([l,r,low,top,color]);
  const end=(l,r,low,top,color)=>stripe(l*L,r*L,low*H,top*H,color);
  let paint=eggshell;
  const point=(x,y,d)=>[origin[0]+x*tangent[0]+n[0]*d,base+y,origin[1]+x*tangent[1]+n[2]*d];
  function quad(l,r,lo,hi,d,rgb,material='plasterClean'){
    builder.addQuad(material,point(l,lo,d),point(r,lo,d),point(r,hi,d),point(l,hi,d),
      [l/4.2,lo/4.2],[r/4.2,lo/4.2],[r/4.2,hi/4.2],[l/4.2,hi/4.2],n,rgb);
  }
  // #2634 ends well below the eaves of Školská 10. Its cadastral
  // party line still hides the ground floor. The red field above it
  // continues around the 64 cm return, without residential windows.
  if(skolska10){
    const red=[.732,.16,.109];
    const band=i===16?[5.12,L]:i===0?[0,L]:[0,.36];
    const body=i===1?[.757,.644,.484]:[.675,.676,.488];
    const patches=[[...band,5.04,9.43,red]];
    wallCourses(L,bottom,b.h,[],patches,body,quad);
    return [];
  }
  if(!bays.length&&rybarskaEnds(b,i,L,H,stripe,builder,base)){
    wallCourses(L,bottom,H,bays,patches,b.series.tint[i],quad);
    return bays;
  }
  if(b.series?.janosikova159){
    const slots=janosikova159(b,i,bays);
    wallCourses(L,bottom,H,slots,patches,tint,quad);
    return slots;
  }
  if(b.series?.sportova157){
    const wall=sportova157(b,i,bays,L,stripe,tint);
    wallCourses(L,bottom,H,wall.bays,patches,wall.paint,quad);
    return wall.bays;
  }
  if(b.series?.sidlisko97){
    const wall=paintSidlisko97(b,i,bays,L,H,stripe,quad);
    wallCourses(L,bottom,H,wall.bays,patches,wall.paint,quad);
    return wall.bays;
  }
  function triangle(l,r,lo,hi,d,rgb){
    builder.addTri('plasterClean',point(l,lo,d),point(r,lo,d),point((l+r)/2,hi,d),
      [0,0],[1,0],[.5,1],n,rgb);
  }
  if(b.i===2377)bays=mountedDecks(i,bays);
  if(b.i===856||b.i===857||b.i===927){
    const wall=gable102(b,i,bays,L,H,stripe);
    if(wall){
      wallCourses(L,bottom,H,wall.bays,patches,wall.paint,quad);
      return wall.bays;
    }
  }
  if(b.series?.rimava96){
    const wall=rimavaWall96(b,i,bays,L,H,stripe,quad,builder,point,n);
    if(!wall)return normal();
    wallCourses(L,bottom,H,wall.bays,patches,wall.paint,quad);
    return wall.bays;
  }
  if(b.series?.svobodu90||b.series?.svobodu91){
    const decorate=b.series.svobodu91?svobodu91:svobodu90;
    const wall=decorate(b,i,bays,L,H,stripe);
    if(!wall)return normal();
    wallCourses(L,bottom,H,wall.bays,patches,wall.paint,quad);
    return wall.bays;
  }
  const update=gorkehoWall84(b,i,bays,L,stripe)??roznavskaWall83(b,i,bays,L,H,stripe)??paintZeleznicna82(b,i,bays,L,stripe)??paintBartok78(b,i,bays,L,H,stripe)??janosikova77(b,i,bays,L,H,stripe,builder,base)??malohontska76(b,i,bays,L,H,stripe)??westLanding75(b,i)??courtyardWall74(b,i,L,stripe)??approachWall73(b,i,L,stripe)??svobodu72(b,i,bays,L,H,stripe)??novomeskeho71(b,i,bays,L,H,stripe)??vansovej70(b,i,bays,L,H,stripe)??paintFacades69(b,i,bays,L,H,stripe,builder,base)??gables67(b,i,bays,L,H,stripe,quad,info)??svobodu66(b,i,bays,L,H,stripe)??malohontska65(b,i,bays,L,H,stripe)??west64(b,i,bays,L,H,stripe)??rear63(b,i,bays,L,stripe)??rybarska62(b,i,bays,L,H,stripe)??druzstevna61(b,i,bays,L,H,stripe)??skolska60(b,i,bays,L,H,stripe)??skolska59(b,i,bays,L,H,stripe)??paintEstateFacades58(b,i,bays,L,H,stripe,quad,triangle)??paintEstateFacades57(b,i,bays,L,H,stripe,quad)??paintEstateFacades56(b,i,bays,L,H,stripe,end)??paintEstateFacades54(b,i,bays,L,H,stripe,end)??paintEstateFacades53(b,i,bays,L,H,stripe,end)??paintEstateFacades52(b,i,bays,L,H,stripe,end,quad,triangle)??paintEstateFacades51(b,i,bays,L,H,stripe,end,quad);
  if(update){
    const face=update.step46?update.step46(b,i,H,builder,base,bottom,quad):update.cladding71 ? (a,c,y,h,d,col)=>
      quad(a,c,y,h,d,col,col===update.paint?'novomeskehoCladding':'plasterClean') : quad;
    const cuts=recess129?[...update.bays,{l:opening[0],r:opening[1],b:bottom,t:opening[2]}]:update.bays;
    const doors=b.court158?.[i]?.doors;
    wallCourses(L,bottom,H,doors?cuts.concat(doors):cuts,patches,update.paint,face);
    return update.bays;
  }
  switch(b.i){
    case 2202:
      if(i===4)end(.11,.54,.24,.77,[.83,.278,.167]);
      else if(i===0)end(.38,.57,.37,.66,[.83,.278,.167]);
      else return normal();
      stripe(0,L,0,1.1,[.629,.45,.34]);
      break;
    case 2380:
      if(i!==1)return normal();
      paint=[.58,.636,.68];
      // 2380_1 ends below the parapet in the photo atlas. Use the
      // SRF1 returns in the two missing metres as well. The long
      // faces stand 1.13 and 1.49 m in from the registered corners.
      {
        const map=u=>L*(u-1.13)/(14.31258-1.13-1.49);
        const pearl=[.681,.71,.712];
        stripe(0,map(6.56),14.47,H,pearl);
        stripe(map(5.05),map(6.56),6.95,15.92,[.383,.609,.17]);
        stripe(map(6.56),map(9.27),5.41,15.48,pearl);
        stripe(map(10.68),L,2.62,12.25,[.35,.405,.48]);
        stripe(0,L,0,2.62,grey);
      }
      break;
    case 2381:{
      if(![1,2,3,7,12,16,21,22,23,25,27,29,30,32].includes(i))return normal();
      paint=paleRose;
      if(i===2||i===22){
        const x=info.edges[i].ref?.windows?.[0]?.[0];
        if(!Number.isFinite(x))return normal();
        stripe(x-1.28,x+1.28,1.2,H-.69,rose);
      }else if([7,12,16].includes(i))end(.77,1,0,1,rose);
      else if([27,30].includes(i)){
        paint=rose;
        end(.19,.81,.19,.91,paleRose);
      }else if(i===23)end(.75,1,0,1,rose);
      else end(0,.23,0,1,rose);
      stripe(0,L,0,.92,grey);
      break;
    }
    case 3333:
      // 3333_0, _5 and _9 show an uninterrupted darker ground
      // storey below four rows of open, red-backed balconies.
      if(b.series?.edges?.[i]?.west862){
        paint=b.series.tint[i];
        for(const c of bays)if(c.balcony&&c.row===1){
          const x=(c.l+c.r)/2;
          stripe(x-1.80,x+1.80,2.95,H,b.series.loggia);
        }
        bays=bays.map(c=>c.balcony?{...c,deck:3.30,west862:true}:
          {...c,skol60:true,panes:c.r-c.l>1.8?3:2});
      }else if(i===10){
        stripe(0,L,2.95,8.56,[.59,.66,.68]);
        stripe(4.42,7.32,2.95,H,rose);
      }else return normal();
      stripe(0,L,0,2.95,[.51,.56,.41]);
      break;
    case 4045:{
      const court=courtyardSection74(b,i,bays,L,stripe);
      if(court){
        bays=court.bays;
        paint=court.paint;
        break;
      }
      paint=stone;
      const green=(a,c,d,e)=>end(a,c,d,e,lightGreen);
      if(i===6||i===12||i===27){
        const dark=[.38,.424,.467];
        end(.05,.81,.27,.68,dark);
        end(.25,.55,.49,1,dark);
        green(.00,.24,.41,.49);green(.49,.69,.31,.39);green(.31,.60,.69,.77);green(.72,1,.56,.64);
      }
      const street=[7,8,9,11].includes(i);
      if(street){
        // Half-storey landings lie below the regular residential sills.
        bays=bays.map(q=>q.row>0&&landingSlot(4045,i,(q.l+q.r)*.5)
          ?{...q,b:q.b-1.44,t:q.t-1.15}:q);
        for(const c of bays){
          if(c.cellar||c.row===0)continue;
          const x=(c.l+c.r)*.5;
          if(landingSlot(4045,i,x)){
            stripe(x-1.37,x+1.37,c.b-.21,c.t+.22,lightGreen);
          }else if(greenAxes[i]&&greenAxes[i].includes(c.axis)===(c.row%2===0))stripe(x-1.22,x+1.22,c.b-1.16,c.b-.12,lightGreen);
        }
      }else{
        const stacks=bays.filter(q=>q.balcony&&q.row===1);
        for(const q of stacks)stripe(q.l-.54,q.r+.54,2.71,H,[.624,.68,.481]);
        // Sheet between existing rail posts, just proud of the metal
        // profile, as on 4045_1, _5, _13, _18, _22 and _36.
        if(i!==32)for(const q of bays)if(q.balcony&&!q.deck56){
          const x=(q.l+q.r)*.5,half=q.deck*.5-.10;
          quad(x-half,x-.03,q.b+.076,q.b+.896,1.107,grass);
          quad(x+.03,x+half,q.b+.076,q.b+.896,1.107,grass);
        }
      }
      stripe(0,L,0,2.62,grey);
      if(street){
        const portals4045={7:[9.97,27.97],8:[1.84],9:[16.70],11:[9.14,27.14,45.14]};
        for(const px of portals4045[i]||[]){
          stripe(Math.max(0,px-1.65),Math.min(L,px+1.65),0,3.65,lightGreen);
        }
      }
      break;
    }
    case 4885:
      if(i===1||i===16){
        gorkehoEnd143(b,i,stripe,builder,base,amber);
      }else if([21,25].includes(i))stripe(L*.5,L,2.9,11.45,amber);
      else if([7,11].includes(i))stripe(0,L*.235,2.9,11.45,amber);
      else if(i===2)stripe(L*.51,L,2.9,11.45,amber);
      else if(i===15)stripe(0,L*.49,2.9,11.45,amber);
      else if(i===9||i===13){
        stripe(0,L,2.91,b.approach73?11.45:14.43,amber);
        // Here the previously reserved ground door is now below
        // the raised residential grid. Continue the first loggia.
        const first=bays.find(q=>q.row===1&&q.balcony);
        if(first&&!bays.some(q=>q.row===0))bays=[{...first,b:first.b-info.pitch,t:first.t-info.pitch,row:0},...bays];
      }else return normal();
      stripe(0,L,0,2.88,grey);
      break;
    default:return normal();
  }
  wallCourses(L,bottom,H,bays,patches,paint,quad);
  return bays;
}

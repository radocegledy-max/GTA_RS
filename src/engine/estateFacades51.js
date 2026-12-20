import {paintDobs88,rear1096} from './estateApproaches88.js';
import {prepareHostinskeho87,frontage87} from './estateApproaches87.js';
import {prepareDobsinskeho86,openings86} from './estateApproaches86.js';
import {pair85,openings85} from './estateApproaches85.js';
import {dobsinskeho80} from './estateApproaches80.js';
import {surveyedEntries} from './blockStairs.js';

// SRF1 elevations are relative to the rendered base. Each floor has
// ten axes at 3.60 m centres on the loggia side. The two central
// positions on the opposite wall belong to half-level landings.
// [first sill, pitch, loggia edge, first centre, landing edge, first centre]
const five={
  2354:[4.12,2.85,1,1.93,3,2.89],
  2356:[4.98,2.83,0,2.43,6,2.95],
  2358:[4.14,2.85,1,1.96,3,2.95],
  2361:[4.10,2.85,1,1.93,3,2.94],
  2363:[4.79,2.83,0,2.43,2,2.61],
  2379:[4.31,2.87,3,2.42,1,2.40],
  2380:[4.07,2.86,2,2.45,0,3.08]
};
const grey=[.33,.36,.403],putty=[.71,.66,.576],cream=[.839,.799,.69];
const orange=[.89,.32,.107],red=[.736,.144,.101],green=[.47,.74,.2];
const yellow=[.789,.536,.262],lemon=[.791,.737,.493],rose=[.812,.107,.166];
const blue=[.513,.654,.74],peach=[.841,.534,.43],mint=[.254,.627,.443];
const rows={
  2354:[.379,.234,.196],2356:[.64,.654,.608],2358:grey,2361:[.59,.41,.275],
  2363:[.654,.579,.513],2379:grey,2380:grey,2376:grey,2378:[.49,.245,.201],3081:grey
};
const panel=(centres,balconies=[],width=2.15)=>({
  windows:centres.map((x,j)=>[x,Array.isArray(width)?width[j]:width]),balconies
});
const door=(edge,x)=>({edge,x,confirmed:true});
const run=(x,n=10)=>Array.from({length:n},(_,k)=>x+3.6*k);
function measured(b,h){
  b.h=b.blockHeight=h;
  b.calibrated=false;
  b.estimate={source:'scan',h};
}
// GKÚ 2024 orthomosaic and the returns on the short ends show a pitched
// envelope on these three. Keep the existing ZBGIS maximum elevations.
function hip(b,h,top){
  measured(b,h);
  b.rf={m:'hip',e:b.p};
  b.surveyRidge=top;
  b.rise=top-h;
  b.r='roofTerra';
}
function plant(b,series,h,top,[x,z,dx,dz],u,v){
  measured(b,h);
  series.rooms=u.map(t=>({x:x+t*dx-v*dz,z:z+t*dz+v*dx,
    dx,dz,w:4,d:3.85,rise:top-h-.42}));
}

export function prepareEstateFacades51(models){
  for(const b of models){
    const id=b.i;
    if(b.c!=='cinziak'||!rows[id])continue;
    const series={...b.series,edges:{...b.series?.edges},basement:rows[id]};
    const e=series.edges;
    if(five[id]){
      const [sill,pitch,front,start,rear,offset]=five[id];
      Object.assign(series,{floors:5,sill,pitch});
      // Preserve direct photo links on the observed loggia walls.
      if(!e[front]?.surveyKey)e[front]=panel(run(start),[0,4,5,9]);
      const centres=run(offset);
      const stepped=surveyedEntries(b);
      if(stepped)for(const [n,d]of stepped.entries())if(!d.court80&&!d.low85)centres[n*5+2]=d.x;
      const widths=centres.map((_,k)=>k%5===2?1.52:2.16);
      if(id===2354){
        // The north face is split at 11.72 m, through neither landing.
        const L=Math.hypot(...b.p[4].map((x,k)=>x-b.p[3][k]));
        e[3]=panel(centres.slice(0,3),[],widths.slice(0,3));
        e[4]=panel(centres.slice(3).map(x=>x-L),[],widths.slice(3));
        series.entrances=[door(3,centres[2]),door(4,centres[7]-L)];
      }else{
        e[rear]=panel(centres,[],widths);
        // Surveyed landings on the stair side take priority. For 26/28,
        // 32/34 and 20/22 the MV SR points, paired paths and returns
        // instead locate both level doors on the loggia side.
        series.entrances=stepped??[door(front,start+7.2),door(front,start+25.2)];
      }
      pair85(b,series);
      prepareDobsinskeho86(b,series);
      if(id===2356)hip(b,18.64,20.84);
      if(id===2363)hip(b,18.88,20.64);
      if(id===2379)hip(b,18.86,19.82);
    }else if(id===2378){
      // Hostinského 32,34,36. Two seven-axis runs separated by a joint.
      // Six complete rows and a smaller service storey. The red attic
      // fascia surrounds the upper windows, it is not an extra floor.
      Object.assign(series,{floors:6,sill:3.94,pitch:2.86,
        entrances:[door(3,9.95),door(4,1.67),door(4,16.18)]});
      prepareHostinskeho87(b,series);
      e[3]=panel([2.15,5.75,9.35,12.95,16.55,20.15],[1,3,5]);
      e[4]=panel([.95,4.55,8.15,11.75,15.35,18.95,22.55],[1,3,5]);
      plant(b,series,20.08,22.75,[-342.16,747.32,.910509,.413488],[9.55,23.93,38.39],3.39);
    }else if(id===3081){
      // Dobšinského 36/38. The two blank shafts project towards the
      // entrance. One is split at a cadastral joint. Neither has glazing.
      Object.assign(series,{floors:8,sill:3.62,pitch:2.81,
        entrances:[{...door(8,2.17),span:[8,9].reduce((n,j)=>n+Math.hypot(...b.p[j].map((x,k)=>x-b.p[j+1][k])),0)},door(0,2.28)]});
      for(const j of [8,9,0])e[j]=panel([]);
      plant(b,series,25.39,27.97,[-345.90,654.83,.005333,-.999986],[9.8,27.8],5.17);
    }else if(id===2376){
      Object.assign(series,{floors:8,sill:4.04,pitch:2.84,
        entrances:[door(0,1.1),door(0,18.84)]});
    }
    b.series=series;
  }
}

// Colour bands follow the registered elevations. The narrower windows
// at the two stair axes sit half a landing below the regular floor.
export function paintEstateFacades51(b,i,bays,L,H,stripe,end,quad){
  const id=b.i;
  if(!rows[id]&&id!==2384)return;
  const updated=dobsinskeho80(b,i,bays,L,H,stripe);
  if(updated)return updated;
  if(id===2380&&i===1)return; // 2380_1 already registered in 50.
  const panel=(x,w,low,top,color)=>stripe(x-w/2,x+w/2,low,top,color);
  const stack=(q,color)=>{
    const x=(q.l+q.r)*.5,w=q.deck*.5-.09;
    quad(x-w,x+w,q.b+.076,q.b+.895,1.107,color);
  };
  let paint=cream;
  if(five[id]){
    const [sill,pitch,front,start,rear]=five[id];
    const low=sill-.91,crown=low+5*pitch,band=low+pitch;
    const accent=({2354:orange,2356:mint,2358:peach,2361:peach,2363:peach,2379:red,2380:green})[id];
    if(id===2354)paint=[.543,.595,.675];
    if(id===2361)paint=lemon;
    if(id===2363)paint=[.852,.687,.521];
    if(i===front){
      if(id===2354||id===2380){
        for(const x of [start+7.20,start+25.20]){
          panel(x,3.54,band,crown,accent);
          panel(x,2.52,band+.50,crown-.49,paint);
        }
      }
      if(id===2358){
        panel(start+9.0,7.2,band,band+pitch*3,peach);
        panel(start+27,7.2,band,band+pitch*3,peach);
      }
      if(id===2361)for(const x of [start+7.20,start+25.20])panel(x,3.6,band,band+pitch*3,peach);
      if(id===2379)panel(start+25.2,10.8,low,low+pitch*4,red);
      if(id===2356||id===2363)for(const x of [start,start+14.4,start+18,start+32.4])panel(x,3.6,low,crown,accent);
      for(const q of bays)if(q.balcony){
        const color=id===2356&&q.row===0?orange:id===2354||id===2358||id===2380?accent:cream;
        if(!b.series?.paired85&&!b.series?.dobs86)stack(q,color);
      }
    }else if(i===rear||(id===2354&&i===4)){
      const landing=q=>!q.cellar&&q.r-q.l<1.6;
      bays=bays.map(q=>landing(q)?{...q,b:q.b-pitch/2,t:q.t-pitch/2}:q);
      for(const q of bays){
        if(!landing(q)||q.row!==1)continue;
        const x=(q.l+q.r)*.5;
        if(id===2354){
          panel(x,3.49,sill+.61,H,accent);
          panel(x,2.51,sill+1.15,H-.44,paint);
          for(let k=1;k<=3;k++)for(const p of [-7.2,7.2])panel(x+p,1.56,low+k*pitch,low+k*pitch+1.22,accent);
        }else if(id===2358||id===2361||id===2380||id===2356){
          panel(x,3.59,low,H,accent);
        }
      }
      if(id===2358){
        panel(18.9,7.2,band,band+pitch*2,peach);
        for(const x of [2.83,35.35])panel(x,3.59,band,band+pitch*2,peach);
      }
    }else if(id===2354&&[0,2].includes(i)){
      // 2354_0 and _2: single, offset gable strip.
      end(0,.68,.13,.54,[.40,.44,.505]);
      panel(i===0?5.12:8.33,2.37,low,H,orange);
    }else if(id===2379&&i===0){
      end(.5,1,.1,.97,[.65,.716,.645]);
      end(.308,.681,.437,.702,red);
    }else if(id===2356&&i===7)end(0,.43,.13,.47,[.503,.736,.695]);
    else if(id===2358&&i===2){
      end(0,.64,.14,.53,[.475,.522,.64]);
      end(.66,1,.22,.85,lemon);
    }
    stripe(0,L,0,low,rows[id]);
    if(b.series?.paired85)bays=openings85(b,i,bays,L,stripe);
    if(b.series?.dobs86)bays=openings86(b,i,bays);
  }else if(id===2378){
    paint=putty;
    if(i===2||i===5){
      // 2378_2 and 2378_5 have a red frame with staggered short
      // lime and ivory panels. Both ends are blind.
      const tone=[.678,.137,.141];
      paint=tone;
      if(i===2){
        end(0,.68,.154,.862,putty);
        end(.12,.33,.79,.932,putty);
        end(.45,.65,.749,.845,green);
        end(.45,.65,.632,.719,cream);
        end(.26,.46,.49,.575,green);
        end(0,.216,.49,.575,cream);
        end(0,.58,.21,.286,cream);
        end(.677,.858,.21,.286,green);
      }else{
        end(.238,.925,.158,.843,cream);
        end(.64,.91,.72,.96,cream);
        end(.242,.469,.653,.731,green);
        end(.531,.976,.439,.511,green);
        end(.06,.308,.181,.254,cream);
        end(.319,.893,.181,.254,green);
      }
    }else if(i===3||i===4){
      stripe(0,L,H-2.95,H,[.68,.161,.143]);
      for(const q of bays){
        if(q.balcony){
          const x=(q.l+q.r)*.5;
          if(q.row===1)panel(x,3.44,2.92,H,q.axis===3?green:[.363,.247,.233]);
          if(!b.series?.host87)stack(q,green);
        }else if(!q.cellar&&[1,2,4].includes(q.row)){
          panel((q.l+q.r)*.5,2.20,q.b-1.10,q.b-.13,green);
        }
      }
      stripe(0,L,2.74,3.08,[.415,.178,.14]);
    }else return;
    stripe(0,L,0,1.05,grey);
    if(i===3||i===4)bays=frontage87(b,i,bays,L,stripe);
  }else if(id===2376||id===3081){
    const tall=id===2376,rear=tall?2:4,sides=tall?[1,3]:[3,5];
    const accent=tall?rose:blue;
    paint=tall?[.838,.611,.394]:yellow;
    if(tall)stripe(0,L,8.48,18.19,[.887,.437,.149]);
    if(i===rear){
      for(const x of [9.56,27.57]){
        panel(x,tall?2.54:3.60,2.84,H-.55,accent);
        panel(x,1.21,2.84,H-1.75,tall?yellow:[.288,.411,.50]);
      }
    }else if(sides.includes(i)){
      const x=bays.find(q=>q.row===1);
      if(x)panel((x.l+x.r)*.5,tall?2.88:2.22,2.87,H,accent);
    }else{
      for(const q of bays)if(q.balcony){
        const x=(q.l+q.r)/2;
        if(q.row===1){
          panel(x,3.50,2.72,H-.23,accent);
          if(!tall)panel(x,3.50,8.34,14.01,[.772,.415,.143]);
        }
        if(!b.dobs88)stack(q,tall?rose:(![2,3].includes(q.row)?cream:yellow));
      }
    }
    stripe(0,L,0,2.77,grey);
    if(b.dobs88){
      bays=paintDobs88(b,i,bays,L,stripe);
      const rearWall=rear1096(b,i,paint,bays,stripe);
      if(rearWall)return rearWall;
    }
  }else if(id===2384){
    // Registered #10 and #30 and matching #1, #7 and #33 show a
    // vermilion band between stacked panes and below the eaves.
    if(![1,5,7,10,30,33].includes(i))return;
    const q=bays.find(q=>q.row===1&&q.axis===0);
    if(q)panel((q.l+q.r)/2,q.r-q.l+.12,[10,30].includes(i)?2.30:3.00,H,orange);
    stripe(0,L,H-.50,H,orange);
    stripe(0,L,0,.92,grey);
  }
  return {paint,bays};
}

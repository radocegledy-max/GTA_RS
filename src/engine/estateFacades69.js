import {serviceEnd4620} from './service4620.js';
import {localFacade47} from './retail47.js';

const run=(x,n,w)=>Array.from({length:n},(_,k)=>[x+3*k,w]);
const profile=(windows,surveyKey)=>({windows,balconies:[],surveyKey});

// Preserve eaves, floor datums and registered edge IDs.
// The image of 2383_3 includes a narrow adjacent return on the left.
// On the actual long wall the 11 upper lights start at 4.96 m. All
// eleven recesses are distinguishable from the piers in the SRF1 data.
export function prepareFacades69(models){
  for(const b of models){
    if(b.c!=='cinziak')continue;
    const id=b.i;
    if(id!==2383&&id!==3341&&id!==2376)continue;
    const edges={...b.series?.edges};
    if(id===2383&&b.p.length===8){
      edges[1]=profile([[.65,.96],...run(2.86,5,2.40)],'2383_1');
      edges[3]=profile(run(4.96,11,2.39),'2383_3');
      edges[5]=profile(run(10.50,2,2.40),'2383_5');
      serviceEnd4620(b,edges);
    }else if(id===3341&&b.p.length===4){
      // The photograph shows four basement lights and no door on 0.
      // Keep one inferred entrance between the two pairs on 2. Do not
      // promote this estimate to a confirmed door. Its core is measured.
      edges[0]={...profile([2.17,6.11,10.15,14.12].map(x=>[x,1.98]),'3341_0'),noDoor:true};
      edges[1]={windows:[],balconies:[]};
      edges[2]={windows:[1.71,5.08,11.67,14.96].map(x=>[x,1.43]),balconies:[]};
    }else if(id===2376&&b.p.length===5){
      edges[1]=profile([[8.06,1.34]],'2376_1');
      edges[3]=profile([[5.32,1.34]],'2376_3');
    }else continue;
    b.series={...b.series,edges};
  }
}

function service(i,source,L,stripe,f){
  const high=i===1||i===2;
  const bays=source.map(c=>{
    const panes=c.r-c.l<1.10?1:2;
    if(c.row===1)return {...c,b:5.39,t:7.48,skol60:true,panes,transom:true,transomHeight:1.43};
    if(high)return {...c,b:2.66,t:3.72,skol60:true,panes};
    // The full-height lights at the left of the public elevation
    // have a lower crossbar. The remaining windows stand on a wall.
    const tall=i===3&&c.axis<6;
    return {...c,b:tall?.52:1.54,t:3.72,skol60:true,panes,transom:true,transomHeight:tall?2.14:1.28};
  });
  const base=[.547,.398,.329],lip=[.625,.627,.618];
  stripe(0,L,0,3.83,[.781,.756,.696]);
  stripe(0,L,0,i===3?.49:.70,base);
  if(i===3)stripe(21.46,L,.49,.82,base);
  // A shallow horizontal drip runs below the projecting upper storey.
  f.box(.018,L-.018,3.807,3.885,-.007,.205,lip);
  return {paint:[.845,.828,.790],bays};
}

function druzstevna(i,source,L,H,stripe,f){
  const paint=[.866,.733,.483],brown=[.407,.227,.162];
  const bays=source.map(c=>({...c,skol60:true,panes:i===0?3:2}));
  stripe(0,L,0,.45,brown);
  if(i===0){
    for(const c of source){
      if(c.row!==0)continue;
      const x=(c.l+c.r)/2;
      bays.push({axis:-c.axis-1,row:-1,cellar:true,kind:'window',source:'survey',
        l:x-.55,r:x+.55,b:.53,t:.99,skol60:true,panes:1,balcony:false,deck:0});
    }
  }else if(i===2){
    // SRF1: U=6.7…9.9 m, medians 0.13…0.18 m vs -0.07 m
    // at the wings. Leave the existing ground-level door unobstructed.
    // 1778481982.863755, 1778481988.160460, 1778481993.657031
    // and 1778481996.655161 show the upper 2+1+2 above the fence.
    // The shorter centre light is ~0.6 m higher at the head. Cut
    // through both the projection and the backing render. The lower
    // entrance itself is still hidden, so it remains an estimate.
    for(const c of bays)if(c.row===1){
      const x=(c.l+c.r)/2;
      Object.assign(c,{l:x-.65,r:x+.65,b:5.22,t:6.52});
    }
    const l=7.68,r=8.97,t=Math.min(7.12,H-.23),s=t-.94;
    bays.push({axis:4,row:1,kind:'window',source:'survey',l,r,b:s,t,
      skol60:true,panes:2,balcony:false,deck:0});
    f.box(6.72,9.91,2.74,s,-.004,.21,paint);
    f.box(6.72,l,s,t,-.004,.21,paint);
    f.box(r,9.91,s,t,-.004,.21,paint);
    f.box(6.72,9.91,t,H-.09,-.004,.21,paint);
    f.box(6.72,7.39,.38,2.74,-.004,.21,paint);
    f.box(9.27,9.91,.38,2.74,-.004,.21,paint);
  }
  return {paint,bays};
}

export function paintFacades69(b,i,source,L,H,stripe,builder,base){
  if(b.c!=='cinziak')return;
  if(b.i===2383&&b.p.length===8&&(b.source4620?[1,2,3,4,5]:[1,2,3,5]).includes(i)&&H>7.72){
    return service(i,source,L,stripe,localFacade47(b,i,builder,base));
  }
  if(b.i===3341&&b.p.length===4&&H>7.12){
    return druzstevna(i,source,L,H,stripe,localFacade47(b,i,builder,base));
  }
  if(b.i===2376&&b.p.length===5&&(i===1||i===3)){
    const x=i===1?8.06:5.32;
    stripe(0,L,8.48,18.19,[.887,.437,.149]);
    stripe(x-1.42,x+1.42,2.78,H,[.734,.158,.216]);
    stripe(0,L,0,2.78,[.33,.36,.403]);
    const bays=source.map(c=>({...c,skol60:true,panes:2,
      ...(c.cellar?{b:1.06,t:2.38,l:x-.66,r:x+.66}:{})}));
    return {paint:[.838,.611,.394],bays};
  }
}

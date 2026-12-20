// Registered SRF1 sections in metres above the LoD3 street datum. The
// coloured images in rs-scan-facades are often cropped at the top. Count
// rows on the entire scan, then transfer the clearer photographic axes.
const chalk=[.81,.775,.697], wine=[.43,.101,.079], stone=[.226,.19,.171];
const grid=(xs,w=1.38,balconies=[])=>({windows:xs.map((x,j)=>[x,Array.isArray(w)?w[j]:w]),balconies});
const length=(b,i)=>Math.hypot(...b.p[i].map((x,k)=>x-b.p[(i+1)%b.p.length][k]));
const door=(edge,x,span)=>({edge,x,confirmed:true,...(span?{span}:{})});
function pitch(b,h,top,material='roofTerra'){
  b.h=b.blockHeight=h;
  b.calibrated=false;
  b.estimate={source:'scan',h};
  b.rf={m:'hip',e:b.p};
  b.surveyRidge=top;
  b.rise=top-h;
  b.r=material;
  delete b.ringHeights;
}
// eave, crest, first sill, body, contrast, loggia walls, stair axes.
// 2598 and 2629 have a narrower, split elevation on the opposite side.
const school={
  2597:[11.72,15.71,3.01,[.535,.66,.367],[.465,.458,.516],7,[[5,9.43],[5,26.67]]],
  2598:[11.22,15.83,2.68,[.785,.657,.544],[.73,.19,.078],null,[[13,9.53],[14,17.55]]],
  2603:[11.46,16.56,2.96,[.797,.46,.356],[.664,.143,.102],0,[[2,9.59],[3,15.24]]],
  2613:[11.81,15.77,3.07,[.818,.64,.376],[.726,.223,.201],11,[[5,.82],[7,.82]]],
  2616:[11.58,15.62,3.02,[.806,.508,.352],[.708,.231,.111],8,[[6,4.19],[6,21.21]]],
  2629:[11.69,16.61,2.93,[.757,.644,.484],[.732,.16,.109],null,[[15,2.07],[15,21.34]]]
};
function skolska(b,s){
  const [h,top,sill,,,,doors]=s,edges={...b.series?.edges};
  pitch(b,h,top);
  if(b.i===2597)edges[5]=grid([6.07,9.43,12.95,16.38,19.74,23.20,26.67,30.15],
    [1.32,1.94,1.31,1.31,1.31,1.31,1.94,1.32]);
  if(b.i===2598||b.i===2629){
    // Reverse the last loggia stack. It adjoins the outer corner on
    // both ends of this elevation (2598_9 and 2629_10).
    const i=b.i===2598?9:10;
    edges[i]=grid([1.98,length(b,i)-2.51],[1.35,2.1],[1]);
  }
  if(b.i===2598)edges[13]=grid([2.6,6.12,9.53],[1.35,1.35,1.83]);
  if(b.i===2603)edges[3]=grid([1.37,4.83,8.29,11.73,15.24,18.64,22.17],
    [1.36,1.36,1.36,1.36,1.51,1.36,1.36],[4]);
  if(b.i===2613){
    edges[1]=grid([5.9]);
    edges[5]=grid([2.79,6.17,9.57,12.93]);
    edges[9]=grid([2.79]);
  }
  if(b.i===2616)edges[6]=grid([1.23,4.19,7.63,11.08,14.48,17.86,21.21,24.76],
    [1.33,1.53,1.33,1.33,1.33,1.33,1.53,1.33],[1,6]);
  // The door replaces the lowest loggia on this side of the block.
  if(b.i===2603){
    edges[2]={...edges[2],entryAxes:[1]};
    edges[3].entryAxes=[4];
  }
  if(b.i===2616)edges[6].entryAxes=[1,6];
  // Retain links to the registered atlas after replacing an earlier grid.
  for(const i of ({2597:[5],2598:[9,13],2603:[3],2616:[6]})[b.i]??[]){
    edges[i].surveyKey=b.i+'_'+i;
  }
  b.series={...b.series,edges,floors:3,pitch:2.99,sill,entrances:doors.map(d=>door(...d))};
}

// Družstevná. Higher corner wing (4 levels) and lower slab (3). Each
// tuple traces the low part clockwise from the first to the second index.
// Two measured runs share each return. Keep both cadastral split vertices.
const corners={
  2483:[8,20,12.47,15.43,13.71,16.66,3.63,2.37,[[12,2],[17,1]],2],
  2484:[3,15,11.68,14.92,13.05,17.92,3.16,1.77,[[7,2],[12,1]],17],
  2486:[0,12,12.43,14.88,13.83,17.73,3.77,2.42,[[2,2],[7,1]],17],
  2487:[17,8,11.89,14.64,13.40,17.49,3.11,4.38,[[2,2],[19,2]],13]
};
const colours={
  2481:[[.82,.555,.516],[.716,.278,.303]],
  2488:[[.78,.759,.47],[.677,.118,.15]],
  2483:[[.755,.762,.74],[.219,.505,.172]],
  2484:[[.842,.574,.426],[.719,.28,.132]],
  2486:[[.86,.735,.631],[.619,.245,.178]],
  2487:[[.78,.624,.437],[.476,.352,.187]]
};
function entr(b,i,count=1){
  const span=length(b,i)+(count===2?length(b,i+1):0);
  return door(i,span/2,count===2?span:0);
}
function druzstevna(b){
  const spec=corners[b.i];
  if(!spec){
    const first=b.i===2481;
    pitch(b,first?11.55:12.09,first?13.87:14.86,first?'roofSlate':'roofTerra');
    const edges={...b.series.edges};
    if(!first)edges[15]=grid([1.08,4.03,7.04,10.15,13.26],[1.4,1.4,2.1,1.4,1.92],[4]);
    b.series={...b.series,edges,floors:3,sill:first?3.01:3.58,pitch:2.95,
      entrances:first?[entr(b,2,2),entr(b,7,2)]:[entr(b,3),entr(b,7)]};
    return;
  }
  const [start,stop,h,roof,high,crest,sill,highSill,stairs,entry]=spec;
  const tile=b.i===2486?'roofSlate':'roofTerra';
  // Retain the two survey rings for the editor and building picker.
  if(!b.ringHeights)pitch(b,high,crest,tile);
  function wing(from,to,lo,top,n,s,doors){
    const ids=[from];
    while(ids.at(-1)!==to)ids.push((ids.at(-1)+1)%b.p.length);
    const p=ids.map(i=>b.p[i]),f=ids.map(i=>b.f[i]);
    f[f.length-1]=1;
    const {i,c,w,x,y0,yg}=b;
    const wing={i,c,w,x,y0,yg,p,f,originalEdges:ids,sectionDatum:b.h};
    if(n===4&&b.fittingDatum!=null){
      wing.fittingPlan=b.p;
      wing.fittingDatum=lo;
    }
    pitch(wing,lo,top,tile);
    const edges={};
    for(const [j,key]of ids.slice(0,-1).entries()){
      const L=length(b,key);
      const measured=b.series.edges[key];
      if(measured)edges[j]=measured;
      else edges[j]=grid([]);
      // 2483_8 and _6 have 8 and 4 columns. Both outer pairs on
      // the long side are mirrored across the gap between the loggias.
      if(L>31)edges[j]=grid([1.54,4.84,8.91,12.72,16.62,20.56,24.72,28.64],
        [2.05,1.39,1.39,2.07,2.07,1.39,1.39,2.05],[0,3,4,7]);
      if(L>17&&L<18)edges[j]=grid([2.18,6.49,10.14,13.93],[2.25,1.46,1.46,2.25],[0,3]);
      if(n===4&&L>18&&!measured)edges[j]=grid([L-10.65,L-6.64,L-2.37],[2.22,1.28,2.22]);
    }
    const entrances=doors.map(([edge,k])=>entr(wing,ids.indexOf(edge),k));
    if(n===4&&b.i===2484)entrances[0]=door(ids.indexOf(16),3.64);
    wing.series={floors:n,sill:s,pitch:2.94,edges,entrances};
    // On 840 the bottom row is separated by the dark plinth at
    // 3.65 m. It has service lights, no fourth stack of loggias.
    if(n===4&&b.i===2487)Object.assign(wing.series,{floors:3,basement:stone});
    return wing;
  }
  b.surveyWings=[wing(start,stop,h,roof,3,sill,stairs),wing(stop,start,high,crest,4,highSill,[[entry,1]])];
}

export function prepareEstateFacades53(models){
  for(const b of models){
    if(b.c!=='cinziak')continue;
    if(school[b.i])skolska(b,school[b.i]);
    else if(colours[b.i])druzstevna(b);
    else if([2602,2605,2607].includes(b.i)){
      const edges={...b.series?.edges};
      // Mládeže 1 and 3. The second facade was mistakenly divided
      // into five equal bays. The two centre windows are wider.
      const [edge,h,top,sill]=b.i===2602?[11,6.76,10.27,1.84]:
        b.i===2605?[10,6.96,10.05,1.79]:[3,7.73,11.46,2.31];
      // A manually traced ridge in reviewedRoofs takes precedence over
      // the generic pitch. Keep its original calibrated material as well.
      if(b.reviewedEave==null)pitch(b,h,top,b.i===2607?'roofTerra':'roofSlate');
      if(b.i===2605)edges[edge]=grid([1.86,5.63,9.58,13.76],[1.34,2.17,2.15,1.32]);
      if(b.i===2605)edges[edge].surveyKey='2605_10';
      // Nová 1, frame 1776946172.477950. The end behind the gate
      // has a single vertical pair. Use the registered SRF1 axis and
      // the same storey pitch as the measured long elevation.
      if(b.i===2607&&b.p.length===4&&
        [...b.p[2],...b.p[3]].every((v,k)=>Math.abs(v-[463.7,575.7,455.3,570.7][k])<.002)){
        edges[2]=grid([3.85],1.36);
        edges[2].surveyKey='2607_2';
      }
      // The centre of the frontal photograph is uninterrupted render.
      // Keep the address marker out of this elevation.
      if(b.i!==2607)for(const e of b.i===2602?[0,2,8,10]:[1,7,9,11])edges[e]=grid([]);
      const rear=b.i===2602?5:b.i===2605?4:1;
      const L=length(b,rear);
      // The address is on the solid street elevation. Leave the doorway
      // on the unphotographed rear as an estimate rather than confirming it.
      edges[rear]=grid([.126,.354,.646,.874].map(t=>t*L),1.42);
      b.series={...b.series,floors:2,pitch:2.99,sill,edges,entrances:[{edge:rear,x:L/2}]};
    }else if(b.i===4934){
      // Železničná 35. Four residential rows over street glazing,
      // with the smaller paired stair lights on the courtyard side.
      b.series={...b.series,floors:4,pitch:3.01,sill:4.99,entrances:[door(3,19.04)]};
    }else if(b.i===3050){
      const [x,z]=b.p[0],dx=.43256,dz=-.90160;
      b.h=b.blockHeight=18.41;
      b.calibrated=false;
      b.estimate={source:'scan',h:b.h};
      const rear=grid([2.61,6.23,9.92,13.48,17.13,20.75,24.33,27.89,31.54,35.18],2.14);
      const front=grid([3.06,6.5,10,13.59,17.08,20.53,24.07,27.62,31.16,34.77],2.28,[0,4,5,9]);
      rear.surveyKey='3050_3';
      b.series={floors:5,pitch:2.83,sill:4.38,basement:stone,edges:{1:front,3:rear,0:grid([]),2:grid([])},
        entrances:[door(3,9.92),door(3,27.89)],
        rooms:[10.64,28.7].map(u=>({x:x+u*dx-4.68*dz,z:z+u*dz+4.68*dx,dx,dz,w:4.13,d:4.10,rise:1.83}))};
    }
  }
}

// Shallow basement lights are lower and much shorter than the west
// estate's service floor. Avoid adding any where a door or deck starts.
function light(bays,x,w,lo,hi){
  bays.push({axis:-bays.length-1,l:x-w/2,r:x+w/2,b:lo,t:hi,
    source:'survey',kind:'window',cellar:true,row:-1,balcony:false,deck:0});
}
function cellar(bays,doors,y){
  for(const q of bays.filter(q=>q.row===0)){
    const x=(q.l+q.r)/2;
    if(doors.some(d=>Math.abs(d.x-x)<1.53))continue;
    light(bays,x,Math.min(1.13,q.r-q.l-.10),y-.24,y+.24);
  }
}
export function paintEstateFacades53(b,i,source,L,H,stripe,end){
  if(b.c!=='cinziak'||!b.series)return;
  let paint=chalk,bays;
  if(!school[b.i]&&!colours[b.i]&&![2602,2605,2607,4934,3050].includes(b.i))return;
  const s=school[b.i],doors=b.series?.entrances?.filter(d=>d.edge===i)??[];
  if(s){
    const [, ,sill,body,contrast,front]=s;
    paint=body;
    bays=source.filter(q=>q.kind!=='entrance');
    const y=sill-1.08;
    stripe(0,L,0,y,stone);
    stripe(0,L,y,y+.36,contrast);
    if(i===front){
      for(const x of [L*.25,L*.75])stripe(x-1.58,x+1.58,y,H,contrast);
    }else if(i==={2597:6,2603:1,2613:0,2616:7}[b.i]){
      if(b.i===2597)end(.28,.6,.34,.82,contrast);
      else {
        const left=b.i===2616;
        end(left?.55:.20,left?.74:.39,.21,.97,contrast);
        end(left?0:.53,left?.42:1,.71,.97,contrast);
      }
    }else for(const d of doors)stripe(d.x-1.67,d.x+1.67,y,H,contrast);
    if(L>5&&!([6,1,0,7].includes(i)&&L<13))cellar(bays,doors,y-.59);
  }else if(colours[b.i]){
    const [body,contrast]=colours[b.i],edge=b.originalEdges?.[i]??i;
    paint=body;
    bays=[...source];
    const tall=!!b.originalEdges&&(b.series.floors===4||b.series.basement);
    const y=tall?(b.i===2487?3.47:.91):b.series.sill-1.06;
    stripe(0,L,0,y,stone);
    stripe(0,L,y,y+.44,contrast);
    if(({2481:[11,17],2488:[0,10],2483:[4,9],2484:[4,20],2486:[10,15],2487:[6,11]})[b.i].includes(edge)){
      // Painted concentric squares on solid end walls. The two
      // outlines are offset in the photos, with a body-coloured centre.
      if(b.i!==2483){
        end(.21,.76,.275,.816,contrast);
        end(.29,.83,.337,.88,[.665,.374,.314]);
        end(.35,.68,.412,.746,body);
      }
    }else{
      for(const q of source.filter(q=>q.row===2&&q.balcony)){
        const x=(q.l+q.r)/2;
        stripe(x-1.99,x+1.99,y,H,contrast);
      }
      if(tall&&L>18&&b.i!==2487){
        for(const q of source.filter(q=>q.row===2&&q.r-q.l>1.92)){
          const x=(q.l+q.r)*.5;
          stripe(x-1.88,x+1.88,y,H,contrast);
        }
      }
      if(doors.length)stripe(0,L,y,H,contrast);
      if(!tall&&L>5)cellar(bays,doors,y-.61);
    }
  }else if(b.i===2602&&i===11){
    paint=[.578,.705,.589];
    stripe(0,8.21,0,H,[.497,.606,.296]);
    stripe(0,8.21,0,3.54,[.53,.403,.256]);
    bays=source;
  }else if(b.i===2605&&i===10){
    paint=[.652,.588,.411];
    stripe(7.98,L,0,H,[.711,.447,.372]);
    stripe(0,7.98,0,3.66,[.385,.37,.352]);
    bays=source;
  }else if(b.i===2607&&(i===3||(i===2&&b.series.edges?.[2]?.surveyKey==='2607_2'))){
    paint=[.533,.412,.311];
    stripe(0,L,0,1.31,wine);
    bays=source;
  }else if(b.i===4934&&(i===1||i===3)){
    bays=[...source];
    const rose=[.439,.222,.193];
    if(i===3){
      stripe(0,L,0,3.67,stone);
      stripe(6.76,10.06,3.67,H,rose);
      for(const x of [1.32,16.06])stripe(x-1.7,x+1.72,3.67,H,wine);
      // Flush glazing, no fictitious merchandise or generic shop decal.
      for(const x of [1.48,4.87,8.46,12.24,16.12])light(bays,x,2.77,.68,2.98);
    }else{
      stripe(0,L,8.12,H,rose);
      stripe(8.35,12.16,0,8.12,rose);
      stripe(8.35,12.16,8.12,H,chalk);
      bays=source.map(q=>q.axis===4||q.axis===5?
        {...q,b:q.b-1.62,t:q.b-.92}:{...q,b:q.b-1.92,t:q.t-1.92});
    }
  }else if(b.i===3050){
    const ochre=[.732,.381,.102];
    stripe(0,L,0,3.08,ochre);
    if(i===2){
      stripe(0,L,3.08,H,[.748,.519,.218]);
      stripe(0,L,3.08,5.51,wine);
    }
    bays=source;
    if(i===3){
      for(const x of [9.92,27.89])stripe(x-1.81,x+1.81,3.08,H,ochre);
      // Stair lights appear at half levels above the canopies.
      bays=source.map(q=>!q.cellar&&(q.axis===2||q.axis===7)?
        {...q,b:q.b+1.54,t:q.b+2.35}:q);
    }
  }else return;
  return {paint,bays};
}

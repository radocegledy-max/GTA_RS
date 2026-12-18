import {localFacade47} from './retail47.js';

const cream=[.872,.747,.552],salmon=[.723,.341,.202],peach=[.848,.656,.54];
const rose=[.72,.408,.4],slate=[.243,.199,.175],garnet=[.255,.047,.044];
const grey=[.56,.542,.503],white=[.873,.844,.808],ochre=[.61,.39,.115];
const doors=(...v)=>v.map(([edge,x])=>({edge,x,confirmed:true}));
const wall=(xs,w=1.5,other={})=>({windows:xs.map(x=>[x,w]),balconies:[],...other});

// Tržná 978/1. Front 1776946605.108681, 1776946605.808245.
// Side and rear colours are approximations, dimensions are SRF1 metres.
export function renderTrzna58(b,i,builder,base,bays,ground){
  const f=localFacade47(b,i,builder,base);
  const x=9.2;
  for(const q of bays){
    if(q.kind!=='window'||q.t<1.5||q.r-q.l>2)continue;
    const {l,r,b:y,t}=q;
    if(i===4&&Math.abs((l+r)*.5-x)<.05)continue;
    f.box(l-.22,r+.22,t,t+.22,0,.063,salmon);
    f.box(l-.22,r+.22,y-.15,y,0,.063,salmon);
    for(const a of [l-.11,r+.11])f.box(a-.11,a+.11,y,t,0,.063,salmon);
  }
  // Divide accent colours around the actual holes, including the small
  // cellar vents. Avoid laying flat paint over any opening.
  function band(l,r,s,t,col){
    const cuts=[s,t,...bays.flatMap(q=>[q.b,q.t]).filter(y=>y>s&&y<t)].sort((a,b)=>a-b);
    for(let j=1;j<cuts.length;j++){
      const lo=cuts[j-1],hi=cuts[j];
      if(hi-lo<.001)continue;
      let u=l;
      const holes=bays.filter(q=>q.b<hi&&q.t>lo&&q.l<r&&q.r>l).sort((a,b)=>a.l-b.l);
      for(const q of holes){
        if(q.l>u)f.face(u,q.l,lo,hi,.014,col);
        u=Math.max(u,q.r);
      }
      if(u<r)f.face(u,r,lo,hi,.014,col);
    }
  }
  band(0,f.L,-2,1.55,slate);
  if(i===4&&b.h>9.2){
    band(x-1.23,x+1.23,3.04,b.h-.10,salmon);
    const y=ground(x);
    for(const a of [x-1.12,x+1.12])f.box(a-.095,a+.095,y-.25,2.96,0,.50,slate);
    f.box(x-1.19,x+1.19,y-.15,y+.155,.02,.96,grey);
    f.box(x-1.13,x+1.13,y+.155,y+.31,.02,.63,grey);
  }
}

export function prepareEstateFacades58(models){
  for(const b of models){
    if(b.c!=='cinziak')continue;
    const n=b.p?.length,series=b.series??{},edges={...series.edges};
    if(b.i===2985&&n===5&&edges[4]){
      // Školská 865/3. Two stair lights sit half a storey below
      // the windows of the dwellings. The painted squares have no glass.
      edges[0]=wall([]);edges[3]=wall([]);
      edges[4]={...edges[4],entryAxes:[2]};
      b.series={...series,edges,sill:2.73,pitch:2.93,floors:3,entrances:doors([4,8.63])};
    }else if(b.i===2522&&n===8){
      // Hurbanova 772/12. Both 2522_2 and _6 have two triple sashes
      // per storey. The five axes across the back are distinct in SRF1.
      edges[0]=wall([1.98,5.55,9.23,12.77,16.32],2.08);
      edges[1]=wall([]);edges[7]=wall([]);
      edges[2]=wall([3.81,7.53],2.09,{surveyKey:'2522_2'});
      edges[6]=wall([3.86,7.51],2.09,{surveyKey:'2522_6'});
      b.series={...series,edges,sill:3.26,pitch:3.03,floors:2,raisedPlinth:1.82,
        entrances:doors([4,.87])};
    }else if(b.i===3019&&n===9){
      // Bakulínyho 779/2. Keep the unobserved entrance an estimate.
      // The visible street wall is continuous below the three vents.
      edges[5]=wall([6.02],2.14,{noDoor:true});
      edges[6]=wall([.91],.94,{noDoor:true,surveyKey:'3019_6'});
      edges[7]=wall([1.91,6.10,9.38,12.79],1.90,{noDoor:true,surveyKey:'3019_7'});
      b.series={...series,edges,sill:2.6,pitch:3.53,floors:2,raisedPlinth:1.83};
    }else if(b.i===944&&n===12&&edges[11]){
      // Česká 3457. Three ground recesses centred on stacks 1,4,10.
      edges[11]={...edges[11],entryAxes:[1,4,10]};
      b.series={...series,edges,entrances:doors([11,5.68],[11,16.04],[11,35.63])};
    }else if(b.i===931&&n===26){
      // L. Novomeského 1735. Only these two doors are legible.
      b.series={...series,entrances:doors([5,5.52],[15,1.78])};
    }else if(b.i===936&&n===85){
      // Česká 375. Four red entry recesses along the stepped elevation
      // (936_32 is photographed, _8, _20, _44 resolved in SRF1).
      // Do not put windows in the neighbouring solid lift strips.
      b.series={...series,entrances:doors([8,1.94],[20,1.86],[32,1.98],[44,1.87],
        [54,1.5],[63,1.77],[67,1.62],[71,1.64],[75,1.52],[79,1.83],[83,1.71])};
    }else if(b.i===855&&n===75){
      // Česká 407. Photo 855_2 and _48. SRF1 also shows the repeated
      // light double door under the overhang. Omit the obscured _26/_38.
      b.series={...series,entrances:doors([2,2.1],[14,2.05],[48,5.49],[52,5.27],[56,5.42],
        [60,5.23],[64,5.38],[68,5.34],[72,1.61])};
    }else if(b.i===3330&&n===16){
      // Rožňavská 863/36. Ten rows (the first guard is at ~3.1 m)
      // plus the lower service level. Preserve the existing roof box.
      b.series={...series,floors:10,pitch:2.799,sill:4.05,basement:slate,
        entrances:doors([5,1.55])};
    }else if(b.i===2800&&n===8&&b.use==='industrial'){
      // 2043. A red shopfront occupies the lower gable, not three
      // residential floors. The industrial roof remains the reviewed fit.
      for(const j of [0,1,3,4,5,7])edges[j]=wall([]);
      edges[6]=wall([4.75,8.96,11.31],.83);
      edges[2]=wall([6.12],1.86);
      b.series={...series,edges,entrances:doors([6,7.14]),floors:1,sill:2.36,raisedPlinth:4.4};
    }
  }
}

function light(x,w,b,t,axis,row=-1){
  return {l:x-w/2,r:x+w/2,b,t,axis,row,kind:'window',source:'survey',deck:0,balcony:false};
}

function ceska(i,bays,L,H,stripe){
  stripe(0,L,0,.74,garnet);
  const end=i===0||i===10;
  if(end){
    const c=i===0?7.04:5.63;
    stripe(c-1.23,c+1.23,3.04,H,peach);
  }
  const result=[];
  for(const q of bays){
    const x=(q.l+q.r)/2;
    if(q.row===0){
      if(end){
        if(i===0&&q.axis===0||i===10&&q.axis===2)continue;
        result.push(light(x,1.26,1.01,2.4,q.axis,0));
      }else{
        if([1,4,10].includes(q.axis))continue;
        result.push(light(x,1.54,q.axis===8 ? .84 : 1.88,2.56,q.axis,0));
      }
    }else if(q.balcony){
      const y=3.10+2.807*(q.row-1);
      const bay=end&&q.axis===1;
      const half=bay?1.18:Math.min(1.47,x-.12,L-x-.12);
      result.push({...q,l:x-half,r:x+half,b:y,t:y+2.57,ceska58:bay?'oriel':'inset',deck:0,balcony:false});
    }else result.push(q);
  }
  return {paint:cream,bays:result};
}

export function paintEstateFacades58(b,i,bays,L,H,stripe,quad,triangle){
  if(!b.series)return;
  if(b.i===944&&[0,10,11].includes(i)&&H>=17)return ceska(i,bays,L,H,stripe);
  if(b.i===2985&&H>=10.3){
    stripe(0,L,0,1.53,rose);
    if(i===0||i===3){
      const x=L/2;
      stripe(x-3.05,x+3.05,2.65,8.75,rose);
      stripe(x-1.74,x+1.74,3.96,7.44,[.903,.731,.719]);
    }
    if(i===4){
      stripe(6.99,10.05,0,H,rose);
      bays=bays.filter(q=>q.axis!==2);
      bays.push(light(8.63,1.54,4.35,5.63,2,1),light(8.63,1.54,7.26,8.54,2,2));
    }
    if(i===2)stripe(6.72,9.78,1.53,H,rose);
    if(i===2||i===4){
      const xs=i===4?[2.48,5.66,11.76,14.83]:[1.82,5.71,9.79,13.43];
      xs.forEach((x,j)=>bays.push(light(x,.84,.86,1.29,-1-j)));
      for(const q of bays.filter(q=>q.r-q.l>1.74))
        for(const x of [q.l+.61,q.r-.61])quad(x-.025,x+.025,q.b,q.t,-.043,white);
    }
    return {paint:[.9,.762,.76],bays};
  }
  if(b.i===2522&&[0,1,2,4,6,7].includes(i)&&H>8){
    stripe(0,L,0,2.14,grey);
    if(i===4)bays=[light(.85,1.03,4.54,6.18,0,0)];
    if(i===2||i===6){
      for(const [j,x] of (i===2?[3.81,7.53]:[3.86,7.51]).entries())
        for(const s of [-1,1])bays.push(light(x+s*.43,.56,1.08,1.58,-1-2*j-(s>0?1:0)));
    }
    for(const q of bays.filter(q=>q.row>=0&&q.r-q.l>1.9))
      for(const x of [q.l+.69,q.r-.69])quad(x-.03,x+.03,q.b,q.t,-.04,white);
    return {paint:[.65,.53,.417],bays};
  }
  if(b.i===3019&&[5,6,7].includes(i)&&H>8){
    stripe(0,L,0,1.46,slate);
    stripe(0,L,1.46,4.92,grey);
    if(i===7){
      bays=bays.filter(q=>q.axis!==0||q.row===1);
      for(const [j,x] of [6.10,9.38,12.79].entries())bays.push(light(x,.95,.56,1.10,-j-1));
    }
    if(i===6){
      bays=bays.filter(q=>q.row===0);
      bays.push(light(.91,.8,.63,1.11,-1));
    }
    return {paint:[.639,.523,.365],bays};
  }
  if(b.i===3330&&b.series.floors===10){
    stripe(0,L,0,3.09,[.25,.236,.214]);
    if(i===2||i===12||i===13){
      for(let j=0;j<5;j++){
        const y=3.05+5.598*j;
        stripe(0,L,y,y+1.2,[.793,.493,.287]);
      }
    }
    if(i===3)stripe(4.44,8.16,3.09,H,[.256,.234,.207]);
    return {paint:[.718,.699,.701],bays};
  }
  if(b.i===2800&&b.use==='industrial'&&H>=6.5){
    if(i===6){
      // 2800_6. Gable outline measured on the lower red frontage.
      const red=[.823,.032,.035],gold=[.868,.591,.194];
      stripe(1.01,L,0,4.34,red);
      triangle(1.01,L,4.34,6.19,.02,red);
      stripe(1.01,L,0,.43,slate);
      bays=[4.75,8.96,11.31].map((x,j)=>light(x,.81,2.36,3.15,j,0));
      for(const q of bays){
        for(const x of [q.l-.057,q.r+.057])quad(x-.055,x+.055,2.24,3.26,.025,gold);
        for(const y of [2.26,3.17])quad(q.l-.11,q.r+.11,y,y+.09,.025,gold);
      }
    }else if(i===2){
      // Frame 1778490765.787268. Offset gate and a single grille.
      bays=[light(6.12,1.78,2.65,4.13,0,0)];
      quad(1.48,4.17,.03,2.44,.023,[.206,.013,.018]);
      for(const x of [1.41,4.24])quad(x-.06,x+.06,0,2.58,.034,grey);
      quad(1.35,4.3,2.44,2.58,.035,grey);
      for(let x=5.39;x<7.01;x+=.19)quad(x-.013,x+.013,2.65,4.13,.027,slate);
    }
    return {paint:i===2?peach:grey,bays};
  }
}

export function renderEstateCanopy58(b,edge,u,ground,builder){
  if(![2522,2985,931,936,855,944,2800].includes(b.i))return false;
  if(!b.series?.entrances?.some(d=>d.edge===edge&&Math.abs(d.x-u)<.02))return false;
  const f=localFacade47(b,edge,builder,ground);
  if(b.i===2800){
    for(const x of [u-.82,u+.82])f.box(x-.056,x+.056,-.12,3.54,.005,.12,cream);
    f.box(u-.89,u+.89,3.49,3.63,.002,.12,cream);
    f.face(u-.75,u+.75,2.19,3.48,.02,slate);
    return true;
  }
  const tint=b.i===931?ochre:b.i===2985?rose:b.i===2522||b.i===944?grey:garnet;
  const half=Math.min(b.i===2522 ? .82 : 1.48,u-.06,f.L-u-.06);
  const depth=b.i===944?1.24:.86;
  f.box(u-half,u+half,2.38,2.54,.01,depth,tint);
  f.box(u-half,u+half,2.54,2.59,.01,depth+.025,slate);
  for(const sign of [-1,1]){
    const x=u+sign*(half-.086);
    f.box(x-.071,x+.071,-.22,2.38,.001,.34,tint);
    if(half>.84)f.face(Math.min(x,u+sign*.55),Math.max(x,u+sign*.55),-.18,2.38,.011,tint);
  }
  return true;
}

// True angular windows alternate with open balconies on Česká 3457.
// The two sides of the oriel meet 0.72 m in front of the plaster. The
// photographed neighbouring rail sits over a 1.08 m deep recess.
export function renderCeska58(b,i,c,builder,base,box,trim,iron,glass){
  if(!c.ceska58)return false;
  const f=localFacade47(b,i,builder,base),{l,r,b:y,t}=c,x=(l+r)/2,w=r-l;
  if(c.ceska58==='oriel'){
    const d=.72;
    function pane(a,p,z,q,bottom,top,col,key='plasterClean'){
      const h=Math.hypot(z-a,q-p);
      const n=[(-f.c*(z-a)-f.a*(q-p))/h,0,(f.a*(z-a)-f.c*(q-p))/h];
      builder.addQuad(key,f.p(a,bottom,p),f.p(z,bottom,q),f.p(z,top,q),f.p(a,top,p),
        [0,0],[1,0],[1,1],[0,1],n,col);
    }
    for(const [a,p,z,q] of [[l,0,x,d],[x,d,r,0]]){
      const at=(s,h=0)=>[a+s*(z-a),p+s*(q-p)+h];
      pane(a,p,z,q,y,t,peach);
      pane(...at(.04,.023),...at(.96,.023),y+.79,t-.12,white);
      pane(...at(.09,.039),...at(.91,.039),y+.86,t-.18,[.53,.624,.671],'sashPane');
    }
    for(const [h,ny] of [[y,-1],[t,1]])builder.addTri('plasterClean',f.p(ny<0?r:l,h,0),f.p(x,h,d),f.p(ny<0?l:r,h,0),
      [0,0],[.5,1],[1,0],[0,ny,0],peach);
    return true;
  }
  const d=-1.08;
  f.face(l,r,y,t,d,cream);
  f.side(l,y,t,0,d,1,cream);f.side(r,y,t,d,0,-1,cream);
  f.slab(l,r,y,0,d,[0,1,0],grey);f.slab(l,r,t,d,0,[0,-1,0],cream);
  box(glass,x,y+1.24,d+.046,w-.48,2.23,.04);
  for(const u of [l+.24,x,r-.24])box(trim,u,y+1.24,d+.081,.055,2.24,.063);
  for(const h of [y+.12,y+2.34])box(trim,x,h,d+.081,w-.42,.055,.063);
  const n=Math.ceil(w/.145);
  for(let j=0;j<=n;j++)box(iron,l+.02+(w-.04)*j/n,y+.54,.078,.024,1.03,.024);
  for(const h of [y+.08,y+1.04])box(iron,x,h,.078,w,.045,.054);
  f.box(l,r,y-.12,y,-.04,.22,grey);
  return true;
}

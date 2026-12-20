import {localFacade47} from './retail47.js';

// Školská. The small landings over the doors and the four broad loggias
// on the far elevation are at different levels. Distances from p[edge]
// in metres, after fitting the centres of the atlas windows to SRF1.
const stone=[.226,.19,.171],dark=[.054,.06,.073],cream=[.836,.807,.711];
const wine=[.275,.036,.048],fir=[.045,.139,.118],bronze=[.355,.204,.134];
const profiles={
  2597:{wall:[.535,.66,.367],band:[.465,.458,.516],front:7,
    axes:[2.31,6.00,9.39,12.76,16.47,19.61,23.28,26.67,30.05,33.66],
    rail:[[bronze,fir,cream],[null,null,fir],[fir,fir,fir],[dark,fir,cream]]},
  2603:{wall:[.797,.46,.356],band:[.664,.143,.102],front:0,
    axes:[2.30,6.04,9.37,12.66,16.35,19.51,23.29,26.63,30.00,33.67],
    rail:[[null,null,fir],[null,null,dark],[null,null,null],[null,null,null]]},
  2616:{wall:[.806,.508,.352],band:[.708,.231,.111],front:8,
    axes:[2.53,6.19,9.51,12.86,16.60,19.78,23.45,26.82,30.24,34.05],
    rail:Array(4).fill([wine,wine,wine])},
  2598:{wall:[.785,.657,.544],band:[.73,.19,.078]},
  2629:{wall:[.757,.644,.484],band:[.732,.16,.109]}
};
function pane(x,width,b,t,axis,row,extras){
  return {l:x-width/2,r:x+width/2,b,t,axis,row,kind:'window',source:'survey',
    balcony:false,deck:0,skol60:true,panes:2,...extras};
}
function lights(bays,list,y,w=.72){
  for(const x of list)bays.push(pane(x,w,y-.18,y+.18,-bays.length,-1,{cellar:true,panes:1}));
}
function longFace(b,source,L,H,stripe,p){
  const {axes,wall,band}=p;
  const green=b.i===2597;
  const bays=[],floor=b.series.sill-.84;
  stripe(0,L,0,floor-.42,stone);
  stripe(0,L,floor-.42,floor,band);
  if(green)stripe(11.02,25.13,floor,H,[.773,.72,.418]);
  if(b.i===2603)stripe(0,L,H-.69,H,band);
  for(const j of [2,7])stripe(axes[j]-1.49,axes[j]+1.49,floor,H,band);
  for(const c of source){
    const j=c.axis,x=axes[j],y=floor+2.99*c.row;
    const k=[0,4,5,9].indexOf(j);
    if(k>=0){
      const depth=b.i===2597?.94:1.04;
      const paint=green&&j!==0&&j!==9?[.773,.72,.418]:wall;
      bays.push(pane(x,2.52,y,y+2.42,j,c.row,{balcony:true,deck:3.14,
        recess:depth,paint,panes:3,panel:p.rail[k][c.row],reach:.26}));
    }else{
      const wide=j!==2&&j!==7;
      const split=wide&&b.i===2616&&c.row<2;
      bays.push(pane(x,wide?2.12:1.39,y+.84,y+2.39,j,c.row,
        {panes:wide&&!split?3:2,asymmetric:split}));
    }
  }
  // 2597_7 has a service panel to the left of the eighth basement light.
  // Leave the parts behind trees on 2603_0 and 2616_8 unperforated.
  for(const [j,x] of axes.entries()){
    if(b.i===2603&&![0,1,2,3,7].includes(j)||b.i===2616&&[7,8].includes(j))continue;
    lights(bays,green&&j===7?[x+.56]:[x-.56,x+.56],floor-.96);
  }
  return {paint:wall,bays};
}

// 2598_5 and both ends of this split elevation have a normal first
// window underneath two projecting balconies. The projections are
// transversely offset by about half a metre from the atlas image.
const split={
  1:[[2.14,5.65],0],
  5:[[1.53,5.05,8.02,11.02,14.45],1,3],
  9:[[1.65,5.17],1]
};
function splitFace(b,i,source,L,H,stripe,p){
  const [xs,...decks]=split[i],{wall,band}=p;
  const bays=[],floor=b.series.sill-.77;
  stripe(0,L,0,floor-.5,stone);
  stripe(0,L,floor-.5,floor+.29,band);
  if(i===1||i===5)stripe(L-1.42,L,floor,H,band);
  const glazing=[.598,.535,.463];
  for(const c of source){
    const j=c.axis,x=xs[j],y=floor+2.99*c.row,wide=decks.includes(j);
    if(wide&&c.row>0)bays.push(pane(x,2.05,y,y+2.31,j,c.row,
      {balcony:true,deck:2.43,reach:.79,panel:glazing,panes:3}));
    else bays.push(pane(x,wide?2.01:1.36,y+.77,y+2.31,j,c.row,{panes:wide?3:2}));
  }
  // 1776946439.311864. On the right wing the small light under the
  // left column is aligned with it. The recesses are at 1.55–2.18
  // and 3.95–4.57 m in registered points, behind the foreground tree.
  if(i!==5)lights(bays,i===1?[2.17,4.32]:[1.82,4.22],1.22);
  return {paint:wall,bays};
}

// Školská 878. The trees obscure complementary parts of the two
// courtyard views (1776946514.365147 and 1776946523.159684).
// Resolve the axes on SRF1, where the three fitted wall planes are
// about 1.0–1.2 m behind the outline. The two projecting slab rows
// are at ~5.1 and ~8.1 m and span 2.4–2.6 m. Do not copy one to
// the ground floor. 1776946612.104329 also shows the left return.
const rear878={
  2:[[2.64,5.98],0],
  6:[[1.79,5.32,8.29,11.38,14.86],1,3],
  10:[[1.88,5.29],1]
};
function school878(b,i,source,L,H,stripe,p){
  const [xs,...decks]=rear878[i],{wall,band}=p;
  if(source.length!==3*xs.length||source.some(c=>xs[c.axis]==null)||xs.at(-1)+1.4>L)return;
  stripe(0,L,0,1.71,stone);
  stripe(0,L,1.71,2.34,band);
  if(i!==10)stripe(L-.89,L,2.34,H,band);
  const bays=[];
  for(const c of source){
    const j=c.axis,x=xs[j],wide=decks.includes(j);
    const y=b.series.sill+c.row*2.99;
    if(wide&&c.row>0){
      const inner=i===6&&j===1;
      const panel=i===10?[.726,.68,.651]:i===2?bronze:[.475,.402,.352];
      bays.push(pane(x,2.08,y-.71,y+1.55,j,c.row,{balcony:true,deck:2.52,reach:.77,
        panel,panes:3,ac878:inner&&c.row===1,shade878:inner&&c.row===2}));
    }else{
      bays.push(pane(x,wide?2.08:1.36,y,y+1.55,j,c.row,
        {panes:wide?3:2,rack878:i===6&&j===4&&c.row===1}));
    }
  }
  // Ground level of 2 and 6 is screened by the garage roofs.
  if(i===10)lights(bays,[1.98,4.51],1.27,.71);
  return {paint:wall,bays};
}

function sideFace(b,L,H,stripe,p){
  const {wall,band}=p;
  const sill=b.series.sill;
  stripe(0,L,0,sill-1.08,stone);
  stripe(0,L,sill-1.08,sill-.72,band);
  if(b.i===2597){
    stripe(0,7.17,sill-.72,H,[.773,.72,.418]);
    stripe(3.43,6.99,3.08,H-1.15,band);
  }else if(b.i===2603){
    // 2603_1 has an offset outline, not the two stripes on 2616_7.
    stripe(4.12,6.94,3.13,H-1.59,band);
    stripe(3.54,6.35,3.54,H-1.59,[.733,.22,.123]);
  }else{
    stripe(6.7,9.25,2.77,H-.68,band);
    stripe(0,4.96,8.35,H-.68,band);
  }
  const x=b.i===2603?9.92:b.i===2597?1.86:2.08;
  return {paint:wall,bays:[0,1,2].map(j=>pane(x,1.58,sill+2.99*j,sill+2.99*j+1.55,0,j))};
}

function entryFace(b,i,source,L,H,stripe,p,doors){
  const {wall,band}=p,sill=b.series.sill;
  const yard=b.i===2603&&i===3&&Math.abs(L-24.16)<.1;
  const y=yard?1.49:sill-1.08,bays=[];
  stripe(0,L,0,y,stone);
  stripe(0,L,y,y+(yard?.57:.36),band);
  if(yard){
    // Frame 1776946476.688596, facing 880/18–20. Four pairs before
    // the entrance. The connector covers the right end at ground level.
    stripe(0,L,H-.87,H,band);
    lights(bays,[.93,2.06,4.38,5.51,7.86,8.98,11.31,12.42],1.22,.69);
  }
  for(const d of doors){
    const x=d.x;
    if(b.i!==2616)stripe(x-1.65,x+1.65,y,H,band);
    const j=source.find(c=>Math.abs((c.l+c.r)/2-x)<.4)?.axis??-1;
    if(b.i===2598){
      const heights=[[4.43,5.96],[6.56,8.06],[8.59,10.05]];
      heights.forEach(([low,top],row)=>bays.push(pane(x,1.77,low,top,j,row,
        {landing:true,transom:true})));
    }else{
      // The SRF1 returns of the outside rails occur at +0.65 m,
      // around 3.5–4.5 m and 6.5–7.5 m above grade.
      const level=b.i===2597?3.36:3.41;
      for(const row of [1,2]){
        const low=level+2.99*(row-1);
        bays.push(pane(x,1.35,low,low+2.21,j,row,{landing:true,balcony:true,openSides131:yard,
          deck:b.i===2597?2.45:2.17,reach:.78,panel:b.i===2603?cream:b.i===2616?wine:null}));
      }
      bays.push(pane(x,1.35,9.88,10.63,j,3,{landing:true,panes:1}));
    }
  }
  if(b.i===2616){
    stripe(16.48,19.73,y,H,band);
    stripe(26.6,L,8.13,H-.71,band);
  }
  for(const c of source){
    const x=(c.l+c.r)/2;
    if(doors.some(d=>Math.abs(d.x-x)<.4))continue;
    // Above the low roof the far-right return is uninterrupted pink.
    // The jamb of the low opening is still visible by the connector.
    if(yard&&c.axis===6&&c.row>0)continue;
    const wide=b.i===2616&&c.axis===4;
    const low=sill+2.99*c.row;
    bays.push(pane(x,wide?2.11:c.r-c.l,low,low+1.55,c.axis,c.row,{panes:wide?3:2}));
    if(b.i===2597&&c.row===0&&[2,3,4,5,7].includes(c.axis))
      lights(bays,[x-.56,x+.56],1.28);
  }
  if(b.i===2597){
    // Lowest pane at the left of the tree on 2597_5. The two
    // obscured panes are inferred from the same three-storey grid.
    stripe(0,8.02,y+.36,H,[.773,.72,.418]);
    stripe(28.32,L,y+.36,H,[.773,.72,.418]);
    for(let j=0;j<3;j++)bays.push(pane(2.94,1.32,sill+2.99*j,sill+2.99*j+1.55,8,j,{inferred:j>0}));
  }
  if(b.i===2598&&i===14)lights(bays,[16.32,20.44,23.68],.96,.6);
  return {paint:wall,bays};
}

export function skolska60(b,i,source,L,H,stripe){
  const p=profiles[b.i];
  if(has878(b)&&(i===14||i===15))return front878(b,i,L,H,stripe,p);
  if(!p||b.c!=='cinziak'||b.series?.floors!==3||H<11||!source.length)return;
  if(i===p.front&&L>35.55&&source.length===30)return longFace(b,source,L,H,stripe,p);
  if(i===({2597:6,2603:1,2616:7})[b.i]&&L>12&&L<12.5)return sideFace(b,L,H,stripe,p);
  if(b.i===2598&&split[i])return splitFace(b,i,source,L,H,stripe,p);
  if(b.i===2629&&rear878[i])return school878(b,i,source,L,H,stripe,p);
  const doors=b.series.entrances?.filter(d=>d.edge===i);
  if(doors?.length)return entryFace(b,i,source,L,H,stripe,p,doors);
}

// Glaze the actual openings, including reveals at the back of each
// recess. The rails are pool instances except for the tinted infill.
export function schoolBay60(b,i,c,builder,base,box,trim,glass,iron){
  if(!c.skol60&&!c.druz61)return false;
  const {l,r,b:y,t,recess=0,paint,panes}=c;
  const x=(l+r)/2,width=r-l;
  const f=c.balcony?localFacade47(b,i,builder,base):null;
  if(recess){
    f.face(l,r,y,t,-recess,paint);
    f.side(l,y,t,0,-recess,1,paint);
    f.side(r,y,t,-recess,0,-1,paint);
    f.slab(l,r,y,0,-recess,[0,1,0],stone);
    f.slab(l,r,t,-recess,0,[0,-1,0],paint);
  }
  const w=recess?2.02:width,low=recess?y+.075:y,high=recess?t-.18:t;
  const z=recess?.065-recess:-.121;
  const a=low+(high-low)/2,depth=recess?.063:.168;
  const jamb=recess?z+.028:-.061;
  box(glass,x,a,z,w-.016,high-low-.016,.028);
  for(const sign of [-1,1]){
    box(trim,x+sign*(w-.051)/2,a,jamb,.051,high-low+.004,depth);
    box(trim,x,a+sign*(high-low-.051)/2,jamb,w-.10,.051,depth);
  }
  for(let j=1;j<panes;j++)
    box(trim,x+w*((c.asymmetric?.319:j/panes)-.5),a,z+.041,.055,high-low-.085,.076);
  if(c.upperTransom)box(trim,x,low+c.upperTransom,z+.041,w-.06,.05,.074);
  if(c.transom)box(trim,x,low+(c.transomHeight??.50),z+.041,w-.06,.05,.074);
  if(!c.balcony){
    if(c.rack878){
      // Narrow front rail on the right, ~0.38 m from the wall.
      box(trim,x,y+.47,.38,w+.10,.031,.03);
      for(const u of [l-.036,r+.036])box(trim,u,y+.47,.19,.03,.031,.38);
    }
    box(iron,x,y-.021,.036,w+.103,.04,.16);
    return true;
  }
  const d=c.reach-.067,left=x-c.deck/2,right=x+c.deck/2;
  const rail=b.i===2603||b.i===2598||b.i===2629?trim:iron;
  if(c.ac878)condenser(f,3.71,7.23,.81,.56);
  if(c.shade878)f.box(left-.11,right+.11,10.68,10.76,.001,1.09,[.52,.493,.432]);
  const slab=c.slabPaint??profiles[b.i].band;
  f.box(left,right,y-.145,y,.001,c.reach,slab);
  if(c.hood)f.box(left,right,t+.068,t+.159,.001,c.reach,slab);
  const post=sign=>x+sign*(c.deck-.085)*.5;
  for(const sign of [-1,1]){
    box(rail,post(sign),y+.54,d,.052,1.08,.054);
    for(const dy of [.099,1.057])box(rail,post(sign),y+dy,d/2,.056,.055,d);
  }
  for(const dy of [.099,1.057])box(rail,x,y+dy,d,c.deck,.055,.062);
  if(c.panel){
    // Split red panels have a wider steel centre post. The cream
    // modesty screens above the doors on 2603_2 are continuous.
    const cut=b.i===2616||b.i===2598||b.i===2629;
    if(cut){
      box(rail,x,y+.55,d,.068,1.04,.057);
      for(const u of [left,x])f.box(u+.065,u+c.deck/2-.065,y+.14,y+.961,d-.028,d,c.panel);
    }else f.box(left+.069,right-.069,y+.127,y+.997,d-.028,d,c.panel);
    if(!recess)for(const sign of [-1,1]){
      const u=post(sign);
      if(c.openSides131){
        for(let k=1;k<=4;k++)box(rail,u,y+.58,d*k/5,.027,.93,.027);
      }else f.box(u-.011,u+.011,y+.138,y+.99,.026,d-.055,c.panel);
    }
  }else{
    const n=Math.ceil((c.deck-.083)/.145);
    for(let k=1;k<n;k++)box(rail,post(-1)+(c.deck-.085)*k/n,y+.579,d,.027,.93,.027);
    if(!recess)for(const sign of [-1,1])for(let k=1;k<=4;k++)
      box(rail,post(sign),y+.579,d*k/5,.027,.93,.027);
  }
  return true;
}

// Školská 880, rear entry on wall 3 only. The first landing doubles
// as its canopy. SRF1 has a low tread at .63 and approach at .47, in
// the same pass. The small final sill and pipe diameters are estimates.
export function skolskaEntry131(b,i,x,builder,base,dem,grid,addDoor){
  if(b.i!==2603||i!==3||b.p.length!==7||Math.abs(x-15.24)>.05)return false;
  const f=localFacade47(b,i,builder,base);
  const grade=dem.surfaceAt(...f.at(x,1.05))-base,threshold=grade+.3;
  f.box(x-.93,x+.93,grade-.3,grade+.16,0,1.04,stone);
  f.box(x-.84,x+.84,grade+.16,threshold,0,.62,[.44,.423,.389]);
  grid.addPolygon([f.at(x-.93,0),f.at(x-.93,1.04),f.at(x+.93,1.04),f.at(x+.93,0)]);
  const [X,Z]=f.at(x,0);
  addDoor(X,base+threshold,Z,f.n[0],f.n[2],f.a,f.c,Math.atan2(-f.c,f.a),1.44,2.14);
  f.box(x-.28,x-.235,threshold+.04,threshold+2.10,.094,.145,dark);
  f.box(x-.68,x+.68,threshold+1.93,threshold+1.972,.094,.145,dark);
  f.box(19.73,19.84,-.03,b.h-.08,.018,.138,[.39,.365,.36]);
  // Two condensers between the first and second window stacks.
  // The upper one is about .34 m further right in the rectified view.
  condenser(f,3.04,4.09,.75,.56);
  condenser(f,3.38,10,.88,.66);
  return true;
}

function condenser(f,u,y,w,h){
  const l=u-w/2,r=u+w/2;
  f.box(l,r,y-h/2,y+h/2,0,.39,[.69,.706,.72]);
  for(const a of [l+.11,r-.11])f.box(a-.022,a+.022,y-h/2-.06,y-h/2,.01,.34,stone);
  const mid=u-.09,point=t=>f.p(mid+h*.36*Math.cos(t),y+h*.36*Math.sin(t),.395);
  for(let k=0;k<16;k++){
    const a=k*Math.PI/8;
    f.builder.addTri('plasterClean',f.p(mid,y,.395),point(a),point(a+Math.PI/8),
      [0,0],[1,0],[0,1],f.n,[.109,.117,.127]);
  }
}

// Školská 878/12 and 878/10. 1776946571.629518, 1776946574.927467
// and 1776946576.726346. The frontage turns slightly before no. 12.
// Keep the two edge frames and account for the narrow plinth openings
// and the blank bay behind the seat, visible in the middle image.
const fronts878=[[2.58,5.91],[2.07,5.43,8.56,11.67,14.78,17.88,21.34,24.76,28.09]];
const door878=b=>b.series.entrances.map(d=>d.x);
export const has878=b=>b.i===2629&&b.p.length===17&&b.h===11.69&&
  b.series?.entrances?.length===2&&b.series.entrances.every(d=>d.edge===15);
function front878(b,i,L,H,stripe,p){
  const {wall,band}=p,bays=[];
  stripe(0,L,0,1.75,stone);
  stripe(0,L,1.75,2.34,band);
  if(i===15){
    stripe(3.72,19.69,2.34,H,[.675,.676,.488]);
    for(const x of door878(b)){
      stripe(x-1.65,x+1.65,1.75,H,band);
      stripe(x-.72,x+.72,0,2.68,stone);
    }
  }
  for(const [j,x] of fronts878[i-14].entries()){
    const landing=i===15&&(j===0||j===6);
    const heights=landing?[[4.49,5.91],[7.12,8.02],[8.95,10.48]]:
      [[2.93,4.46],[5.92,7.45],[8.91,10.44]];
    for(const [row,[low,top]] of heights.entries())
      bays.push(pane(x,1.35,low,top,j,row,{landing}));
  }
  const cellar=i===14?[[3.48,.8],[5.62,.45],[6.35,.45]]:
    [[5.47,.84],[8.48,.84],[11.68,.84],[17.86,.84],[24.29,.45],[25,.45],[27.36,.8]];
  for(const [x,w] of cellar)bays.push(pane(x,w,.94,1.58,-bays.length,-1,{cellar:true,panes:1}));
  return {paint:wall,bays,step46:i===15?recess878:null};
}
function recess878(b,i,H,builder,base,bottom,quad){
  const doors=door878(b);
  return (l,r,y,h,d,col)=>quad(l,r,y,h,
    h<=2.68&&doors.some(x=>l>=x-.72&&r<=x+.72)?-.44:d,col);
}
export function plinth878(b,L){
  const [a,c]=door878(b);
  return [[0,a-.72],[a+.72,c-.72],[c+.72,L]];
}
export function collision878(b,grid){
  const f=localFacade47(b,15,null,0),ring=b.p.slice(0,16);
  for(const x of door878(b))ring.push(f.at(x-.72,0),f.at(x-.72,-.31),f.at(x+.72,-.31),f.at(x+.72,0));
  grid.addPolygon([...ring,b.p[16]]);
  return true;
}

const figures878={0:'abcedf',1:'bc',2:'abged',7:'abc',8:'abcdefg'};
function plaque878(f,x,y,id){
  f.box(x-.109,x+.109,y-.081,y+.081,.143,.16,cream);
  const ink=id==='878'?dark:wine;
  for(const [i,n] of [...id].entries()){
    const a=x+(i-(id.length-1)*.5)*.056;
    for(const letter of figures878[n]){
      if('agd'.includes(letter)){
        const h=y+.044*(1-'agd'.indexOf(letter));
        f.face(a-.019,a+.019,h-.005,h+.005,.164,ink);
      }else{
        const h=y+('bf'.includes(letter)?.022:-.022),u=a+('bc'.includes(letter)?.016:-.016);
        f.face(u-.005,u+.005,h-.022,h+.022,.164,ink);
      }
    }
  }
}

// The two passes duplicate the pavement and soffits 0.63 m apart.
// Follow the low pass at game grade. Both entries have a shallow lip,
// a door behind the jambs and a row of mail slots to its right.
export function entry878(b,x,builder,base,dem,grid,addDoor){
  const f=localFacade47(b,15,builder,base),is12=x<5,red=profiles[2629].band;
  const grade=dem.surfaceAt(...f.at(x,.68))-base,threshold=grade+.078;
  const alloy=[.56,.57,.6],slate=[.27,.28,.31];
  f.box(x-1.08,x+1.08,grade-.21,threshold,-.44,.94,slate);
  f.face(x-.72,x+.72,threshold,.36,-.44,stone);
  for(const sign of [-1,1]){
    const a=x+.72*sign,l=Math.min(a,a+sign*.25),r=l+.25;
    f.box(l,r,threshold,2.68,-.44,.15,stone);
    grid.addPolygon([f.at(l,0),f.at(r,0),f.at(r,.15),f.at(l,.15)]);
  }
  const [X,Z]=f.at(x-.225,-.415);
  addDoor(X,base+threshold,Z,f.n[0],f.n[2],f.a,f.c,Math.atan2(-f.c,f.a),.98,2.13);
  f.box(x-.71,x+.25,threshold+.02,threshold+.43,-.29,-.265,alloy);
  f.box(x+.26,x+.72,threshold,2.26,-.429,-.292,alloy);
  for(let n=0;n<10;n++)f.face(x+.34,x+.61,threshold+.87+n*.089,threshold+.9+n*.089,-.286,dark);
  f.face(x+.30,x+.62,1.9,2.19,-.284,slate);
  f.slab(x-.72,x+.72,2.68,-.44,0,[0,-1,0],stone);
  f.box(x-1.17,x+1.17,2.68,2.89,0,.71,red);
  f.box(x-1.21,x+1.21,2.89,2.96,0,.74,slate);
  f.box(x-1.51,x-1.14,1.12,1.67,.008,.047,slate);
  plaque878(f,x-.844,2.08,is12?'12':'10');
  if(is12){
    plaque878(f,x-.844,1.89,'878');
    condenser(f,13.13,7.41,.84,.59);
    const floor=dem.surfaceAt(...f.at(14.91,.37))-base;
    for(const a of [14.32,15.46])f.box(a-.02,a+.02,floor-.06,floor+.37,.03,.45,slate);
    f.box(14.27,15.52,floor+.326,floor+.394,.02,.47,[.169,.118,.089]);
    grid.addPolygon([f.at(14.27,0),f.at(15.52,0),f.at(15.52,.47),f.at(14.27,.47)]);
  }else f.box(18.68,19.08,.88,1.48,.002,.07,[.62,.43,.107]);
}

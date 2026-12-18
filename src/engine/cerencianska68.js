import {roofBox} from './rimava.js';
import {perforatedWall} from './facadePlan.js';

// Čerenčianska 221/24. SRF1 horizontal sections give three different
// balcony planes, a projecting central bay and the recessed entry beneath.
// u starts at p[0] and increases towards p[3]. The two registered edges
// differ slightly in direction. Each keeps its own wall normal and UVs.
// The measured short approach is 0.96 m high. Individual nosings, rail
// divisions, colour and frame sections approximate the survey silhouette.
const light=[.79,.78,.72],clay=[.47,.19,.13],reveal=[.48,.46,.43];
const slate=[.12,.11,.10],stone=[.42,.39,.35],glass=[.42,.53,.56];
const bands=[[-3,4.40,light],[4.40,7.76,clay],[7.76,10.96,light],
  [10.96,14.32,clay],[14.32,15.09,light]];
const centres=[3.35,5.17,8.01,10.56,14.16,19.24,21.75,24.51,26.98,32.13,35.68,37.66,41.02,42.92];
const startBay=16.54,endBay=29.25,leftDoor=20.72,rightDoor=25.50;

export function renderCerencianska68(b,i,builder,base,dem,grid){
  if(b.i!==4352||!b.rf?.office42||b.p.length!==5||(i!==3&&i!==4))return false;
  if(b.p[0][0]!==-563.3||b.p[0][1]!==-707.2||b.p[3][0]!==-599.4)return false;
  const [x,z]=b.p[i],[a,c]=b.p[(i+1)%5],len=Math.hypot(a-x,c-z);
  const dx=(a-x)/len,dz=(c-z)/len,frame={x,z,dx,dz},n=[-dz,0,dx];
  const start=i===4?len:len+Math.hypot(b.p[4][0]-b.p[0][0],b.p[4][1]-b.p[0][1]);
  const scale=b.h/15.09;
  const pt=(u,h,d)=>[x+dx*u-dz*d,base+scale*h,z+dz*u+dx*d];
  const box=(key,l,r,lo,hi,d,e,tint)=>roofBox(builder,frame,start-(l+r)*.5,(d+e)/2,
    base+lo*scale,base+hi*scale,r-l,e-d,key,tint);
  const solid=(l,r,lo,hi,d,e,tint)=>box('plasterClean',l,r,lo,hi,d,e,tint);
  const steel=(l,r,lo,hi,d,e)=>box('anthraciteMetal',l,r,lo,hi,d,e);
  function obstacle(l,r,d){
    const [cx,,cz]=pt(start-(l+r)/2,0,d/2);
    grid?.addOrientedBox?.(cx,cz,(r-l)/2,d/2,Math.atan2(-dz,dx));
  }
  const holes=[];
  function pane(u,w,lo,hi,face,raised=false,door=false){
    const l=start-u-w/2,r=l+w;
    if(l<.01 || r>len-.01)return;
    const inset=face+(raised ? .038 : -.15);
    if(!raised){
      holes.push({l,r,b:lo*scale,t:hi*scale});
      const corners=[[l,lo],[r,lo],[r,hi],[l,hi]];
      for(let j=0;j<4;j++){
        const q=corners[j],t=corners[(j+1)%4];
        builder.addQuad('plasterClean',pt(...q,face),pt(...t,face),pt(...t,inset),pt(...q,inset),
          [0,0],[1,0],[1,1],[0,1],[[0,1,0],[-dx,0,-dz],[0,-1,0],[dx,0,dz]][j],reveal);
      }
    }
    builder.addQuad(door?'shopGlass':'winGlassModern',pt(l,lo,inset),pt(r,lo,inset),
      pt(r,hi,inset),pt(l,hi,inset),[0,0],[1,0],[1,1],[0,1],n);
    for(const k of (door?[-.5,-.235,0,.235,.5]:[-.5,0,.5])){
      const t=u+k*(w-.065);
      box('trimWhite',t-.032,t+.032,lo,hi,inset-.01,inset+.05);
    }
    for(const y of (door?[lo,lo+2.03,hi-.065]:[lo,hi-.065]))
      box('trimWhite',u-w/2,u+w/2,y,y+.065,inset-.01,inset+.05);
    if(door){
      for(const d of [-.11,.11])steel(u+d-.016,u+d+.016,lo+.91,lo+1.24,inset+.04,inset+.12);
    }else if(!raised)solid(u-w/2-.032,u+w/2+.032,lo-.05,lo,inset,face+.08,reveal);
  }

  for(const [j,mid] of [2.84,6.09,9.44,12.68].entries()){
    for(const [k,u] of centres.entries()){
      if(!j&&(k===6||k===7))continue;
      const small=[1,3,10,12].includes(k);
      const depth=u>startBay&&u<endBay?(j===0 ? .68 : 1.43):0;
      pane(u,small ? .96 : 1.15,mid-(small ? .21 : 1.04),mid+1.04,depth);
    }
  }
  const landing=1.04;
  pane(23.12,4.44,landing,3.98,.68,false,true);
  // Four high lights are in the new projecting bay. The other four
  // retain the original upper wall of the measured stepped roof.
  for(const u of [10.56,14.16,19.24,21.75,24.51,26.98,32.13,35.68]){
    const central=u>startBay&&u<endBay;
    pane(u,1.15,15.09+.83/scale,15.09+2.97/scale,central?1.43:0,!central);
  }

  // Cut the openings in their actual planes. The return walls close
  // the stepped ends without a second face over the original glass.
  const panel=(l,r,bottom,top,depth,tint)=>{
    const from=start-r,to=start-l;
    const cells=holes.filter(q=>q.b>bottom*scale&&q.t<top*scale&&q.l>=from&&q.r<=to)
      .map(q=>({...q,l:q.l-from,r:q.r-from}));
    const [px,,pz]=pt(from,0,depth);
    perforatedWall(builder,[px,pz],[dx,dz],n,to-from,base,bottom*scale,top*scale,cells,tint);
  };
  for(const [lo,hi,tint] of bands){
    if(i===3){panel(start-len,start,lo,hi,0,tint);continue;}
    const depth=lo<0 ? .68 : 1.43;
    panel(0,startBay,lo,hi,0,tint);
    panel(startBay,endBay,lo,hi,depth,tint);
    panel(endBay,start,lo,hi,0,tint);
    for(const u of [startBay,endBay])solid(u-.035,u+.035,lo,hi,-.025,depth+.012,tint);
  }

  function rail(l,r,y,d,transparent=false){
    const upper=y+1.16;
    if(!transparent)solid(l,r,y+.095,upper-.055,d-.038,d+.038,glass);
    steel(l,r,y+.05,y+.095,d-.04,d+.04);
    steel(l,r,upper-.055,upper,d-.046,d+.046);
    const count=Math.ceil((r-l)/1.8);
    for(let k=0;k<=count;k++){
      const u=l+.03+k*(r-l-.06)/count;
      steel(u-.024,u+.024,y,upper,d-.052,d+.052);
    }
  }

  const [l,r]=i===4?[5.99,9.76]:[36.43,40.28];
  for(const side of [l,r])solid(side-.12,side+.12,-1,14.71,-.04,1.66,slate);
  for(const y of [1.20,4.40,7.76,10.96,14.32]){
    solid(l,r,y,y+.32,-.035,1.63,slate);
    if(y<14.32)rail(l+.11,r-.11,y+.32,1.48);
  }
  steel(l-.13,r+.13,14.64,14.74,-.03,1.70);
  obstacle(l-.12,r+.12,1.66);
  if(i===3)return true;

  const crown=15.09+3.46/scale;
  panel(startBay,endBay,15.09,crown,1.43,light);
  for(const wall of [startBay,endBay])solid(wall-.04,wall+.04,15.09,crown,-.04,1.44,light);
  solid(startBay-.09,endBay+.09,crown,crown+.50/scale,-.04,3.84,light);
  steel(startBay-.12,endBay+.12,crown+.50/scale,crown+.60/scale,-.04,3.90);
  for(const y of [4.40,7.76,10.96,14.32]){
    solid(startBay,endBay,y,y+.32,.655,3.37,slate);
    rail(startBay+.07,endBay-.07,y+.32,3.16,y===14.32);
    for(const u of [startBay+.08,endBay-.08])steel(u-.03,u+.03,y+1.42,y+1.48,1.415,3.17);
  }

  for(const [l,r] of [[startBay,leftDoor],[rightDoor,endBay]]){
    solid(l,r,-1,1.52,.655,2.88,stone);
    rail(l+.045,r-.045,1.52,2.69);
    obstacle(l,r,2.88);
  }
  solid(leftDoor,rightDoor,-1,landing,.49,2.57,stone);
  // The scanned landing and five visible treads drop to the surveyed
  // pavement. The first riser follows the game terrain across the slope.
  const [x0,,z0]=pt(start-23.12,0,4.20);
  const ground=(dem.surfaceAt(x0,z0)-base)/scale;
  for(let j=1;j<=5;j++){
    const d=2.57+(j-1)*.32;
    const high=landing+(ground-landing)*j/6;
    solid(leftDoor,rightDoor,Math.min(-1,ground-.1),high,d,d+.32,stone);
    solid(leftDoor,rightDoor,high-.028,high,d+.32,d+.34,light);
  }
  // Two narrow, dark sloped returns at u=21.0 and 25.4. The stairs
  // are set between them rather than running to the balcony rails.
  for(const u of [21.0,25.39]){
    const q=(p,r,s,t,norm)=>builder.addQuad('plasterClean',p,r,s,t,
      [0,0],[1,0],[1,1],[0,1],norm,[.20,.22,.25]);
    const high=landing+.96,low=ground+1.18,bottom=Math.min(-1,ground-.1);
    const slope=scale*(high-low)/1.62,den=Math.hypot(1,slope);
    const corners=[-.075,.075].map(off=>{
      const t=start-u+off;
      return [pt(t,bottom,2.57),pt(t,bottom,4.19),pt(t,low,4.19),pt(t,high,2.57)];
    });
    const [l,r]=corners;
    q(l[0],l[1],l[2],l[3],[-dx,0,-dz]);
    q(r[0],r[3],r[2],r[1],[dx,0,dz]);
    q(l[1],r[1],r[2],l[2],n);
    q(r[0],l[0],l[3],r[3],[dz,0,-dx]);
    q(l[2],r[2],r[3],l[3],[-dz*slope/den,1/den,dx*slope/den]);
  }
  obstacle(leftDoor,rightDoor,4.19);
  return true;
}

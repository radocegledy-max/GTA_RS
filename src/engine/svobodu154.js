// L. Svobodu 1751. Register both long faces in a SINGLE local frame.
// The cadastral ring widens from 12.52 to 14.28 m whereas SRF1 returns
// from the opposing plaster planes stay ~11.6 m apart. The eight front
// stair cores and eight opposite red loggias have the same axes.
const axis=j=>3.24+3.611*j;
const shafts={69:2,0:6,4:11,8:15,12:20,16:24,20:29,24:33};
const front={67:[0,1],71:[3],73:[4],75:[5],2:[7,8,9,10],6:[12,13,14],10:[16,17,18,19],
  14:[21,22,23],18:[25,26,27,28],22:[30,31,32],26:[34,35]};
const rear={28:[35,34],30:[33],32:[32,31,30],34:[29],37:[28,27,26,25],39:[24],
  42:[23,22,21],44:[20],47:[19,18,17,16],49:[15],51:[14,13,12],53:[11],
  56:[10,9,8,7],58:[6],61:[5,4,3],63:[2],65:[1,0]};
const coursed=[2,6,11,15,20,24,29,33],flush=[0,8,9,17,18,26];
const doubleFront=[0,4,8,9,13,17,18,22,26,27,31,35],doubleRear=[4,13,22,27,31];
const split=[34,39,44,53,58],depth=11.57,projection=1.76,span=131.52;
export function measuredSvobodu154(b){
  if(!b.blockRoof||b.blockRoof.rooms.length!==8||b.rf?.m!=='flat'||!b.series.edges[69]?.landing)return;
  const [x,z]=b.p[67],[X,Z]=b.p[27],length=Math.hypot(X-x,Z-z);
  if(length<131.4||length>131.7||Math.abs(x+1543.8)>.1||Math.abs(z-362.7)>.1)return;
  const tx=(X-x)/length,tz=(Z-z)/length;
  // Offsets checked at the two ends: +0.62 to −1.47 m over 131.52 m.
  const norm=Math.hypot(1,.0159),a=(tx+.0159*tz)/norm,c=(tz-.0159*tx)/norm;
  const at=(u,d)=>[x-.62*tz+a*u-c*d,z+.62*tx+c*u+a*d];
  const wall=[],p=[],edges={},entrances=[];
  function set(i,u,v){p[i]=at(u,v);wall[i]=u;}
  set(67,.90,0);set(27,span,0);set(28,span,-depth);set(66,.90,-depth);
  for(const [key,j] of Object.entries(shafts)){
    const i=+key,left=axis(j)-2.34,right=axis(j)+2.34;
    set((i+76)%77,left,0);set(i,left,projection);
    set(i+1,right,projection);set(i+2,right,0);
  }
  // 930_73 shows the same low hood as _6 and _14. No tower here.
  set(72,axis(4)-1.96,0);set(73,axis(4)-1.82,0);
  set(74,axis(4)+1.82,0);set(75,axis(4)+1.96,0);
  for(const [key,list] of Object.entries(rear)){
    const i=+key,j=list[0];
    if(!coursed.includes(j))continue;
    const left=axis(j)+1.81,right=axis(j)-1.81,k=i+(split.includes(i)?2:1);
    set(i-1,left,-depth);set(i,left,-depth-1.42);
    if(k>i+1)set(i+1,right+.10,-depth-1.42);
    set(k,right,-depth-1.42);set(k+1,right,-depth);
  }
  for(let i=0;i<77;i++){
    const windows=[],balconies=[],source=b.series.edges[i]?.surveyKey;
    if(shafts[i]!==undefined){
      // Narrow landing glazing to the left, right half is the lift.
      edges[i]={windows:[[1.66,1.30]],landing:true,balconies,cellar:[]};
    }else{
      for(const j of front[i]??[])windows.push([axis(j)-wall[i],doubleFront.includes(j)?2.04:1.47]);
      for(const j of rear[i]??[]){
        const deck=coursed.includes(j)||flush.includes(j);
        if(deck)balconies.push(windows.length);
        windows.push([wall[i]-axis(j),deck?2.10:doubleRear.includes(j)?2.04:1.46]);
      }
      edges[i]={windows,balconies};
    }
    if(source)edges[i].surveyKey=source;
    if([6,14,22,73].includes(i))entrances.push({edge:i,x:windows[i===73?0:1][0],confirmed:true});
  }
  // Keep the 8 rooftop machine rooms registered to the 8 lift axes.
  const frame=[...p[27],-a,-c],rooms=[...coursed].reverse().map(j=>[span-axis(j),-projection+.025]);
  return {...b,p,series:{...b.series,edges,entrances},split72:true,svobodu154:true,
    blockRoof:{...b.blockRoof,frame,rooms}};
}

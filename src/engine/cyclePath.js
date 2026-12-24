// Cycle route to Kurinec and its four bridges. Surface tone, line pattern,
// bridge outlines and railing heights: orthophoto 2024 (GKÚ, NLC) and the
// airborne surface model (DMP 1.0, ÚGKK SR), both CC BY 4.0. The route runs
// on the former railway embankment, so the decks are level.
import {deckLevel} from './aerialGround.js';

// Relative to the grey of ordinary streets on the same photo.
const paint=[4.6,4.6,4.5];
const light=[1,1,1],dark=[.42,.43,.45];
// line and period of the centre marking in metres; none on the forest loop.
const lines={0:[.6,3.3],2:[3,6],...Object.fromEntries([1,3,4,5,6,7,8,9,10,11,12].map(i=>[i,[1.5,3]]))};
export const cycleStyle=i=>({rgb:i===0?dark:light,line:lines[i]??null});

export function addCycleLine(builder,left,right,style,start){
  if(!style.line)return;
  const [on,period]=style.line,mid=left.map((a,i)=>a.map((v,j)=>(v+right[i][j])/2));
  let s=start;
  for(let i=1;i<mid.length;i++){
    const a=mid[i-1],b=mid[i],l=Math.hypot(b[0]-a[0],b[2]-a[2]);
    if(l<.01)continue;
    const nx=-(b[2]-a[2])/l*.06,nz=(b[0]-a[0])/l*.06;
    const at=(d,k)=>{const t=d/l;return [a[0]+(b[0]-a[0])*t+nx*k,a[1]+(b[1]-a[1])*t+.03,a[2]+(b[2]-a[2])*t+nz*k];};
    for(let d=Math.floor(s/period)*period-s;d<l;d+=period){
      const p=Math.max(0,d),q=Math.min(l,d+on);
      if(q-p>.05)builder.addQuad('cycleway',at(p,1),at(q,1),at(q,-1),at(p,-1),[0,0],[1,0],[1,1],[0,1],[0,1,0],paint);
    }
    s+=l;
  }
}

function box(builder,key,a,b,n,o0,o1,y0,y1,rgb){
  // a, b: ends of the axis at deck level; n: unit normal; o: offsets.
  const p=(q,o,y)=>[q[0]+n[0]*o,q[1]+y,q[2]+n[1]*o];
  const l=Math.hypot(b[0]-a[0],b[2]-a[2]),d=[(b[0]-a[0])/l,0,(b[2]-a[2])/l],uv=[[0,0],[l/2,0],[l/2,1],[0,1]];
  const quad=(q,m)=>builder.addQuad(key,...q,...uv,m,rgb);
  quad([p(a,o0,y1),p(b,o0,y1),p(b,o1,y1),p(a,o1,y1)],[0,1,0]);
  quad([p(a,o0,y0),p(b,o0,y0),p(b,o1,y0),p(a,o1,y0)],[0,-1,0]);
  quad([p(a,o0,y0),p(b,o0,y0),p(b,o0,y1),p(a,o0,y1)],[-n[0],0,-n[1]]);
  quad([p(a,o1,y0),p(b,o1,y0),p(b,o1,y1),p(a,o1,y1)],[n[0],0,n[1]]);
  quad([p(a,o0,y0),p(a,o1,y0),p(a,o1,y1),p(a,o0,y1)],[-d[0],0,-d[2]]);
  quad([p(b,o0,y0),p(b,o1,y0),p(b,o1,y1),p(b,o0,y1)],[d[0],0,d[2]]);
}

// from, to: ends of the span. girder: steel plate girders beside the deck.
export const cycleBridges=[
  {name:'Rimava',from:[357.3,930],to:[344.6,954.9],shift:-.55,half:2.35,girder:true},
  {name:'Gemerská cesta',from:[136.2,1346],to:[127.3,1360],shift:0,half:1.75},
  {name:'Kurinecký potok',from:[14.6,1507.4],to:[8.7,1514.7],shift:0,half:1.75},
  {name:'pri záhradách',from:[-259,1847.8],to:[-265,1855.4],shift:0,half:1.75},
];
const steel=[.62,.66,.7],concrete=[1,1,1];

export function addCycleBridges(builder,dem){
  if(!dem.aerialGround)return 0;
  let made=0;
  for(const {from,to,shift,half,girder} of cycleBridges){
    const l=Math.hypot(to[0]-from[0],to[1]-from[1]),n=[-(to[1]-from[1])/l,(to[0]-from[0])/l];
    const end=([x,z])=>[x+n[0]*shift,(deckLevel(dem,x,z,3)?.y??dem.heightAt(x,z))+.14,z+n[1]*shift];
    const a=end(from),b=end(to),at=t=>a.map((v,i)=>v+(b[i]-v)*t);
    box(builder,'curbConcrete',a,b,n,-half,half,-.45,-.03,concrete);
    if(girder)for(const s of [-1,1]){
      const o=s*(half+.15),w=[o-.03,o+.03],f=[o-.2,o+.2];
      box(builder,'plasterClean',a,b,n,...w,-1.1,1.9,steel);
      for(const y of [-1.14,1.9])box(builder,'plasterClean',a,b,n,...f,y,y+.05,steel);
      const m=Math.round(l/2.3);
      for(let k=0;k<=m;k++){
        const t=Math.min(1-.05/l,k/m);
        box(builder,'plasterClean',at(t),at(t+.05/l),n,...f,-1.1,1.9,steel);
      }
    }else for(const s of [-1,1]){
      const o=s*(half-.06),w=[o-.03,o+.03],m=Math.round(l/1.8);
      for(const y of [.5,1])box(builder,'plasterClean',a,b,n,...w,y-.05,y,steel);
      for(let k=0;k<=m;k++){const t=Math.min(1-.06/l,k/m);box(builder,'plasterClean',at(t),at(t+.06/l),n,...w,-.1,1,steel);}
    }
    // Abutments down to the bank.
    for(const [q,r] of [[a,at(-.8/l)],[b,at(1+.8/l)]]){
      const low=Math.min(dem.heightAt(q[0],q[2]),dem.heightAt(...[from,to][q===a?0:1]))-q[1]-2.6;
      box(builder,'curbConcrete',q,r,n,-half-.35,half+.35,low,-.04,concrete);
    }
    made++;
  }
  return made;
}

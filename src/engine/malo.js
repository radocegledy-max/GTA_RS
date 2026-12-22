import {blockInfo} from './blockLayout.js';

// Malohontská 1567, 1548 and 1538. Sections through the user's SRF1 tiles
// show five rows over a raised basement. The isolated high returns line
// up with the stairwells. They are small roof structures, not a mansard.
// U starts at the SE end of each NE street wall, towards the NW.
// First/last strip and room pitch refer to the original cadastral ring.
// The scan is shifted up to ~0.8 m from the wall, so centre the full run
// between its end walls instead of moving the footprint or the shared join.
const green=[.48,.57,.324], rust=[.456,.213,.124], sage=[.53,.673,.581];
const peach=[.79,.477,.351], wine=[.446,.058,.094], pale=[.75,.759,.71];
const olive=[.388,.453,.259], salmon=[.705,.32,.201];
const sections={
  601:{street:[15,16],rear:[0,4,8,13],sill:5.12,parapet:19.61,cap:22.08,
    count:15,stairs:[2,7,12],paint:green,accent:rust,skirt:rust},
  603:{street:[21,22],rear:[0,4,8,12,16],sill:4.36,parapet:19.43,cap:21.52,
    count:18,stairs:[2,6,11,15],paint:sage,accent:peach,skirt:wine},
  604:{street:[22,23,24],rear:[2,7,12,16,20],sill:4.38,parapet:19.46,cap:21.41,
    count:18,stairs:[2,6,11,15],paint:pale,accent:pale,skirt:olive}
};
const length=(b,i)=>{
  const [x,z]=b.p[i], [u,v]=b.p[(i+1)%b.p.length];
  return Math.hypot(u-x,v-z);
};

export function prepareMalo(models){
  for(const b of models){
    const s=sections[b.i];
    if(!s)continue;
    b.h=s.parapet-.42; // standard flat roof already draws the 42 cm parapet
    b.blockHeight=b.h;
    b.r='roofBitumen';
    b.rf={m:'flat'};
    delete b.rise;
    delete b.surveyRidge;
    b.estimate={h:b.h,source:'scan'};
    b.calibrated=false;
    const edges={},tint={},landings=[];
    for(const i of b.p.keys()){
      const L=length(b,i),windows=[],balconies=[];
      edges[i]={windows,balconies};
      tint[i]=s.paint;
      if(s.street.includes(i))continue;
      if(!s.rear.includes(i)){
        // Blank ends and lift projections, including their split returns.
        if(L<4)tint[i]=s.accent;
        continue;
      }
      // No direct survey behind the building. Continue the module only
      // between the projections, leaving all sides of each core solid.
      const count=Math.round(L/3.6);
      for(let j=0;j<count;j++)windows.push([L*(j+.5)/count,2.14]);
      if(i!==s.rear[0])balconies.push(0);
      if(i!==s.rear.at(-1))balconies.push(count-1);
    }
    const span=s.street.reduce((total,i)=>total+length(b,i),0);
    const first=(span-(s.count-1)*3.6)/2;
    let offset=0;
    for(const i of s.street){
      const L=length(b,i);
      for(let k=0;k<s.count;k++){
        const x=first+3.6*k-offset;
        if(x<0||x>=L)continue;
        if(s.stairs.includes(k))landings.push({edge:i,x,confirmed:true});
        else edges[i].windows.push([x,2.16]);
      }
      offset+=L;
    }
    b.series={floors:5,pitch:2.8,sill:s.sill,edges,tint,family:'Malohontská',
      entrance:landings[0],entrances:landings};
  }
}

// Street photo 603_22 has peach below the green upper floors. On 604_24
// a more muted green course crosses the light field halfway up.
export function maloBands(b,i){
  const s=sections[b.i];
  if(!s?.street.includes(i))return null;
  if(b.i===603)return {base:s.paint,rows:[[0,wine],[1,peach],[2,sage]]};
  if(b.i===604)return {base:s.paint,rows:[[2,sage],[3,pale]]};
  return {base:s.paint};
}

export function renderMalo(b,builder,base){
  const s=sections[b.i];
  if(!s||!b.series?.entrances)return;
  const {entrances,edges}=b.series;
  const {floors,sill,pitch,windowHeight}=blockInfo(b);
  const scale=b.h/(s.parapet-.42);
  for(const i of s.street){
    const [x,z]=b.p[i], [u,v]=b.p[(i+1)%b.p.length], L=length(b,i);
    const tx=(u-x)/L,tz=(v-z)/L, normal=[-tz,0,tx];
    const pt=(a,h,d)=>[x+tx*a-tz*d,base+h,z+tz*a+tx*d];
    const quad=(key,a,c,d,e,n,color,w=1,h=1)=>builder.addQuad(key,a,c,d,e,
      [0,0],[w,0],[w,h],[0,h],n,color);
    function face(key,l,r,low,high,d,color){
      quad(key,pt(l,low,d),pt(r,low,d),pt(r,high,d),pt(l,high,d),normal,color,
        (r-l)/4.2,(high-low)/4.2);
    }
    function box(l,r,low,high,back,front,color){
      const key=color?'plasterClean':'anthraciteMetal';
      const a=pt(l,low,back),c=pt(r,low,back),d=pt(r,high,back),e=pt(l,high,back);
      const f=pt(l,low,front),g=pt(r,low,front),h=pt(r,high,front),j=pt(l,high,front);
      quad(key,a,c,d,e,[tz,0,-tx],color);
      quad(key,f,g,h,j,normal,color);
      quad(key,a,c,g,f,[0,-1,0],color);
      quad(key,e,d,h,j,[0,1,0],color);
      quad(key,a,e,j,f,[-tx,0,-tz],color);
      quad(key,c,d,h,g,[tx,0,tz],color);
    }
    // Smaller landing lights are halfway between residential floors.
    // They sit on the flush street wall, never on a projecting lift shaft.
    function pane(cx,y,w,h,split){
      const l=cx-w/2,r=cx+w/2;
      face('trimWhite',l-.052,r+.052,y-.052,y+h+.052,.066);
      const seed=i*70+Math.round(cx)+Math.round(y)*7;
      builder.addQuad('sashPane',pt(l,y,.081),pt(r,y,.081),pt(r,y+h,.081),pt(l,y+h,.081),
        [seed,0],[seed+.999,0],[seed+.999,1],[seed,1],normal,[.045,.077,.102]);
      if(split)face('trimWhite',cx-.031,cx+.031,y,y+h,.093);
      box(l-.08,r+.08,y-.09,y-.047,.036,.142);
    }
    const band=sill-.71;
    if(band>=2.38)face('plasterClean',0,L,.38,band,.017,s.skirt);
    for(const [a] of edges[i].windows){
      // Three contiguous stacks in the tall salmon field on 604_24.
      // Keep the entire reveal clear even with edited floor dimensions.
      if(band>=2.38 && b.i===604 && i===24 && a>32 && a<43){
        const l=a-1.8,r=a+1.8,midL=a-1.22,midR=a+1.22;
        const paint=(x0,x1,y0,y1)=>face('plasterClean',x0,x1,y0,y1,.022,salmon);
        paint(l,midL,band,b.h-.18);
        paint(midR,r,band,b.h-.18);
        for(let j=0;j<floors;j++){
          const y=sill+j*pitch;
          paint(midL,midR,j?y-pitch+windowHeight+.09:band,y-.13);
        }
        paint(midL,midR,sill+(floors-1)*pitch+windowHeight+.09,b.h-.085);
      }
      // Narrow grouped basement lights on all three scan elevations.
      const offsets=b.i===603?[-.82,0,.82]:[-.88,.88];
      if(band>=2.38)for(const shift of offsets)pane(a+shift,band-1.89,.44,1.21,false);
    }
    for(const landing of entrances.filter(q=>q.edge===i)){
      const a=landing.x;
      const half=Math.min(1.81,a-.04,L-a-.04);
      face('plasterClean',a-half,a+half,.38,b.h-.18,.031,s.accent);
      if(band>=2.38)for(let j=0;j<floors-1;j++)pane(a,sill+1.6+j*pitch,2.12,.86,true);

      // Measured rooftop housing footprints ~4 x 3.8 m. Cap elevation
      // follows the model height if the owner subsequently edits it.
      const high=s.cap*scale;
      box(a-1.98,a+1.98,b.h+.03,high-.115,-5.69,-1.92,s.accent);
      box(a-2.055,a+2.055,high-.115,high,-5.765,-1.845);
    }
    // Real T06B ventilated technical attic louver frieze band (y = b.h - 0.96 .. b.h - 0.22, SRF1 603_21 / 604_24)
    if((b.i===603||b.i===604)&&L>8){
      const fy0=b.h-.96,fy1=b.h-.22;
      face('plasterClean',.1,L-.1,fy0,fy1,.019,b.i===603?wine:olive);
      for(let u=1.1;u<L-1.1;u+=1.8){
        face('trimWhite',u-.36,u+.36,fy0+.10,fy1-.10,.028);
      }
    }
  }
}

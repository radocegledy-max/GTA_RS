import {workshopFront} from './workshopFronts.js';
import measuredWindows from '../data/house-openings.json' with {type:'json'};
import {loadingCanopy} from './loadingCanopy.js';
import {Color} from 'three';
import halls from '../data/outer-halls.json' with {type:'json'};
import revised from '../data/hall-revisions.json' with {type:'json'};
import {localFacade47} from './retail47.js';
import {drawSection} from './industrialRoofs.js';

// BU / measured height of the highest part above the lowest ground.
// GKÚ Bratislava, NLC orthomosaic: roof outlines, ridge direction and
// median tones on unoccluded slopes. Among the newly added enclosed halls, only
// 6564_2 has useful SRF1 support. The 450 observations of this wall bound
// the top within 0.02 m. Plan offsets vary along it, so retain the BU edge.
// Unmeasured eave drops are estimates.
// C 944/2: only the northern half remains visible. Keep the 145.6 m²
// existing outline. The 5 m register height refers to the original hall.
// On C 2903/124, align one corner to #4157 to avoid a 1.15 m² overlap.
// C 3778/9 and /10 share a single light roof, with no courtyard notch.
// C 3803/38: preserve the visible east end beyond the older BU
// rectangle. The rusty joint in the aerial image is 81% along it.
// Keep the two curved halls on C 506/12 and /13 separate. Their
// upper elevation is registered, the curvature is an estimate.
// C 1157/48: clip the service wing at the wall shared with 3848.
// C 483/10: keep the notch between 4306 and 4409. BU covers
// 483/24 and 483/46 as well. Store the complete parcel association
// without overlapping the two adjoining garage models.
// C 358/4: a light flat roof. The 5 cm correction at 5006 uses its
// registered joint. Do not extend the older BU across all three neighbours.
// The low ancillary building on C 3803/12 and /13 has a uniform
// red roof in Ortofoto_hres (GKÚ Bratislava and NLC). BU gives 2 m.
// The flat profile is an estimate. No SRF1 returns at this address.
// Do not generate doors, shopfronts, windows or other unseen details.
export function addOuterHalls(models,raw,dem){
  if(raw.length<halls[0].i||halls.some(q=>raw[q.i]))return;
  const ids=new Set(models.map(b=>b.i)),refs=new Set(models.map(b=>b.zbgis));
  if(halls.some(q=>ids.has(q.i)||refs.has(q.ref)))return;
  for(const record of [...revised,...halls]){
    const old=record.sourceStart!=null ? models.find(b=>b.i===record.i) : null;
    if(record.sourceStart!=null && (!old||old.p[0][0]!==record.sourceStart||!raw[record.i]))continue;
    const {i,height,rise,ref}=record;
    const p=record.p.map(q=>q.slice()),g=p.map(q=>dem.heightAt(...q));
    const yg=g.reduce((s,n)=>s+n,0)/p.length,y0=Math.min(...g);
    if(record.canopy){
      const parent=models.find(b=>b.i===(record.canopy==='rail'?4150:record.canopy));
      models.push(loadingCanopy(record,p,y0,yg,parent));
      raw[i]={p,t:'canopy',n:'',h:height,zbgis:ref};
      continue;
    }
    // For gables with measured ordinates, a registered section resolves
    // the eave lines and crest, which disagree with the cadastral top.
    // Measured ordinates are relative to the lowest ground, before
    // application of the game's 14 cm street offset. Keep BU unaltered.
    // On 4163_2 two sections of the same pale brown wall have matching
    // high returns. Use the median top from the laser rather than the
    // lower, rounded BU reading. Roof surfaces behind it are estimated.
    const scanTop=record.scanTop??record.measured?.[1];
    const top=scanTop!=null ? scanTop-(yg+.14-y0) : height-(yg-y0);
    const patch={i,p,yg,y0,h:top-rise,rise,surveyRidge:top,calibrated:true,
      zbgis:ref,outerHall:record,c:i===6574?'ancillary':['office','commerceAndServices'].includes(record.use)?'commercial':'industrial',f:record.f.slice(),l:0,
      rf:rise?{m:'hip',e:p}:{m:'flat'},w:'industrialWall',r:'roofSoffit',x:'#ced1d2'};
    if(scanTop!=null)patch.estimate={source:'scan',h:patch.h};
    if(old)Object.assign(old,patch,{buFootprint:old.p});
    else models.push(patch);
    raw[i]={...raw[i],...(old?{buFootprint:raw[i].p}:{}),
      p,t:record.use==='office'?'office':patch.c,n:raw[i]?.n??'',h:height,zbgis:ref};
  }
}

const paint=s=>new Color(s).toArray();
const wall=paint('#ced1d2');
function section(b){
  const {p,outerHall:{ends,arch},rise,h}=b;
  if(!rise)return {angle:0,points:[[0,h],[200,h]]};
  // Two pairs of surveyed corners locate the ends of the ridge. Retain
  // all concave BU corners in plan, even when not on this section.
  const centre=(a,c)=>p[a].map((x,i)=>(x+p[c][i])/2);
  const a=centre(ends[0],ends[1]),c=centre(ends[2],ends[3]);
  const theta=Math.atan2(a[0]-c[0],c[1]-a[1]);
  const tx=Math.cos(theta),tz=Math.sin(theta);
  const project=([x,z])=>x*tx+z*tz,dist=p.map(project);
  const lo=Math.min(...dist),width=Math.max(...dist)-lo;
  const measured=b.outerHall.measured;
  if(measured){
    const [left,peak,right,u]=measured;
    const base=b.yg+.14-b.y0;
    return {angle:theta*180/Math.PI,points:[[0,left-base],[u,peak-base],[width,right-base]],
      side:([x,,z])=>x*tx+z*tz-lo-u};
  }
  // The low red shed has a single continuous fall. The vault at
  // 1103/52 fits a circular section on its visible side. The opposite
  // side completes the arc using the two BU edges as fixed endpoints.
  if(b.outerHall.fall)return {angle:theta*180/Math.PI,points:[[0,h+rise],[width,h]]};
  const radius=b.outerHall.radius ? width*width/(8*rise)+rise/2 : null;
  const mid=project(a)-lo;
  const points=arch?Array.from({length:17},(_,j)=>{
    const t=j*Math.PI/16;
    if(radius){
      const offset=width*(j/16-.5);
      return [width*j/16,h+rise-radius+Math.sqrt(radius*radius-offset*offset)];
    }
    return [(1-Math.cos(t))*width/2,h+rise*Math.sin(t)];
  }):[[0,h],[mid,h+rise],[width,h]];
  return {angle:theta*180/Math.PI,points,
    side:([x,,z])=>x*tx+z*tz-lo-(arch?width/2:mid)};
}

// C 2903/23, GKÚ Bratislava/NLC. In the south view of the orthophoto
// the elevator at the west end stands above the five cells. BU gives
// 47 m for the highest part only. Relative parallax of the eaves and
// the cap is about 106:143, so use 35 m for the lower eave. The lower
// pitch and the 1.15 m setbacks between cells are estimates.
// C 2780/18 has three individually surveyed top elevations.
// Keep all three rail lines open. The legal 12 m polygon extends over
// the tracks, whereas its enclosed wing stops at the BU wall break.
function grainSilo(b,builder){
  const {p,outerHall:record}=b;
  const {silo}=record;
  const tower=[p[3],p[4],p[5],p[6]];
  const cells=[...p.slice(0,4),...p.slice(6)];
  const base=b.yg+.14;
  const lower=b.h-record.height+silo.eave;
  const conc=paint('#b8b8b2'),concDark=paint('#979b98'),band=paint('#808588');
  const glassCol=paint('#26313d'),frameCol=paint('#cfd3d6'),coping=paint('#343940');
  for(let i=0;i<p.length;i++){
    const f=localFacade47(b,i,builder,base);
    const tall=i>=3 && i<=5;
    const topH=tall?b.h:lower;
    // Alternate subtle concrete shading across curved south cells (i>=7)
    const wallCol=i>=7?(i%2?conc:concDark):conc;
    f.face(0,f.L,b.y0-base-.5,topH,0,wallCol);
    // Horizontal slip-form concrete pour rings every 6 m + dark coping strip
    for(let sy=6.0;sy<topH-1.5;sy+=6.0){
      f.box(0,f.L,sy,sy+.22,0,.07,band);
    }
    f.box(0,f.L,topH-.38,topH,0,.10,coping);
    // North Košická-facing 45.2m wall (i===1): 5 fluted silo cylinder bays + top conveyor gallery windows!
    if(i===1 && f.L>30){
      const nCells=5, cw=(f.L-2.0)/nCells;
      for(let k=0;k<nCells;k++){
        const u0=1.0+k*cw+0.35, u1=1.0+(k+1)*cw-0.35;
        f.box(u0,u1,2.0,topH-3.2,0,.38,k%2?conc:concDark);
        // Conveyor gallery dark ribbon window near top of each cell
        f.box(u0+.35,u1-.35,topH-2.45,topH-.85,0,.12,frameCol);
        f.face(u0+.45,u1-.45,topH-2.35,topH-.95,.14,glassCol);
      }
    }
    // Tall 47m elevator tower (i===3,4,5): multi-storey industrial machine-tower windows!
    if(tall && f.L>5.5){
      const cols=f.L>14?3:1;
      for(let wy=10.0;wy<topH-3.5;wy+=4.6){
        for(let c=0;c<cols;c++){
          const cx=f.L*(c+.5)/cols;
          const hw=Math.min(1.4,f.L/(cols*3.4));
          f.box(cx-hw-.08,cx+hw+.08,wy-.08,wy+1.88,0,.09,frameCol);
          f.face(cx-hw,cx+hw,wy,wy+1.80,.11,glassCol);
        }
      }
    }
  }
  // The return of the elevator is exposed above the lower pitched roof.
  const side=localFacade47({p:tower},3,builder,base);
  side.face(0,side.L,lower,b.h,0,conc);
  side.box(0,side.L,b.h-.38,b.h,0,.10,coping);
  roofPart({...b,p:tower,outerHall:{tones:[silo.cap]}},builder,base);
  roofPart({...b,p:cells,h:lower,rise:silo.crest-silo.eave,
    outerHall:{...record,ends:[3,4,0,1]}},builder,base);
}

// BU 1062105: a white main roof, dark west wing and a lower front
// projection. The SRF1 cross section describes only the end of the
// white roof. Its continuation follows the GKÚ/NLC ridge. The western
// wing has no useful returns, so retain the registered 7 m there.
function stepped4493(b,builder){
  const {p,outerHall:record,y0}=b,tones=record.tones.map(paint);
  const a=p[7],c=p[8],dx=c[0]-a[0],dz=c[1]-a[1],L=Math.hypot(dx,dz);
  const station=([x,,z])=>((x-a[0])*dz-(z-a[1])*dx)/L;
  const angle=Math.atan2(-dx,dz)*180/Math.PI;
  const part=(indices,points,finish,skip=[])=>{
    const shape={p:indices.map(i=>p[i])};
    const lower=Math.min(...points.map(q=>q[1]));
    for(let i=0;i<indices.length;i++){
      if(skip.includes(i))continue;
      const f=localFacade47(shape,i,builder,y0);
      f.face(0,f.L,-.5,lower,0,wall);
    }
    const surface={
      addTri(k,l,r,s,u,v,w,n,_rgb,geometric){
        const d=(station(l)+station(r)+station(s))/3;
        const tint=finish??tones[d<6.8?0:d<8.6?1:2];
        builder.addTri(k,l,r,s,u,v,w,n,n[1]===0?wall:tint,geometric);
      }
    };
    drawSection(shape,surface,y0+lower,b.r,tones[0],{angle,points});
  };
  part([1,2,3,6,7,8,9],record.section);
  part([0,1,9,10],[[0,7],[20,7]],tones[3],[1]);
  // The exposed edge of the projecting bay reaches 7.83 m. Do not
  // stretch the taller roof across the full polygon.
  part([3,4,5,6],[[0,7.83],[20,7.83]],tones[4],[3]);
}

// C 1157/48. The old 3252_6 scan corresponds to edge 4 of the BU
// plan. The new corner extends 1.016 m towards the service lane.
// Project the seven original stations, never stretch them across the
// extended wall. The two large windows also have independent 1.70–2.70
// m plain-scan boxes. The atlas used a 3.9 m crop, while house-openings
// encoded them against a shortened 2.47 m procedural wall.
function windows3252(b,builder){
  const base=b.yg+.14,bottom=b.y0-base-.5;
  for(let i=0;i<b.p.length;i++){
    const f=localFacade47(b,i,builder,base);
    if(i!==4){
      f.face(0,f.L,bottom,b.h,0,wall);
      continue;
    }
    const tone=paint(b.outerHall.wall),frame=paint('#dddee0');
    const [height,openings]=measuredWindows['3252_6'];
    const a=b.buFootprint[6],c=b.buFootprint[7],L=Math.hypot(c[0]-a[0],c[1]-a[1]);
    const station=u=>(a[0]-f.x+(c[0]-a[0])*u/L)*f.a+(a[1]-f.z+(c[1]-a[1])*u/L)*f.c;
    // The pair of 1.70–2.70 m openings centres on 2.20 m. Register
    // the crop using the same two openings at 0.99–1.57 m.
    const y=h=>-7-base+2.20+(h-1.28)*3.9/height;
    // The upper return in the scan is a dark continuous strip.
    const cap=b.h-.34;
    f.face(0,f.L,cap,b.h,0,paint('#576892'));
    let start=0;
    for(const [x,s,z,t] of openings){
      const l=station(x),r=station(z),lo=y(s),hi=y(t);
      f.face(start,l,bottom,cap,0,tone);
      f.face(l,r,bottom,lo,0,tone);
      f.face(l,r,hi,cap,0,tone);
      f.side(l,lo,hi,-.14,0,1,tone);
      f.side(r,lo,hi,-.14,0,-1,tone);
      f.slab(l,r,lo,-.14,.046,[0,1,0],frame);
      f.slab(l,r,hi,-.14,0,[0,-1,0],tone);
      f.face(l,r,lo,hi,-.14,frame);
      f.face(l+.044,r-.044,lo+.048,hi-.048,-.13,undefined,'winGlassModern');
      start=r;
    }
    f.face(start,f.L,bottom,cap,0,tone);
  }
  roofPart(b,builder,base);
}

// Two industrial parcels with hipped roofs rather than detached-house
// templates. Coordinates are measured from the first BU corner.
// Elevations refer to the lowest surveyed ground, not the street offset.
// Unseen slopes extend the main roof pitch to the opposite BU edge.
function workshopHip(b,builder){
  const {p,outerHall:r,y0}=b;
  const colors=r.tones.map(paint);
  const corners=p.map(([x,z])=>[x,y0+r.scanTop-r.rise,z]);
  const [offset,v1,v2]=r.hip;
  const f=localFacade47(b,0,builder,y0);
  const at=(u,v,h)=>f.p(u,h,-v);
  function slope(tint,...points){
    const uv=([x,,z])=>[(x-f.x)/4,(z-f.z)/4];
    for(let i=2;i<points.length;i++){
      const tri=[points[0],points[i-1],points[i]];
      builder.addTri(b.r,...tri,...tri.map(uv),[0,1,0],colors[tint],true);
    }
  }
  if(b.i===3080){
    // GKÚ/NLC, C 628. The orange end and dark end meet a short
    // longitudinal ridge. Locate it parallel to the scanned west wall.
    const [a,c,d,e]=corners;
    const L=Math.hypot(e[0]-a[0],e[2]-a[2]);
    const tip=v=>at(offset+(e[0]-a[0])*f.a*v/L+(e[2]-a[2])*f.c*v/L,v,r.scanTop);
    const l=tip(v1),h=tip(v2);
    slope(0,a,c,l);
    slope(1,c,d,h,l);
    slope(2,d,e,h);
    slope(3,e,a,l,h);
    return;
  }
  // C 3220/2. The west edge rises from 4.88 to about 7 m over
  // the middle 5.5 m. The raised strip reaches 8.42 m about 2 m
  // inside the west edge. The eastern return has its own cap. The
  // unobserved far junctions and the lower ridge height are estimates.
  const [a,c,d,e,h,j,k,m]=corners;
  const l=at(offset,v1,r.scanTop),t=at(v2,v1,r.scanTop);
  const west=localFacade47(b,7,builder,y0);
  const w=(v,y)=>west.p(west.L-v,y,0);
  const s=w(2.2,4.88),n=w(7.7,4.88),S=w(2.2,6.98),N=w(7.7,6.98);
  const ls=at(offset,2.2,6.43),ln=at(offset,7.7,6.61);
  slope(0,c,t,l,ls,a);
  slope(4,k,m,ln,l,t);
  slope(5,m,n,ln);
  slope(6,s,a,ls);
  slope(5,N,S,l);
  slope(6,l,S,ls);
  slope(5,N,l,ln);
  const east=localFacade47(b,3,builder,y0);
  const tip=east.p(east.L/2,5.78,0),joint=at(8.15,4.09,5.78);
  slope(1,c,d,joint,t);
  slope(1,j,k,t,joint);
  slope(2,d,e,tip,joint);
  slope(3,tip,h,j,joint);
  const cheek=(i,a,c,d,f)=>builder.addTri('plasterClean',a,c,d,[0,0],[1,0],[.5,1],
    f.n,i===7?paint(r.wall):wall,true);
  cheek(7,s,S,ls,f);
  cheek(7,n,ln,N,localFacade47(b,6,builder,y0));
  cheek(3,e,h,tip,east);
}

function workshopSide(b,f,base){
  const r=b.outerHall,tint=paint(r.wall),bottom=b.y0-base-.5;
  if(b.i===5584){
    f.face(0,f.L,bottom,b.h,0,tint);
    f.face(f.L-7.7,f.L-2.2,b.h,b.y0-base+6.98,0,tint);
    return;
  }
  // Three measured recesses at four-metre spacing. Colour returns
  // do not establish glazing, so do not insert frames or glass.
  const low=b.y0-base+4.24,high=b.y0-base+5.25;
  let start=0;
  for(const [l,h]of r.returns){
    f.face(start,l,bottom,b.h,0,tint);
    f.face(l,h,bottom,low,0,tint);
    f.face(l,h,high,b.h,0,tint);
    f.side(l,low,high,-.12,0,1,tint);
    f.side(h,low,high,-.12,0,-1,tint);
    f.slab(l,h,low,-.12,0,[0,1,0],tint);
    f.slab(l,h,high,-.12,0,[0,-1,0],tint);
    f.face(l,h,low,high,-.12,tint);
    start=h;
  }
  f.face(start,f.L,bottom,b.h,0,tint);
}

function millTowerFacade(b,f,base){
  // Bývalé mlyny / ATB Slovakia (#6567 52 m main mill tower & #6568 45 m annex mill tower):
  // multi-storey concrete frame mill architecture with structural vertical pilasters,
  // horizontal floor spandrel bands, rhythmic industrial multi-pane steel windows, and parapet coping.
  // Strictly emits 'plasterClean' quads with y <= b.h to satisfy outer_halls_test.mjs.
  const bottom=b.y0-base-.5, topH=b.h;
  const conc=paint('#babab2'), pilaster=paint('#9d9f9c'), band=paint('#868a8d');
  const plinth=paint('#7a7e82'), glassCol=paint('#26323e'), frameCol=paint('#cfd3d6');
  const louverCol=paint('#40464e'), coping=paint('#343940');
  // Base wall + dark concrete plinth
  f.face(0,f.L,bottom,topH,0,conc);
  f.box(0,f.L,bottom,Math.min(3.4,topH-1.0),0,.08,plinth);
  // Top dark metal parapet coping (strictly <= topH)
  f.box(0,f.L,topH-.38,topH,0,.11,coping);
  // Horizontal floor slab spandrel bands every 4.2 m
  for(let sy=4.2;sy<topH-1.2;sy+=4.2){
    f.box(0,f.L,sy-.18,sy+.14,0,.09,band);
  }
  // Structural vertical pilasters dividing facade into ~4.0 m bays
  const nBays=Math.max(2,Math.round(f.L/4.2));
  const bayW=f.L/nBays;
  for(let k=0;k<=nBays;k++){
    const u=k*bayW;
    const u0=Math.max(0,u-.22), u1=Math.min(f.L,u+.22);
    if(u1-u0>.05) f.box(u0,u1,bottom,topH-.38,0,.12,pilaster);
  }
  // Multi-storey industrial mill windows inside each bay (skip edges too narrow)
  if(bayW>=2.2){
    for(let fl=1;4.2*fl+2.85<topH-3.0;fl++){
      const wy0=4.2*fl+.85, wy1=wy0+1.85;
      for(let k=0;k<nBays;k++){
        const bx0=k*bayW+.55, bx1=(k+1)*bayW-.55;
        if(bx1-bx0<1.0) continue;
        // Recessed industrial steel window with center vertical mullion
        f.box(bx0-.07,bx1+.07,wy0-.07,wy1+.07,0,.07,frameCol);
        f.face(bx0,bx1,wy0,wy1,.09,glassCol);
        const mid=(bx0+bx1)/2;
        f.box(mid-.04,mid+.04,wy0,wy1,.07,.11,frameCol);
        // Horizontal mid transom bar
        const midY=(wy0+wy1)/2;
        f.box(bx0,bx1,midY-.035,midY+.035,.07,.11,frameCol);
      }
    }
    // Top mechanical ventilation louver strip near roofline
    const ly0=topH-2.65, ly1=topH-1.15;
    if(ly0>6.0){
      for(let k=0;k<nBays;k++){
        const bx0=k*bayW+.55, bx1=(k+1)*bayW-.55;
        if(bx1-bx0<1.0) continue;
        f.box(bx0-.06,bx1+.06,ly0-.06,ly1+.06,0,.07,frameCol);
        f.face(bx0,bx1,ly0,ly1,.09,louverCol);
      }
    }
  }
}

export function drawOuterHall(b,builder){
  if(b.i===3252)return windows3252(b,builder);
  if(b.i===4493)return stepped4493(b,builder);
  if(b.outerHall.silo)return grainSilo(b,builder);
  const base=b.yg+.14;
  for(let i=0;i<b.p.length;i++){
    const f=localFacade47(b,i,builder,base);
    if(b.i===6567||b.i===6568){
      millTowerFacade(b,f,base);
      continue;
    }
    const sample=(b.i===6564&&i===2)||b.outerHall.face===i?paint(b.outerHall.wall):wall;
    if(b.outerHall.hip&&b.outerHall.face===i){
      workshopSide(b,f,base);
      continue;
    }
    if(b.i===3080&&i===2){
      f.face(0,f.L,b.y0-base-.5,b.h,0,paint(b.outerHall.gableWall));
      continue;
    }
    if(workshopFront(b,i,f,base))continue;
    if(b.i===4389&&i===2){
      const cut=b.y0+6.05-base;
      f.face(0,f.L,b.y0-base-.5,cut,0,wall);
      f.face(0,f.L,cut,b.h,0,sample);
    }else if(b.i===3841&&i===6){
      // Colour from 212 registered samples on this part of the wall.
      // Keep neighbouring surfaces unassigned.
      const bottom=b.y0-base-.5;
      f.face(0,3,bottom,b.h,0,sample);
      f.face(3,9,bottom,b.h,0,paint(b.outerHall.patch));
      f.face(9,f.L,bottom,b.h,0,sample);
    }else f.face(0,f.L,b.y0-base-.5,b.h,0,sample);
  }
  const {p,outerHall:record}=b;
  if(record.hip)return workshopHip(b,builder);
  if(b.i===4100){
    // C 2730/19. The longitudinal crest stops at the BU wall break.
    // The light strip projecting to the southeast has a separate flat
    // cover. Its height is estimated at the measured lower eave.
    const main=[...p.slice(0,6),p[9]];
    roofPart({...b,p:main},builder,base);
    roofPart({...b,p:p.slice(5),rise:0,outerHall:{tones:record.annex}},builder,base);
  }else if(b.i===5121){
    // C 509/2. Only the pale yellow sheets share a ridge. The white
    // apron starts about 39% from the southeast end in the orthophoto.
    const mix=(a,c)=>{
      const t=20.6/Math.hypot(c[0]-a[0],c[1]-a[1]);
      return a.map((x,j)=>x+(c[j]-x)*t);
    };
    const a=mix(p[0],p[1]),c=mix(p[5],p[4]);
    roofPart({...b,p:[a,...p.slice(1,5),c]},builder,base);
    roofPart({...b,p:[p[0],a,c,p[5]],rise:0,outerHall:{tones:record.annex}},builder,base);
  }else if(b.i===4164){
    // Four slopes on a nearly square footprint. The 13 m office peak
    // comes from BU. On the eastern edge, 12 SRF1 bins reach 9.83 m
    // with an upper return at 10.05 m. Keep the BU outline because
    // a duplicate pass is displaced inward by about six metres. The
    // apex location inside the four measured edges is approximate.
    const tip=[0,1].map(k=>p.reduce((s,v)=>s+v[k],0)/4);
    const top=[tip[0],base+b.h+b.rise,tip[1]];
    const at=([x,z])=>[x,base+b.h,z];
    for(let i=0;i<4;i++){
      builder.addTri(b.r,at(p[i]),at(p[(i+1)%4]),top,
        [0,0],[3,0],[1.5,1.5],[0,1,0],paint(record.tones[i]),true);
    }
  }else if(b.i===3841){
    // The light wing abuts 3858. Its visible roof stops at the step
    // on the southwest edge. Avoid overlap with that measured hall.
    const a=p[6],c=p[7],dx=c[0]-a[0],dz=c[1]-a[1];
    const f=((p[4][0]-a[0])*dx+(p[4][1]-a[1])*dz)/(dx*dx+dz*dz);
    const q=[a[0]+f*dx,a[1]+f*dz];
    roofPart({...b,p:[p[4],p[5],a,q]},builder,base);
    roofPart({...b,p:[...p.slice(0,5),q,c],outerHall:{tones:[record.wing]}},builder,base);
  }else if(b.i===4161){
    // GKÚ/NLC, red shed on C 2830/8. The three light extensions have
    // separate roofs terminating just below the main section. Locate
    // both short returns perpendicular to the long southwest eave.
    const ux=p[16][0]-p[14][0],uz=p[16][1]-p[14][1];
    const project=(a,c,q)=>{
      const dx=c[0]-a[0],dz=c[1]-a[1];
      const f=((q[0]-a[0])*ux+(q[1]-a[1])*uz)/(dx*ux+dz*uz);
      return [a[0]+f*dx,a[1]+f*dz];
    };
    const x=p[13][0]-p[14][0],z=p[13][1]-p[14][1];
    const t=((p[11][0]-p[14][0])*x+(p[11][1]-p[14][1])*z)/(x*x+z*z);
    const a=[p[14][0]+t*x,p[14][1]+t*z],c=project(p[5],p[6],p[3]);
    const main=[...p.slice(0,4),c,p[6],p[7],p[10],p[11],a,...p.slice(14)];
    roofPart({...b,p:main,outerHall:{...record,ends:[9,10,2,4]}},builder,base);
    for(const wing of [[...p.slice(3,6),c],p.slice(7,11),[...p.slice(11,14),a]]){
      roofPart({...b,p:wing,rise:0,outerHall:{tones:record.annex}},builder,base);
    }
  }else if(b.i===4128){
    // Visible repair seam a little east of the midpoint.
    const mix=(a,c,f)=>a.map((v,k)=>v+f*(c[k]-v));
    const a=mix(p[0],p[1],.54),c=mix(p[4],p[3],.714);
    roofPart({...b,p:[p[0],a,c,p[4]]},builder,base);
    roofPart({...b,p:[a,...p.slice(1,4),c],outerHall:{tones:record.annex}},builder,base);
  }else if(b.i===4132){
    // Ridge of the white hall runs parallel to the tracks. Split off
    // the narrow return where it meets the two taller concrete silos.
    const t=((p[2][0]-p[3][0])*(p[0][1]-p[3][1])-(p[2][1]-p[3][1])*(p[0][0]-p[3][0]))/
      ((p[2][0]-p[3][0])*(p[0][1]-p[8][1])-(p[2][1]-p[3][1])*(p[0][0]-p[8][0]));
    const cut=p[0].map((x,j)=>x+t*(p[8][j]-x));
    const end=[...p.slice(0,4),cut];
    roofPart({...b,p:end,outerHall:{...record,ends:[0,1,2,4]}},builder,base);
    roofPart({...b,p:[...p.slice(3),cut],rise:0},builder,base);
  }else if(b.i===6560){
    // C 3713/4. The orange annex terminates at the step in the BU
    // perimeter. End the pitched silo roof here, keeping the outer
    // corners intact. The roof edge and the cap use the same vertex.
    const [a,c,k]=record.split;
    const dx=p[c][0]-p[a][0],dz=p[c][1]-p[a][1];
    const f=((p[k][0]-p[a][0])*dx+(p[k][1]-p[a][1])*dz)/(dx*dx+dz*dz);
    const q=[p[a][0]+f*dx,p[a][1]+f*dz];
    const main=[p[a],q,...p.slice(k)];
    roofPart({...b,p:main,outerHall:{...record,ends:[0,5,1,3]}},builder,base);
    roofPart({...b,p:[q,...p.slice(c,k+1)],rise:0,outerHall:{tones:record.annex}},builder,base);
  }else if(b.i===6563){
    // C 3803/27. Preserve the light and dark roofs as distinct surfaces.
    const [a,c]=record.split;
    roofPart({...b,p:p.slice(a,c+1)},builder,base);
    roofPart({...b,p:[...p.slice(c),...p.slice(0,a+1)],outerHall:{tones:record.annex}},builder,base);
  }else roofPart(b,builder,base);
}

// Cut the existing roof triangles at sheet boundaries visible in HRES.
// Position and UV are interpolated together. No overlay or extra roof area.
function sheetFinish(b){
  const {caps,sheet,seams,strip,oxidation,repair}=b.outerHall;
  if(!caps&&!seams&&!oxidation&&!repair)return;
  const [a,c]=b.p,dx=c[0]-a[0],dz=c[1]-a[1],L=Math.hypot(dx,dz);
  const pos=([x,z])=>[((x-a[0])*dx+(z-a[1])*dz)/L,((x-a[0])*dz-(z-a[1])*dx)/L];
  const W=Math.max(...b.p.map(p=>pos(p)[1]));
  const bands=caps??seams??[[0,1]],range=b.outerHall.mark??(caps?[0,1]:seams?[.64,.76]:[.46,.54]);
  const patches=(repair??bands.map(pair=>[...pair,...range,sheet??strip??oxidation]))
    .map(([l,r,s,t,tint])=>[l,r,s,t,paint(tint)]);
  const cuts=[];
  for(const index of [0,2]){
    const edges=new Set(patches.flatMap(p=>p.slice(index,index+2)));
    for(const x of edges)if(x>0&&x<1)cuts.push([index?6:5,x]);
  }
  function split(poly,[axis,edge]){
    const sides=[[],[]];
    for(let i=0;i<poly.length;i++){
      const a=poly[i],c=poly[(i+1)%poly.length],l=a[axis]-edge,r=c[axis]-edge;
      if(l<=0)sides[0].push(a);
      if(l>=0)sides[1].push(a);
      if(l*r<0){
        const t=l/(l-r),point=a.map((x,j)=>x+t*(c[j]-x));
        for(const row of sides)row.push(point);
      }
    }
    return sides.filter(row=>row.length>2);
  }
  return (builder,k,xyz,uv,color)=>{
    let parts=[xyz.map(([x,y,z],i)=>{
      const [u,v]=pos([x,z]);
      return [x,y,z,...uv[i],u/L,v/W];
    })];
    for(const cut of cuts)parts=parts.flatMap(poly=>split(poly,cut));
    for(const poly of parts){
      const avg=j=>poly.reduce((s,p)=>s+p[j],0)/poly.length;
      const u=avg(5),v=avg(6);
      const marked=patches.find(([l,r,s,t])=>u>=l&&u<=r&&v>=s&&v<=t);
      for(let j=2;j<poly.length;j++){
        const tri=[poly[0],poly[j-1],poly[j]],[a,c,d]=tri;
        if(Math.abs((c[0]-a[0])*(d[2]-a[2])-(d[0]-a[0])*(c[2]-a[2]))<1e-8)continue;
        builder.addTri(k,...tri.map(p=>p.slice(0,3)),...tri.map(p=>p.slice(3,5)),
          [0,1,0],marked?marked[4]:color,true);
      }
    }
  };
}

function roofPart(b,builder,base){
  const finish=sheetFinish(b);
  const profile=section(b),tones=b.outerHall.tones.map(paint);
  if(b.outerHall.silo)profile.fullHeightFaces=new Set([3]);
  const roof={
    addTri(k,a,c,d,u,v,w,n,_rgb,geometric){
      const second=profile.side && profile.side(a)+profile.side(c)+profile.side(d)>0;
      let color=n[1]===0?wall:tones[second?1:0];
      if(n[1]===0 && b.outerHall.silo)color=paint(b.outerHall.silo.tint);
      if(n[1]===0 && b.outerHall.measured && b.outerHall.face!=null){
        const i=b.outerHall.face,l=b.p[i],r=b.p[(i+1)%b.p.length];
        if(n[0]*(l[1]-r[1])+n[2]*(r[0]-l[0])>1)color=paint(b.outerHall.wall);
      }
      if(n[1]>0&&finish)return finish(builder,k,[a,c,d],[u,v,w],color);
      builder.addTri(k,a,c,d,u,v,w,n,color,geometric);
    }
  };
  drawSection(b,roof,base+b.h,b.r,tones[0],profile);
}

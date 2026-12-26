import {CanvasTexture, Color, MeshStandardMaterial, SRGBColorSpace} from 'three';
import {perforatedWall} from './facadePlan.js';
import {retailTrim} from './retailSurvey.js';
import {drawSection} from './industrialRoofs.js';
import {sheetRgb53} from './facades53.js';

// U is measured from the first vertex of the wall in the source model.
// Y is relative to b.yg + .14. All offsets are in metres, including signs.
// Sources: local colour SRF1 returns and rectified frames by building_edge.
const paint = hex=>new Color('#'+hex).toArray();
const steel=paint('969ca1'),slate=paint('414951'),white=paint('edece7'),red=paint('c5342b');
// v53: the profiled sheet pictured on 4077_26 and 4077_30 (facades53.json).
const sheet53=sheetRgb53(4077);
const yellow=paint('efe04f'),ash=paint('d5d4ce'),sand=paint('ddbd9a');
const up=[0,1,0],down=[0,-1,0];
function frame(b,i){
  const [x,z]=b.p[i],[u,v]=b.p[(i+1)%b.p.length],L=Math.hypot(u-x,v-z);
  const a=(u-x)/L,c=(v-z)/L;
  return {x,z,L,a,c,n:[-c,0,a],at:(s,d)=>[x+a*s-c*d,z+c*s+a*d]};
}

// Section 934_20. Three rows of returns in plan: fascia at v=0,
// piers near -1.35 and a solid back at -4.85. Only the area below the
// soffit is free. Never punch a passage through to the opposite street.
const dock={left:2.8,right:26.3,back:-4.85,top:3.72,piers:[8.7,14.7,20.7]};
export function retailCollider47(b,grid){
  if(b.i!==934||b.c!=='commercial'||b.h<=dock.top||!b.p[21])return false;
  const {at,L}=frame(b,20),{left,right,back,top,piers}=dock;
  if(L<right+.1)return false;
  const cut=[at(left,0),at(left,back),at(right,back),at(right,0)];
  grid.addPolygon([...b.p.slice(0,21),...cut,...b.p.slice(21)]);
  grid.addCeiling?.(cut,b.yg+.14+top);
  for(const u of piers)grid.addPolygon([at(u-.44,-1.28),at(u+.44,-1.28),at(u+.44,-2.16),at(u-.44,-2.16)]);
  return true;
}

export function localFacade47(b,i,builder,base){
  const f=frame(b,i),{at,a,c,n}=f;
  const p=(u,y,v)=>{const [x,z]=at(u,v);return [x,base+y,z];};
  const face=(l,r,s,t,d,col,material='plasterClean')=>
    builder.addQuad(material,p(l,s,d),p(r,s,d),p(r,t,d),p(l,t,d),[0,0],[1,0],[1,1],[0,1],n,col);
  const side=(u,s,t,d,e,dir,col)=>builder.addQuad('plasterClean',p(u,s,d),p(u,s,e),p(u,t,e),p(u,t,d),
    [0,0],[1,0],[1,1],[0,1],[dir*a,0,dir*c],col);
  const slab=(l,r,y,d,e,N,col,mat='plasterClean')=>builder.addQuad(mat,p(l,y,d),p(r,y,d),p(r,y,e),p(l,y,e),
    [0,0],[(r-l)/3,0],[(r-l)/3,Math.abs(d-e)/3],[0,Math.abs(d-e)/3],N,col);
  function box(l,r,s,t,d,e,col){
    face(l,r,s,t,e,col);
    builder.addQuad('plasterClean',p(l,s,d),p(l,t,d),p(r,t,d),p(r,s,d),
      [0,0],[0,1],[1,1],[1,0],n.map(v=>-v),col);
    side(l,s,t,d,e,-1,col);side(r,s,t,d,e,1,col);
    slab(l,r,s,d,e,down,col);slab(l,r,t,d,e,up,col);
  }
  return {...f,builder,p,face,side,slab,box};
}

function drawDock(f){
  const {left:l,right:r,back:d,top:t,piers}=dock;
  f.face(l,r,-3,t,d,steel);
  f.side(l,-3,t,0,d,1,ash);f.side(r,-3,t,0,d,-1,ash);
  f.slab(l,r,t,d,0,down,undefined,'roofSoffit');
  for(const u of piers)f.box(u-.44,u+.44,-3,t,-2.16,-1.28,ash);
  // Terrain is continuous under this building. Do not put an extra
  // collision surface or a raised floor at the mouth of the bays.
}

// [left,right,sill,head,kind]. A null sill follows the terrain under a door.
// Only the 934 recess is traversable. The sectional gates here are shut.
const gate=(l,r,t)=>[l,r,null,t,'gate'];
const door=(x,w,t)=>[x-w/2,x+w/2,null,t,'door'];
const shop=(l,r,t)=>[l,r,null,t,'shop'];
const panes=(xs,w,b,t)=>xs.map(x=>[x-w/2,x+w/2,b,t]);
const run=(l,r,count,b,t)=>Array.from({length:count},(_,i)=>[l+i*(r-l)/count+.05,l+(i+1)*(r-l)/count-.05,b,t]);
const sheds=[14.21,30.73,47.2,74.62,102.3];
const walls={
  '934_4':[ash,[]],'934_5':[ash,[]],'934_9':[ash,[]],'934_13':[ash,[]],
  '934_20':[ash,[]],
  '1225_1':[ash,[shop(7.88,9.57,2.95),shop(10.43,12.08,2.95)]],
  '1225_2':[ash,[shop(.9,3.17,2.75)]],
  '1225_4':[ash,[[4.78,5.65,.5,2.1],...panes([6.94,8.53,9.63,10.69],.53,1.46,2.13)]],
  '1225_5':[ash,[shop(.15,2.6,2.63),...panes([4,5.48,6.98,8.49],.48,1.45,2.11),[9.76,10.51,.72,2.08]]],
  '1861_2':[paint('bf5733'),[[.58,1.92,.55,2.24],[4.26,6.19,.55,2.24]]],
  '1861_3':[ash,[shop(.19,1.58,2.56)]],
  '1861_4':[paint('bf5733'),[[1.04,1.58,1.72,2.26]]],
  '1862_1':[sand,[shop(.54,1.62,2.41),[3.63,4.53,.81,2.34]]],
  '1862_2':[sand,[shop(1.37,2.41,2.48)]],
  '1862_4':[sand,[shop(1.44,2.33,2.48)]],
  '1862_5':[sand,[[.8,1.74,.56,2.23],door(2.46,.75,2.19),[3.28,3.86,1.52,2.23],[4.26,4.83,1.52,2.23]]],
  '2075_3':[red,[...panes([37.28,40.86],1.9,5.35,6.84),...panes([46.32,48.55,50.35,52.4,54.45],1.02,5.35,6.84),
    shop(23.34,28.22,3.4),shop(28.48,33.21,3.4),gate(50.02,53.11,3.21)]],
  // SRF1 2075_6 has one red service door at u=33.90–36.05 m, then
  // a shallow blue-grey vent above it. No shopfront at this end.
  '2075_6':[paint('c1c6ce'),[[33.90,36.05,null,3.13,'exit'],[33.90,36.05,3.59,5.08,'vent']]],
  '3051_7':[ash,[...sheds.map(x=>door(x,1.4,2.75)),...panes([18.58,28.96,34.65,41.65,70.56],1.2,1.2,2.8)]],
  '4056_0':[ash,[shop(.45,2.55,3.62),shop(2.70,5.18,3.62),shop(5.35,7.28,3.62),shop(7.45,9.60,3.62)]],
  '4056_2':[ash,[...panes([.53,1.34,2.95,4.07,5.15,8.05,9.23],.68,2.97,3.59),door(6.6,1.06,3.6)]],
  '4056_3':[ash,[...panes([1.25,2.24,3.22],.68,2.94,3.62),shop(4.21,5.07,3.47),shop(5.38,8.95,3.47),shop(9.08,12.62,3.47)]],
  '4165_2':[white,[shop(7.23,9.63,2.91),shop(10.24,12.51,2.91),shop(14.24,16.58,2.91),shop(19.52,21.32,2.91),
    shop(22.13,24.88,2.91),shop(25.71,27.56,2.91),shop(28.15,30.52,2.91),shop(31.37,33.48,2.91),shop(34.15,36.57,2.91)]],
  '4077_26':[sheet53,[door(3.1,1.73,2.72),door(5.52,1.15,2.72),door(8.67,1.85,2.72),door(11.9,1.08,2.72),door(14.63,1.72,2.72)]],
  '4077_30':[sheet53,[gate(5.13,7.8,4.05),gate(9.05,11.75,4.05)]],
  '4226_0':[yellow,[]],
  '4226_1':[yellow,[gate(1.17,6.05,2.55),gate(6.34,10.58,2.55)]],
  '4226_3':[yellow,[gate(.82,2.96,2.99),gate(3.21,5.63,2.99)]],
  '4227_0':[yellow,[gate(1.14,4.47,3.25),door(7.36,.86,2.15)]],
  '4227_1':[yellow,[[2.54,3.91,1.61,2.14],[7.51,7.98,1.61,2.14]]],
  '4227_2':[yellow,[door(2.38,.92,2.41),gate(4.1,6.96,3.05)]],
  '4227_3':[yellow,[]],
  '1278_0':[paint('e6dfd3'),[shop(1.8,6.2,2.95),shop(7.2,11.6,2.95),door(13.2,1.5,2.55)]],
  '1278_1':[paint('e6dfd3'),[]],
  '1278_2':[paint('e6dfd3'),[shop(2.2,7.2,2.95),shop(8.4,13.4,2.95),door(15.2,1.6,2.55),shop(17.2,22.2,2.95),shop(23.4,28.4,2.95)]],
  '1278_3':[paint('e6dfd3'),[shop(2.2,7.2,2.95),shop(8.4,13.4,2.95),shop(14.6,19.6,2.95),shop(20.8,23.8,2.95)]],
  '1278_4':[paint('e6dfd3'),[shop(2.2,7.2,2.95),shop(8.4,13.6,2.95),door(15.2,1.6,2.55),shop(17.4,23.2,2.95),shop(24.4,30.2,2.95)]],
  '2566_8':[paint('e6e2d8'),[
    door(1.5,1.4,2.65),
    ...panes([4.6,7.6,10.6,13.6,16.6,19.6,22.6,25.6,27.8],1.55,1.15,2.75),
    ...panes([1.6,4.6,7.6,10.6,13.6,16.6,19.6,22.6,25.6,27.8],1.55,5.05,6.7)]],   // v76: two storeys on 2566_0, no third row above the eaves
  // The mapped ring of 2566 ends at edge 8. The west party walls do
  // not provide sites for two additional shopfronts.
  '4235_0':[sand,[shop(.24,5.07,3.52),shop(5.42,8.77,3.52),shop(9.16,14.06,3.52)]]
};
export const retail47Faces=Object.keys(walls);

export function inset(f,{l,r,b:s,t,kind,revealDepth=.14,lights},id){
  if(id===2075 && (kind==='exit'||kind==='vent')){
    const depth=kind==='exit'?-.09:-.055;
    f.side(l,s,t,0,depth,1,slate);f.side(r,s,t,depth,0,-1,slate);
    f.slab(l,r,t,depth,0,down,slate);f.slab(l,r,s,0,depth,up,slate);
    f.face(l,r,s,t,depth,kind==='exit'?paint('c74924'):paint('889ab0'));
    return;
  }
  const reveal=paint('757778'),d=-revealDepth;
  f.side(l,s,t,d,0,1,reveal);f.side(r,s,t,d,0,-1,reveal);
  f.slab(l,r,t,d,0,down,reveal);f.slab(l,r,s,d,0,up,reveal);
  const trim=id===1861||id===1862?paint('564237'):white;
  f.face(l,r,s,t,d,kind==='door'&&id!==4227?steel:trim);
  if(kind==='gate'){
    const n=Math.max(4,Math.round((t-s)/.42)),step=(t-s)/n;
    for(let i=1;i<n;i++)f.face(l,r,s+step*i,s+step*i+.024,d+.01,steel);
    if(id===4227||id===4226)for(const [a,b] of run(l+.07,r-.07,3,1.1,1.57))
      f.face(a,b,1.1,1.57,d+.018,undefined,'winGlassModern');
  }else if(kind==='door'){
    const mid=r-l>1.55?(l+r)/2:r-.095;
    if(r-l>1.55)f.face(mid-.015,mid+.015,s,t,d+.015,slate);
    f.face(mid-.22,mid-.05,s+1,s+1.052,d+.03,slate);
  }else{
    const rows=kind==='shop'&&t-s>3?[s+.09,s+2.35,t-.09]:[s+.07,t-.07];
    const count=lights??Math.max(1,Math.round((r-l)/(kind==='shop'?1.13:1.55)));
    for(let j=1;j<rows.length;j++)for(const [a,b]of run(l+.025,r-.025,count))
      f.face(a,b,rows[j-1]+.026,rows[j]-.026,d+.016,undefined,kind==='shop'?'shopGlass':'winGlassModern');
  }
}

// Major fixed signs only, identified by both position on the SRF1 facade
// and legible text or a matching OSM POI. Omit temporary sales posters.
// Plain typesetting is intentional. A sign projecting above the parapet
// does not imply a corresponding increase in height of the whole shop.
const signs={
  '4223_0':[
    [.12,5.95,5.1,8.24,'856457','GATE'],[20.2,26.32,5.1,8.24,'201f22','CCC','dfb490'],
    [40.42,46.47,5.1,8.24,'205ca3','SPORTISIMO']],
  '4223_5':[
    [25.25,31.3,5.1,8.1,'1958aa','OKAY'],[38.65,44.8,5.1,8.1,'175cab','TEDi','ffdc23'],
    [52.25,58.25,5.1,8.1,'13b1ae','101']],
  '4076_3':[
    [11.2,19.41,5.62,8.57,'eeeeee','NAY','1e4b85'],[24,36.32,5.62,8.57,'204686','pepco'],
    [37.7,46.7,5.5,7.42,'eaeaea','DEICHMANN','14573d'],[54.4,58.67,5.5,7.42,'e8ac25','TAKKO','34271b'],
    [60.4,66.13,4.65,6.3,'217045','DRÁČIK','ffd964']],
  '4165_2':[[21.48,29.87,3.49,4.83,'f4d653','HECHT','b02028']],
  '4077_6':[[22.21,31.16,4.52,7.19,'eeeeee','TESCO','bf2537']],
  '4077_7':[[34,42.85,3.55,6.55,'eeeeee','TESCO','bf2537']],
  '4231_7':[[3.86,10.05,5.55,8.68,'af2039','Mountfield']],
  '4228_0':[[1.04,5.95,5.1,7.83,'67514e','Zoraya']],
  '3051_1':[[1,9,4.56,6.65,'c6ccd4','Spektrum','374971']],
  '3051_3':[[25.84,27.83,5.04,6.44,'eeeeee','W','b82039'],[42.4,44.4,5.04,6.44,'338b45','1. day'],
    [53.3,55.17,5.04,6.44,'daedd8','Dr. Max','27603b'],[58.7,60.8,5.04,6.44,'119998','101']],
  '3051_4':[[1.43,3.51,5.17,6.62,'213e70','JYSK'],[12.1,14.1,5.17,6.62,'eed447','SUPER ZOO','b22121'],
    [23.36,25.2,5.17,6.62,'eeeeee','TESCO','bf2537']],
  '3051_5':[[17.68,19.82,5.04,6.54,'21222b','Sinsay'],[56.34,58.2,5.04,6.54,'eeeaea','KiK','b31e2b'],
    [77.4,80.6,5.04,6.54,'eeeeee','ACTION','2a4788']],
  '4057_0':[[7.5,10.1,4.35,6.91,'1b488a','LIDL','ffdc37']],
  '4235_0':[[5,8.64,3.9,4.94,'355882','Christ']],
  // v53, crop 1407700_-14200_-4549: white F&F board on a dark panel that
  // runs 3.0–6.8 m along the wall, above the glazing. Sizes at 64 px/m.
  '4077_2':[[4.2,5.66,6.3,7.2,'f2f2f2','F&F','2b2b2e']]
};
export const fresh80Sign=[.07,1.61,3.31,3.82,'edcf7b','FRESH','841c1c'];
const labels=[...Object.values(signs).flat(),fresh80Sign];
const material='retailLetters47';
function letterAtlas(mats){
  if(!mats)return false;
  if(Object.hasOwn(mats,material))return !!mats[material]?.map;
  if(typeof document==='undefined')return false;
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=1024;
  const ctx=canvas.getContext?.('2d');
  if(!ctx)return false;
  ctx.textAlign='center';ctx.textBaseline='middle';
  labels.forEach(([l,r,s,t,bg,value,ink='ffffff'],j)=>{
    const x=(j%4)*512,y=(j>>2)*128;
    ctx.fillStyle='#'+bg;ctx.fillRect(x,y,512,128);
    ctx.save();ctx.translate(x+256,y+66);ctx.scale(4*(t-s)/(r-l),1);
    ctx.font='bold 84px Arial, sans-serif';ctx.fillStyle='#'+ink;
    ctx.fillText(value,0,0,113*(r-l)/(t-s));
    ctx.restore();
  });
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  mats[material]=new MeshStandardMaterial({map,roughness:.58});
  return true;
}
export function drawSign(f,board,mats){
  const [l,r,s,t,bg]=board;
  f.box(l,r,s,t,-.03,.185,paint(bg));
  if(!letterAtlas(mats))return;
  const j=labels.indexOf(board),u=(j%4)*.25,v=1-(j>>2)/8;
  const {p,n,builder}=f;
  builder.addQuad(material,p(l,s,.19),p(r,s,.19),p(r,t,.19),p(l,t,.19),
    [u+.002,v-.121],[u+.248,v-.121],[u+.248,v-.004],[u+.002,v-.004],n);
}

// Súpisné 1803. Photos 934_5 and 934_13 cover the short returns.
// Edges 4 and 9 use colour and distance profiles of pass 7 only. Keep the
// signs as measured colour fields. None of their legends is reliable here.
const marketBays=[
  [7.06,11.86,[8.08,9.20]],
  [12.4,17.87,[15.12]],
  [18.44,23.88,[21.2]],
  [24.42,29.88,[27.12]],
  [30.40,35.88,[33.04]],
  [36.42,41.19,[38.64,39.92]]
];
function marketFront(f,i,base,h,dem){
  const {builder,x,z,a,c,n,L}=f;
  const dark=paint('34323c'),metal=paint('93939d'),trim=paint('c5c6cf');
  const offsets={4:[.24,.25],5:[.25,.11],9:[.12,.14],13:[.02,.15]};
  const [over,setback]=offsets[i];
  const aperture=({l,r,b,t},front,d)=>{
    f.side(l,b,t,d,front,1,metal);f.side(r,b,t,d,front,-1,metal);
    f.slab(l,r,t,d,front,down,slate);f.slab(l,r,b,d,front,up,metal);
  };
  const top={l:.2,r:L-.2,b:5.74,t:7.5},step=3.76,glazing=over-setback;
  perforatedWall(builder,f.at(0,over),[a,c],n,L,base,step,h,[top],ash);
  f.side(0,step,h,0,over,-1,ash);f.side(L,step,h,0,over,1,ash);
  f.slab(0,L,h,0,over,up,steel);f.slab(0,L,step,0,over,down,slate);
  aperture(top,over,glazing);
  f.face(top.l,top.r,top.b,top.t,glazing,i===5?paint('6e7c91'):paint('707381'));
  // High contrast traces only. A complete upper grid is not resolved.
  const breaks={4:[1.84,3.12,4.4,11.44,24.4,26.48,30,31.28,36.4,46.32,47.76],
    5:[.56,4.24,5.04],9:[2.8,3.44,7.28,8.56,9.04,9.84,10.96,12.08,14.48,15.12,15.76,16.88,18],13:[2.32]};
  for(const u of breaks[i])f.face(u-.045,u+.045,top.b,top.t,glazing+.014,metal);

  if(i===4){
    // Six deep display recesses around five raised piers. The sill, glazing
    // and header have separate depths. The glazing stops below the header.
    const windows=marketBays.map(([l,r])=>({l,r,b:1.12,t:3.71}));
    const sides=[{l:.68,r:5.37,b:3.1,t:3.71},{l:42.64,r:47.44,b:3.1,t:3.71}];
    const main={l:7.06,r:41.19,b:-.5,t:3.71};
    perforatedWall(builder,[x,z],[a,c],n,L,base,-3,step,[main,...sides],ash);
    const piers=[-.22,-.24,-.255,-.115,-.13];
    f.side(main.l,main.b,main.t,-.26,0,1,metal);f.side(main.r,main.b,main.t,-.26,0,-1,metal);
    f.slab(main.l,main.r,main.b,-.26,0,up,metal);
    f.slab(main.l,main.r,main.t,-.26,0,down,slate);
    for(const s of sides){
      aperture(s,0,-.21);
      f.face(s.l,s.r,s.b,s.t,-.21,dark);
    }
    for(const [j,s] of windows.entries()){
      f.face(s.l,s.r,main.b,s.b,-.26,metal);
      aperture(s,-.26,-.59);
      if(j>0){
        const d=piers[j-1],prev=windows[j-1];
        f.face(prev.r,s.l,main.b,main.t,d,trim);
        f.side(prev.r,main.b,main.t,-.26,d,-1,trim);f.side(s.l,main.b,main.t,-.26,d,1,trim);
      }
      f.face(s.l,s.r,2.77,s.t,-.59,trim);
      f.face(s.l,s.r,s.b,2.77,-.59,undefined,'shopGlass');
      for(const u of marketBays[j][2])f.face(u-.054,u+.054,s.b,2.77,-.565,trim);
    }
  }else{
    const cells=[];
    const field=(l,r,b,t,d,col)=>{
      const s={l,r,b,t};
      cells.push(s);aperture(s,0,d);f.face(l,r,b,t,d,col);
    };
    if(i===5){
      field(1.76,3.12,.62,2.33,-.46,paint('4c4a59'));
      field(3.55,6.04,.62,2.33,-.24,paint('525061'));
      field(.67,L-.09,3.10,3.71,-.15,paint('373945'));
    }else if(i===9){
      const door={l:6.08,r:8.97,b:dem.surfaceAt(...f.at(7.5,0))-base-.03,t:2.44};
      cells.push(door);aperture(door,0,-.91);
      f.face(door.l,door.r,door.b,door.t,-.91,undefined,'shopGlass');
      field(6.7,8.78,2.53,3.09,-.04,paint('bc564f'));
      field(.12,L-.12,3.17,3.71,-.25,dark);
    }else{
      field(.09,L-.09,.56,2.85,-.41,paint('4b3e47'));
      field(.09,L-.09,3.02,3.71,-.12,dark);
    }
    perforatedWall(builder,[x,z],[a,c],n,L,base,-3,step,cells,ash);
  }
  return true;
}

// 4235_0. The central shop window in the generic wall was a door
// between two sidelights. Keep the existing recess and its top lights.
// The dark reflected line halfway up the large panes is not a mullion.
function glazedEntrance(f,{l,r,b,t}){
  const mid=(l+r)/2,left=mid-.525,right=mid+.525;
  const transom=2.49,d=-.14;
  for(const u of [l,r])f.side(u,b,t,d,0,u===l?1:-1,steel);
  f.slab(l,r,t,d,0,down,steel);
  for(const u of [l,left,right,r])f.box(u-.036,u+.036,b,t,d-.055,d+.035,white);
  for(const y of [b+.04,transom,t-.04])f.box(l,r,y-.04,y+.04,d-.055,d+.035,white);
  const post=[l,left,right,r];
  for(let j=0;j<3;j++){
    const a=post[j]+.033,c=post[j+1]-.033;
    f.face(a,c,transom+.037,t-.037,d,undefined,'shopGlass');
    if(j!==1)f.face(a,c,b+.075,transom-.037,d,undefined,'shopGlass');
    else{
      // The exact handle shape and hinge side are obscured.
      for(const u of [a,c-.06])f.box(u,u+.06,b+.08,transom-.04,d,d+.04,white);
      f.box(a,c,b+.08,b+.18,d,d+.04,white);
      f.box(a,c,transom-.16,transom-.04,d,d+.04,white);
      f.face(a+.06,c-.06,b+.18,transom-.16,d,undefined,'shopGlass');
    }
  }
}

// 4227_0 and 4227_2. Both ends have a coloured fascia over the gate.
// The photos do not resolve the lettering or prove a drive-through.
function washTrim(f,entry){
  const [l,r,y]=entry?[4.1,6.96,3.05]:[1.14,4.47,3.25];
  const fascia=paint('ad2933'),trim=paint('463c3d');
  f.box(l-.07,r+.07,y,y+.09,0,.14,trim);
  if(entry)f.box(l-.05,r+.05,y+.14,y+.46,0,.13,fascia);
  else{
    f.box(l+.15,r-.23,y+.14,y+.46,0,.08,fascia);
    f.box(.16,.91,1.94,2.77,0,.04,white);
    f.box(r+.23,r+.76,.98,1.88,0,.04,white);
  }
  const door=entry?2.38:7.36;
  f.box(door,door+(entry ? .92 : .86),entry?2.12:1.88,entry?2.37:2.12,-.14,-.121,slate);
}

// The signs alone, for a wall that halls79.js draws whole.
export function boards47(b,i,builder,base,mats){
  const boards=signs[b.i+'_'+i];
  if(!boards)return;
  const f=localFacade47(b,i,builder,base);
  for(const board of boards)drawSign(f,board,mats);
}

export function renderRetail47(b,i,builder,base,dem,mats){
  const key=b.i+'_'+i;
  if((b.f?.[i]&1)&&key!=='4056_0')return false;
  const boards=signs[key],plan=walls[key];
  if(!boards&&!plan)return false;
  const f=localFacade47(b,i,builder,base),{x,z,a,c,n,L}=f;
  if(b.i===934&&i!==20&&b.p.length===24&&b.h>7.55)return marketFront(f,i,base,b.h,dem);
  // v53: the dark panel behind the F&F board, as far down as crop
  // 1407700_-14200_-4549 shows it.
  if(key==='4077_2')f.box(3,6.8,6.1,8.1,-.03,.06,paint('2f3136'));
  if(boards)for(const board of boards)drawSign(f,board,mats);
  // A sign above already surveyed glazing is additive, not a second wall.
  if(!plan)return false;
  const [color,holes]=plan;
  const cells=holes
    .filter(([l,r])=>l>=0.05 && r<=L-0.05 && r>l+0.15)
    .map(([l,r,s,t,kind])=>{
      const ground=dem.surfaceAt(...f.at((l+r)/2,0))-base;
      return {l,r,b:s??ground-.04,t,kind};
    });
  const recess=key==='934_20'&&b.h>dock.top&&L>dock.right+.1;
  perforatedWall(builder,[x,z],[a,c],n,L,base,-3,b.h,cells,color,color===sheet53?'sheet53':undefined,undefined,
    recess?[dock.left,dock.right,dock.top]:null);
  if(recess)drawDock(f);
  for(const cell of cells){
    if(key==='4235_0'&&cell===cells[1])glazedEntrance(f,cell);
    else inset(f,cell,b.i);
  }
  if(key==='4227_0'||key==='4227_2')washTrim(f,key==='4227_2');
  if(key==='2075_6'){
    f.face(0,33.90,-.5,1.14,.005,slate);
    f.face(36.05,L,-.5,1.14,.005,slate);
  }
  if(key==='2075_3'){
    retailTrim(builder,b,i,[x,z],[a,c],n,L,base);
    f.box(47.48,55.33,4.42,4.89,0,1.52,slate);
  }
  if(key==='3051_7')for(const u of sheds)f.box(u-2.95,u+2.95,4.2,4.6,0,1.65,slate);
  if(key==='4077_26'){
    // Five steel doors including the double door visible in the shadow
    // at the far left of the 4077_26 camera frame.
    for(const u of [4.57,12.88])f.box(u-.29,u+.29,3.52,3.66,0,.19,white);
    for(const u of [8.68,16.78]){
      const y=u<10?3.16:.51;
      f.face(u-.43,u+.43,y,y+.78,.018,slate);
      for(let j=1;j<7;j++)f.face(u-.43,u+.43,y+j*.11,y+j*.11+.044,.035,steel);
    }
    f.box(0,L,5.28,5.36,0,.085,steel);
  }
  if(key==='4165_2'){
    // Blue and red reveals form distinct groups under the twin ridges.
    for(const [lo,hi,start,end,c] of [[6.62,17.26,0,3,paint('1159a3')],[21.4,L,4,9,paint('c6213b')]]){
      let edge=lo;
      for(const {l,r} of cells.slice(start,end)){
        f.face(edge,l,-.45,2.91,.013,c);
        edge=r;
      }
      f.face(edge,hi,-.45,2.91,.013,c);
      f.face(lo,hi,2.91,3.45,.013,c);
    }
  }
  if(key==='4077_30')f.box(4.62,12.08,4.45,4.74,0,1.39,slate);
  if(b.i===4227||b.i===4226)f.face(0,L,b.h-.52,b.h-.05,.018,red);
  if(key==='4056_0')f.face(.35,9.70,3.68,3.96,.018,yellow);
  if(b.i===1278){
    f.face(0,L,3.58,4.05,.02,red);
    f.face(0,L,-.45,.52,.015,slate);
  }
  if(b.i===2566){
    f.face(0,L,3.62,4.35,.018,paint('6da8d4'));
    f.face(0,L,-.45,.55,.015,slate);
  }
  if(key==='4235_0'){
    f.face(0,L,3.77,4.15,.016,red);
    f.face(0,L,4.15,4.56,.016,yellow);
    f.face(0,L,4.56,4.96,.016,paint('428552'));
  }
  return true;
}

const sections={
  1861:{angle:132.709,points:[[0,5.91],[1.48,7.24],[11.3,4.45]]},
  1862:{angle:-47.231,points:[[0,5.94],[8,3.58]]}
};
const profiles={1225:[4.65,6.76],1861:[4.45,7.24],1862:[3.58,5.94],4057:[4.83,9.16],4165:[4.1,7.83]};
export function prepareRetail47(models){
  for(const b of models){
    const s=profiles[b.i];
    if(!s||b.zbgis||b.square||b.ho?.length||b.surveyedComplex)continue;
    b.h=s[0];b.surveyRidge=s[1];b.rise=+(s[1]-s[0]).toFixed(2);
    b.estimate={source:'scan',h:b.h};
    b.calibrated=false;
    b.rf={m:'flat'};b.r=b.i===4165?'roofSlate':'roofTerra';
    b.retail47=true;
  }
}
function tile(builder,key,rgb,a,b,c){
  const uv=([x,,z])=>[x/3.5,z/3.5];
  builder.addTri(key,a,b,c,uv(a),uv(b),uv(c),up,rgb,true);
}

// The two gables on 4057_9 and 4057_0 have different ridges. Cut out
// the valleys in the dominant slope before adding the lower cross gable.
function crossed(b,builder,base,key,rgb){
  const p=b.p,f=frame(b,9);
  const u=(p[2][0]-f.x)*f.a+(p[2][1]-f.z)*f.c;
  const v=(p[2][1]-f.z)*f.a-(p[2][0]-f.x)*f.c;
  const q=f.at(u,0),h=f.at(u-(u-12.98)*(7.41-b.h)/(9.16-b.h),v*.5);
  const main=[...p.slice(2),q,h];
  const draw={addTri(k,...args){
    // Only the two coplanar valley seams are internal. All other gable
    // triangles retain the material of the observed blue-grey cladding.
    if(k==='plasterClean'){
      if(args.slice(0,3).some(([x,,z])=>Math.hypot(x-h[0],z-h[1])<1e-6))return;
      args[7]=paint('566b80');
    }
    builder.addTri(k,...args);
  }};
  drawSection({p:main},draw,base+b.h,key,rgb,
    {angle:Math.atan2(f.c,f.a)*180/Math.PI,points:[[0,b.h],[12.98,9.16],[u,b.h]]});
  const lift=([x,z],height=b.h)=>[x,base+height,z];
  const peak=lift(p[0].map((x,i)=>(x+p[1][i])/2),7.41),join=lift(h,7.41);
  const a=lift(p[0]),d=lift(p[1]);
  for(const [x,y,z] of [[lift(q),a,peak],[lift(q),peak,join],[d,lift(p[2]),join],[d,join,peak]])
    tile(builder,key,rgb,x,y,z);
  builder.addTri('plasterClean',a,d,peak,[0,0],[4,0],[2,1],frame(b,0).n,paint('778590'));
}

const dormers={
  1:[1.82,5.02,17.4,20.56],3:[1.33,4.52,7.77,11.02],
  4:[4.3,7.57],5:[7.76,11],6:[3.95,7.3,10.82,14.22]
};
function dormer(f,u,key,rgb){
  const {p,n,builder}=f,l=u-.91,r=u+.91;
  const front=-.22,eave=6.06,peak=6.64;
  f.face(l,r,4.67,eave,front,ash);
  f.side(l,4.67,eave,-3.15,front,-1,ash);
  f.side(r,4.67,eave,-3.15,front,1,ash);
  const tip=p(u,peak,front);
  builder.addTri('plasterClean',p(l,eave,front),p(r,eave,front),tip,[0,0],[1,0],[.5,.4],n,ash);
  f.face(u-.68,u+.68,4.88,5.97,front+.036,white);
  for(const x of [u-.61,u+.035])f.face(x,x+.575,4.93,5.9,front+.048,undefined,'winGlassModern');
  for(const x of [l-.11,r+.11]){
    const a=p(x,eave,-.05),b=p(x,eave,-3.16),c=p(u,peak,-4.32),d=p(u,peak,-.05);
    tile(builder,key,rgb,a,b,c);tile(builder,key,rgb,a,c,d);
  }
}

// 1225 has a broad hipped perimeter and 16 distinct dormers. The two
// short clipped corners terminate at single points on the upper deck.
function hipped(b,builder,base,key,rgb){
  const f=frame(b,1);
  const at=(x,d)=>{const [u,v]=f.at(x-2.7,d-18.3);return [u,base+6.76,v];};
  const a=at(4.5,13.8),c=at(23.3,13.8),d=at(23.3,4.5),e=at(4.5,4.5);
  const cap=[a,a,c,c,d,at(15.3,4.5),e];
  const rim=b.p.map(([x,z])=>[x,base+b.h,z]);
  for(let i=0;i<7;i++){
    const j=(i+1)%7;
    tile(builder,key,rgb,rim[i],rim[j],cap[j]);
    if(cap[i]!==cap[j])tile(builder,key,rgb,rim[i],cap[j],cap[i]);
  }
  tile(builder,'roofBitumen',undefined,a,c,d);tile(builder,'roofBitumen',undefined,a,d,e);
  for(const [i,xs]of Object.entries(dormers)){
    const ctx=localFacade47(b,+i,builder,base);
    for(const x of xs)dormer(ctx,x,key,rgb);
  }
}
// Camera 4165_2 and metre-wide LiDAR bins show two separate peaks,
// the valley at 19 m, and a lower attached wing measured on face 0.
function twinHall(b,builder,base,key,rgb){
  const p=b.p,f=frame(b,2),angle=Math.atan2(f.c,f.a)*180/Math.PI;
  const along=([x,z])=>(x-f.x)*f.a+(z-f.z)*f.c;
  const ratio=-along(p[10])/(along(p[11])-along(p[10]));
  const q=p[10].map((x,i)=>x+ratio*(p[11][i]-x));
  const main=[...p.slice(1,11),q];
  drawSection({p:[p[0],p[1],q,p[11]]},builder,base+b.h,key,rgb,
    {angle:angle+90,points:[[0,5.68],[22.6,b.h]]});
  const offset=-Math.min(...main.map(along));
  drawSection({p:main},builder,base+5.48,key,rgb,{angle,points:[
    [0,5.48],[9.78+offset,7.79],[19.1+offset,5.94],[27.58+offset,7.83],[36.8+offset,5.99],[42.3+offset,5.79]
  ]});
  // Bring the taller hall down to the shared eave on the low wing.
  for(let i=0;i<main.length;i++){
    const g=localFacade47({p:main},i,builder,base);
    g.face(0,g.L,b.h,5.48,0,white);
  }
}
export function renderRetailRoof47(b,builder,yTop,key,rgb){
  if(!b.retail47)return false;
  if(b.i===4165)twinHall(b,builder,yTop-b.h,key,rgb);
  else if(b.i===4057)crossed(b,builder,yTop-b.h,key,rgb);
  else if(b.i===1225)hipped(b,builder,yTop-b.h,key,rgb);
  else drawSection(b,builder,yTop,key,rgb,sections[b.i]);
  return true;
}

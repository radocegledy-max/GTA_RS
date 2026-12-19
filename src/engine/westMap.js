import {world,westWidth} from './worldBounds.js';
import kurinec from '../data/kurinec-osm.json' with {type:'json'};

export const mapX=x=>(x-world.west)/(world.east-world.west);
export const mapZ=z=>(z-world.north)/(world.south-world.north);
export const mapPoint=(u,v)=>[world.west+u*(world.east-world.west),world.north+v*(world.south-world.north)];

// Cache the vector extension once. The existing OSM image still covers
// precisely the original 4032 m, including the shared road endpoints.
export function westMap(osm){
  const strip=document.createElement('canvas');
  strip.width=(world.east-world.west)/2;strip.height=Math.ceil((world.south-world.north)/2);
  const ctx=strip.getContext('2d');
  ctx.fillStyle='#dae5d3';
  ctx.fillRect(0,0,strip.width,strip.height);
  ctx.scale(.5,.5);
  ctx.translate(-world.west,-world.north);
  function path({p}){
    if(!p?.some(([x,z])=>x<-2016||z>2016))return false;
    ctx.beginPath();
    for(const [x,z] of p)ctx.lineTo(x,z);
    return true;
  }
  ctx.lineJoin=ctx.lineCap='round';
  ctx.strokeStyle='#92c6e0';ctx.lineWidth=7;
  for(const w of osm.waterways)if(path(w))ctx.stroke();
  // Kurinec – Zelená voda lake & 6 thermal pools
  if(kurinec.lake?.length>=3){
    ctx.fillStyle='#5eb6c4';
    ctx.beginPath();
    for(const [x,z] of kurinec.lake)ctx.lineTo(x,z);
    ctx.closePath();ctx.fill();
  }
  ctx.fillStyle='#38c9e0';
  for(const pl of kurinec.pools||[]){
    ctx.beginPath();
    for(const [x,z] of pl.p)ctx.lineTo(x,z);
    ctx.closePath();ctx.fill();
  }
  ctx.fillStyle='#c1b6ad';
  for(const b of osm.buildings)if(path(b))ctx.fill();
  for(const c of kurinec.cottages||[]){
    ctx.beginPath();
    for(const [x,z] of c.p)ctx.lineTo(x,z);
    ctx.closePath();ctx.fill();
  }
  ctx.strokeStyle='#faf5e8';ctx.lineWidth=2;
  for(const w of osm.walks||[])if(path(w))ctx.stroke();
  for(const border of [true,false]){
    for(const r of osm.roads)if(path(r)){
      const arterial=['primary','secondary','trunk'].includes(r.t);
      ctx.strokeStyle=border?'#b8bbaa':arterial?'#f8d88c':'#fff';
      ctx.lineWidth=(r.width??(arterial?13:r.t==='service'?5:8))+(border?2:0);
      ctx.stroke();
    }
    for(const r of kurinec.roads||[]){
      ctx.beginPath();
      for(const [x,z] of r.p)ctx.lineTo(x,z);
      ctx.strokeStyle=border?'#b8bbaa':'#fff';
      ctx.lineWidth=(r.t==='unclassified'?9:5)+(border?2:0);
      ctx.stroke();
    }
  }
  // Red RS–Kurinec cycleway
  ctx.strokeStyle='#c9443e';ctx.lineWidth=5;
  for(const cw of kurinec.cycleways||[]){
    ctx.beginPath();
    for(const [x,z] of cw.p)ctx.lineTo(x,z);
    ctx.stroke();
  }
  ctx.textAlign='center';ctx.font='bold 54px system-ui';ctx.lineWidth=7;
  ctx.strokeStyle='#fffe';ctx.fillStyle='#404448';
  ctx.strokeText('Sobôtka',-2350,-575);ctx.fillText('Sobôtka',-2350,-575);
  ctx.strokeText('Kurinec · Zelená voda',-320,4350);ctx.fillText('Kurinec · Zelená voda',-320,4350);
  return (context,base,x,y,w,h)=>{
    const extra=w*westWidth/4032;
    context.drawImage(strip,x-extra,y,w+extra,h*strip.height/2016);
    context.drawImage(base,x,y,w,h);
  };
}

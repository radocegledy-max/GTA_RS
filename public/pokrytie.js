const el=id=>document.getElementById(id);
const canvas=document.querySelector('canvas'), ctx=canvas.getContext('2d');
const form=document.querySelector('form'), query=el('query'), options=el('options');
const sk=new Intl.NumberFormat('sk-SK');
const format=n=>sk.format(n);
const paths=[], items=[], groups=[], byID=new Map(), pointers=new Map();
const colors=['#047658','#327bb8','#bb7029','#788590','#954978','#717197'];
const labels=['Máme fotografiu','Len farebný sken','Bez priradeného podkladu','Iba pôdorys','Samostatný model dominanty','Bez započítaných stien'];
const names=['Máme fotografiu','Len farebný sken','Bez priradeného podkladu'];
const offline=Boolean(el('embedded'));
const title=b=>b.name?b.name+' · '+b.ref:b.ref;
const normalize=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
let w,h,ratio,zoom,cx=-220,cz=90,frame,selected,shown=[],hover;
let x0=0,x1=0,z0=0,z1=0;
function allZoom(){return .92*Math.min(w/(x1-x0),h/(z1-z0));}
function center(){cx=-220;cz=90;zoom=Math.min(w/1260,h/1280);schedule();}
function schedule(){if(!frame)frame=requestAnimationFrame(draw);}
function fit(){
  w=canvas.clientWidth;h=canvas.clientHeight;ratio=Math.min(devicePixelRatio,2);
  canvas.width=w*ratio;canvas.height=h*ratio;
  if(!zoom)center();schedule();
}
new ResizeObserver(fit).observe(canvas);
fit();
function outline(p,closed=true){
  const path=new Path2D();
  for(const [x,z] of p)path.lineTo(x,z);
  if(closed)path.closePath();
  return path;
}
function draw(){
  frame=0;
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,w,h);
  ctx.save();ctx.translate(w/2,h/2);ctx.scale(zoom,zoom);ctx.translate(-cx,-cz);
  const visible=b=>Math.abs(b.x-cx)<w/(2*zoom)+b.dx/2 && Math.abs(b.z-cz)<h/(2*zoom)+b.dz/2;
  for(const [path,color,size] of paths){
    if(size){ctx.lineWidth=size;ctx.strokeStyle=color;ctx.stroke(path);}
    else{ctx.fillStyle=color;ctx.fill(path);}
  }
  for(const b of shown)if(visible(b)){
    ctx.fillStyle=colors[b.group];ctx.fill(b.path);
    if(zoom>2){
      ctx.strokeStyle='#fff';ctx.lineWidth=1/zoom;ctx.stroke(b.path);
    }
    if(zoom>=4){
      ctx.fillStyle='#fffd';ctx.fill(b.path);
      for(const [a,d,i] of b.edges){
        ctx.strokeStyle=colors[i];ctx.lineWidth=3/zoom;
        ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...d);ctx.stroke();
      }
    }
  }
  for(const b of [hover,selected])if(b){
    ctx.strokeStyle='#122e36';ctx.lineWidth=(zoom>=4?1:2.5)/zoom;
    ctx.stroke(b.path);
    if(b===selected){
      ctx.beginPath();ctx.arc(b.x,b.z,Math.max(14/zoom,Math.hypot(b.dx,b.dz)/2+7/zoom),0,Math.PI*2);ctx.stroke();
    }
  }
  ctx.restore();
  const length=[1,2,5,10,20,50,100,200,500,1000,2000,5000].find(v=>v*zoom>=(w<500?34:55))||5000;
  el('scale').textContent=length+' m';el('scale').style.width=length*zoom+'px';
}
function metric(target,label,n,color){
  const div=document.createElement('div'),b=document.createElement('b');
  div.className='metric';div.style.setProperty('--ink',color);
  b.textContent=format(n);div.append(label,b);target.append(div);
}
function report(){
  const totals=[0,0,0];
  for(const b of shown)b.count.forEach((v,i)=>totals[i]+=v);
  const total=totals.reduce((a,b)=>a+b,0);
  el('status').textContent='Zobrazené objekty '+format(shown.length)+' / '+format(items.length);
  el('wallTotal').textContent='Steny s podkladmi · '+format(totals[0]+totals[1])+' / '+format(total);
  el('bar').replaceChildren();el('wallCounts').replaceChildren();
  totals.forEach((n,i)=>{
    const segment=document.createElement('span');
    segment.style.cssText='background:'+colors[i]+';flex:'+n;
    el('bar').append(segment);
    metric(el('wallCounts'),names[i],n,colors[i]);
  });
}
function clear(){
  selected=null;el('detail').hidden=true;schedule();
  if(!offline)history.replaceState(null,'',location.pathname);
}
function filter(){
  const only=el('zbgis').checked;
  shown=items.filter(b=>groups[b.group].checked&&(!only||b.zbgis));
  if(selected && !shown.includes(selected))clear();
  report();schedule();
}
function reset(){
  groups.forEach(input=>input.checked=true);
  el('zbgis').checked=false;filter();
}
function focus(){
  cx=selected.x;cz=selected.z;
  zoom=Math.min(25,.65*w/selected.dx,.65*h/selected.dz);schedule();
}
function show(b,magnified=true){
  if(!shown.includes(b))reset();
  selected=b;
  el('id').textContent=b.ref;
  el('name').textContent=b.name||'Budova '+b.id;
  el('origin').textContent=labels[b.group]+(b.zbgis?' · ZBGIS '+b.zbgis:'');
  el('counts').replaceChildren();
  if(b.edges.length){
    el('counts').append('Steny s podkladmi '+(b.count[0]+b.count[1])+' / '+b.edges.length);
    b.count.forEach((n,i)=>metric(el('counts'),names[i],n,colors[i]));
  }else el('counts').textContent='Bez započítaných vonkajších stien.';
  el('plots').replaceChildren();
  for(const ref of b.plots){
    const link=document.createElement(offline?'span':'a');
    link.textContent='Parcela '+ref.at(-1)+' '+ref.split('_')[1].slice(0,-2);
    if(!offline)link.href='/parcely.html?id='+encodeURIComponent(ref);
    el('plots').append(link);
  }
  if(!offline){
    el('editor').href='/?budovy='+b.id;
    history.replaceState(null,'','?id='+b.id);
  }
  el('detail').hidden=false;
  options.hidden=true;query.blur();
  if(magnified)focus();else schedule();
  document.querySelector('aside').scrollTop=0;
}
function lookup(){
  const s=normalize(query.value);
  const id=s.replace(/^rs[_ -]?/,'');
  if(!s)return [];
  if(/^\d+$/.test(id)&&byID.has(Number(id)))return [byID.get(Number(id))];
  return items.filter(b=>b.search.includes(s)).slice(0,10);
}
query.oninput=()=>{
  options.replaceChildren();
  for(const b of lookup()){
    const btn=document.createElement('button');btn.type='button';
    btn.textContent=title(b);btn.onclick=()=>show(b);options.append(btn);
  }
  options.hidden=!options.childElementCount;
};
form.onsubmit=e=>{
  e.preventDefault();
  const found=lookup();
  if(found.length===1)show(found[0]);
  else if(found.length)query.oninput();
  else el('status').textContent='Budova sa nenašla.';
};
form.onkeydown=e=>{if(e.key==='Escape')options.hidden=true;};
document.addEventListener('pointerdown',e=>{if(!form.contains(e.target))options.hidden=true;});
el('focus').onclick=focus;
el('close').onclick=clear;
el('reset').onclick=reset;
el('zbgis').onchange=filter;
el('center').onclick=center;
el('all').onclick=()=>{cx=(x0+x1)/2;cz=(z0+z1)/2;zoom=allZoom();schedule();};
function magnify(f,x=w/2,y=h/2) {
  const next=Math.max(allZoom()*.9,Math.min(42,zoom*f));
  cx+=(x-w/2)*(1/zoom-1/next);cz+=(y-h/2)*(1/zoom-1/next);
  zoom=next;schedule();
}
el('plus').onclick=()=>magnify(1.7);
el('minus').onclick=()=>magnify(1/1.7);
canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-e.deltaY*.0019),e.offsetX,e.offsetY);};
canvas.onkeydown=e=>{
  if(e.key==='+'||e.key==='=')magnify(1.5);
  else if(e.key==='-')magnify(1/1.5);
  else if(e.key==='ArrowLeft')cx-=60/zoom;
  else if(e.key==='ArrowRight')cx+=60/zoom;
  else if(e.key==='ArrowUp')cz-=60/zoom;
  else if(e.key==='ArrowDown')cz+=60/zoom;
  else return;
  e.preventDefault();schedule();
};
let tap;
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,[e.offsetX,e.offsetY]);
  tap=pointers.size===1?[e.offsetX,e.offsetY]:null;
};
function gesture(){
  const [a,b]=pointers.values();
  return b?[(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(a[0]-b[0],a[1]-b[1])]:[...a,0];
}
canvas.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return;
  const [a,b,c]=gesture();
  pointers.set(e.pointerId,[e.offsetX,e.offsetY]);
  const [x,y,d]=gesture();
  if(tap&&Math.hypot(x-tap[0],y-tap[1])>5)tap=null;
  cx-=(x-a)/zoom;cz-=(y-b)/zoom;
  if(c&&d)magnify(d/c,x,y);
  schedule();
};
canvas.onpointercancel=canvas.onlostpointercapture=e=>{pointers.delete(e.pointerId);tap=null;};
function hit(e){
  const x=cx+(e.offsetX-w/2)/zoom,z=cz+(e.offsetY-h/2)/zoom;
  ctx.save();ctx.resetTransform();
  const found=shown.find(b=>Math.abs(b.x-x)<=b.dx/2&&Math.abs(b.z-z)<=b.dz/2&&ctx.isPointInPath(b.path,x,z));
  ctx.restore();return found;
}
canvas.onpointerup=e=>{
  pointers.delete(e.pointerId);
  if(!tap)return;
  tap=null;
  const found=hit(e);
  if(found)show(found,false);
};
canvas.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||pointers.size)return;
  hover=hit(e);
  el('tip').style.display=hover?'block':'none';
  if(hover)el('tip').textContent=title(hover)+' · '+labels[hover.group];
  schedule();
});
canvas.onpointerleave=()=>{el('tip').style.display='none';hover=null;schedule();};
async function load(name){
  const r=await fetch('/data/'+name+'.json',{cache:'no-cache'});
  if(!r.ok)throw Error(name);
  return r.json();
}
async function start(){
  const [osm,models,scan,links,audit]=offline?JSON.parse(el('embedded').textContent):
    await Promise.all(['rimavska-sobota-osm','rs-buildings-3d','rs-scan-facades','rs-building-parcels','rs-city-audit'].map(load));
  for(const [key,color,width] of [['parks','#d3e2d4',0],['waterAreas','#b8d7e5',0],['roads','#fff',6],['waterways','#acd3e4',9]]){
    const path=new Path2D();
    for(const obj of osm[key]||[])path.addPath(outline(obj.p,!width));
    paths.push([path,color,width]);
  }
  const photos=new Set(scan.photoKeys||[]);
  const full=new Map(models.map(b=>[b.i,b]));
  const extra=audit.buildings.find(b=>b.id===6057);
  if(extra && osm.buildings.length===extra.id){
    osm.buildings.push({p:extra.p,n:extra.name});
    links[extra.id]=['852422_2060.C'];
  }
  const ids=new Set([...osm.buildings.keys(),...full.keys()]);
  for(const id of ids){
    const raw=osm.buildings[id], model=full.get(id), b=model||raw;
    const name=raw?.n||b.n||'', zbgis=b.zbgis||raw?.zbgis||'';
    const edges=[],count=[0,0,0], p=b.p;
    // Keep the denominator identical to scripts/bake_lidar_facades.py load_walls().
    if(model && b.c!=='canopy' && b.h>=2.2){
      p.forEach(([x,z],i)=>{
        const d=p[(i+1)%p.length];
        if((b.f?.[i]&1)||Math.hypot(d[0]-x,d[1]-z)<2.2)return;
        const key=id+'_'+i;
        const kind=scan.facades[key]?(photos.has(key)?0:1):2;
        edges.push([p[i],d,kind]);count[kind]++;
      });
    }
    const record=audit.buildings[id];
    const group=count[0]?0:count[1]?1:record?.kind==='landmark'?4:record?.kind==='missing'?3:!edges.length?5:2;
    const xs=p.map(a=>a[0]),zs=p.map(a=>a[1]);
    const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...zs),d=Math.max(...zs);
    x0=Math.min(l,x0);x1=Math.max(r,x1);z0=Math.min(t,z0);z1=Math.max(d,z1);
    const item={id,name,zbgis,ref:'RS_'+String(id).padStart(4,'0'),group,count,edges,path:outline(p),
      x:(l+r)/2,z:(t+d)/2,dx:r-l,dz:d-t,plots:links[id]||[],search:normalize(name+' '+zbgis+' '+(record?.address||''))};
    items.push(item);byID.set(id,item);
  }
  labels.forEach((label,i)=>{
    const row=document.createElement('label'), box=document.createElement('input');
    box.type='checkbox';box.checked=true;box.onchange=filter;row.append(box);groups.push(box);
    metric(row,label,items.filter(b=>b.group===i).length,colors[i]);
    el('filters').append(row);
  });
  const n=items.filter(b=>b.zbgis).length;
  el('zbgisLabel').textContent='Len pôdorysy ZBGIS · '+format(n);
  el('zbgis').disabled=!n;
  query.disabled=form.querySelector('button').disabled=false;
  el('overview').hidden=false;
  filter();
  const param=new URLSearchParams(location.search).get('id');
  if(param&&byID.has(Number(param)))show(byID.get(Number(param)));
}
start().catch(e=>{console.error(e);el('status').textContent='Podklady sa nepodarilo načítať.';});

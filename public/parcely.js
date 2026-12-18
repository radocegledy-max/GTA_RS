const el = id => document.getElementById(id);
const canvas = document.querySelector('canvas'), ctx = canvas.getContext('2d');
const form = document.querySelector('form'), query = el('query'), options = el('options');
const sk = new Intl.NumberFormat('sk-SK');
let parcels = [], buildings = [], selected, origin, frame, mode='C';
const registers={C:[],E:[]};
let extent=[-2100,-2100,2100,2100];
function allZoom(){
  const [x0,z0,x1,z1]=extent;
  return .88*Math.min(w/(x1-x0),h/(z1-z0));
}
let cx=-220, cz=120, zoom=0, w,h,ratio;
const byID = new Map(), pointers = new Map();
const example = '852422_1670/237.C';
const address = new URLSearchParams(location.search).get('id');
function geometry(item,rings) {
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  const path = new Path2D();
  for (const ring of rings) {
    for (const [i,[x,z]] of ring.entries()) {
      if (!i) path.moveTo(x,z); else path.lineTo(x,z);
      left=Math.min(left,x); top=Math.min(top,z); right=Math.max(right,x); bottom=Math.max(bottom,z);
    }
    path.closePath();
  }
  return {...item,path,left,right,top,bottom,x:(left+right)/2,z:(top+bottom)/2};
}
function schedule(){
  if(!frame) frame=requestAnimationFrame(draw);
}
function fit(){
  w=canvas.clientWidth; h=canvas.clientHeight;
  ratio=Math.min(2,window.devicePixelRatio || 1);
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  zoom=zoom || Math.min(w/1080,h/1270);
  schedule();
}
new ResizeObserver(fit).observe(canvas);
fit();

function draw(){
  frame=0;
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,w,h);
  ctx.save();
  ctx.translate(w/2,h/2);ctx.scale(zoom,zoom);ctx.translate(-cx,-cz);
  const x0=cx-w/(2*zoom),x1=2*cx-x0,z0=cz-h/(2*zoom),z1=2*cz-z0;
  const visible = f=>f.left<x1 && f.right>x0 && f.top<z1 && f.bottom>z0;
  paintPhoto();updatePhoto();
  if(el('houseLayer').checked) {
    ctx.fillStyle='#15353c69';ctx.strokeStyle='#7edce9';ctx.lineWidth=(zoom<1?.5:1.25)/zoom;
    for(const b of buildings) if(visible(b)){ctx.fill(b.path);ctx.stroke(b.path);}
  }
  const labels=[];
  if(el('parcelLayer').checked) {
    ctx.lineWidth=(zoom<1?.55:1.15)/zoom;
    ctx.strokeStyle=zoom<1?'#ffe9a55e':'#ffe6a5c9';
    for (const p of parcels) if(visible(p)){
      ctx.stroke(p.path);
      if(zoom>2 && (p.right-p.left)*zoom>75 && (p.bottom-p.top)*zoom>30 && p!==selected && p.area<15000) labels.push(p);
    }
  }
  if(selected){
    ctx.fillStyle='#29efb254';ctx.strokeStyle='#36ffc1';ctx.lineWidth=3/zoom;
    ctx.fill(selected.path,'evenodd');ctx.stroke(selected.path);
  }
  ctx.restore();
  ctx.font='600 12px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  const taken=[];
  function label(p,highlight=false){
    const x=((p.rx ?? p.x)-cx)*zoom+w/2,y=((p.rz ?? p.z)-cz)*zoom+h/2;
    if(x<0||x>w||y<0||y>h||taken.some(([a,b])=>Math.abs(a-x)<80&&Math.abs(b-y)<28))return;
    taken.push([x,y]);
    if(highlight){
      const size=ctx.measureText(p.no).width+18;
      ctx.fillStyle='#143d38';ctx.beginPath();ctx.roundRect(x-size/2,y-31,size,24,7);ctx.fill();
      ctx.fillStyle='#6bffce';ctx.fillText(p.no,x,y-19);
    }else{
      ctx.lineWidth=3;ctx.strokeStyle='#142521c0';ctx.strokeText(p.no,x,y);
      ctx.fillStyle='#fff7e1';ctx.fillText(p.no,x,y);
    }
  }
  if(selected)label(selected,true);
  labels.forEach(p=>label(p));
  const unit=[1,2,5,10,20,50,100,200,500,1000,2000,5000,10000].find(v=>v*zoom>=(w<500?34:55))||10000;
  el('scale').textContent=unit+' m';el('scale').style.width=unit*zoom+'px';
}

function addInfo(key,caption,value){
  const node=el(key);
  node.replaceChildren();
  if(value==null || value==='')return;
  const dt=document.createElement('dt'),dd=document.createElement('dd');
  dt.textContent=caption;dd.textContent=value;node.append(dt,dd);
}
function setMode(reg){
  mode=reg;parcels=registers[reg];
  for(const key of ['C','E']) el('mode'+key).setAttribute('aria-pressed',String(key===reg));
  selected=null;
  options.hidden=true;el('detail').hidden=true;
  query.value='';
  el('status').textContent=sk.format(parcels.length)+' parciel · vyber parcelu na mape';
  schedule();
}
const purposes={
  individualResidence:'Rodinný dom',industrial:'Priemyselná stavba',ancillary:'Vedľajšia stavba',
  residential:'Obytná budova',publicServices:'Verejné služby',trade:'Obchod',
  commerceAndServices:'Obchod a služby',office:'Administratíva',agriculture:'Poľnohospodárska stavba',
  residenceForCommunities:'Spoločné bývanie',
};
function officialStructures(entries=[]){
  el('official').hidden=!entries.length;
  const list=el('structures');
  list.replaceChildren();
  for(const entry of entries){
    const row=document.createElement('div'), height=document.createElement('strong');
    row.textContent=purposes[entry.use]||'Stavba';
    row.title=entry.ref || '';
    height.textContent=entry.h!=null && entry.h>0 ? sk.format(entry.h)+' m':'Výška neuvedená';
    row.append(height);
    list.append(row);
  }
}
function featureURL(item){
  const [lon,lat]=item.refPoint.map(Number);
  const c=item.reg==='C', service=c?'kn':'uo', layer=c?'5':'0';
  const bbox=[lon-.0005,lat-.0005,lon+.0005,lat+.0005].map(x=>x.toFixed(8)).join(',');
  return 'https://kataster.skgeodesy.sk/eskn/services/NR/'+service+'_wms_norm/MapServer/WMSServer?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetFeatureInfo&LAYERS='+layer+'&QUERY_LAYERS='+layer+'&STYLES=&CRS=CRS%3A84&BBOX='+bbox+'&WIDTH=512&HEIGHT=512&I=256&J=256&INFO_FORMAT=application%2Fgeo%2Bjson&FORMAT=image%2Fpng&FEATURE_COUNT=1';
}
let pending;
function resetDetails(item){
  pending?.abort();
  el('registry').hidden=item.refPoint?.length!==2;
  el('check').disabled=false;
  el('check').textContent='Doplniť údaje z ESKN';
  el('verification').textContent='';
  for(const field of ['currentArea','use','place'])el(field).replaceChildren();
}
el('check').onclick=async()=>{
  const item=selected, controller=new AbortController();
  pending=controller;
  const timeout=setTimeout(()=>controller.abort(),15000);
  el('check').disabled=true;
  const status=el('verification');
  status.textContent='Overujem číslo parcely a katastrálne územie…';
  try{
    const response=await fetch(featureURL(item),{credentials:'omit',cache:'no-store',signal:controller.signal,referrerPolicy:'no-referrer'});
    if(!response.ok)throw Error('ESKN');
    const data=await response.json();
    if(item!==selected || pending!==controller)return;
    const record=data.features?.map(f=>f.properties).find(p=>
      String(p['Kód katastrálneho územia']).trim()===item.code &&
      String(p['Číslo parcely registra '+item.reg]).trim()===item.no);
    if(!record){
      status.textContent='ESKN nepotvrdil túto parcelu. Skontroluj ju v ZBGIS.';
      return;
    }
    const a=record['Výmera SPI v m2'];
    addInfo('land','Druh pozemku',record['Názov druhu pozemku']);
    addInfo('lv','List vlastníctva',record['Číslo listu vlastníctva']);
    addInfo('currentArea','Výmera ESKN',a!=null&&Number.isFinite(Number(a))?sk.format(a)+' m²':null);
    addInfo('use','Využitie',record['Názov spôsobu využívania pozemku']);
    addInfo('place','Umiestnenie',record['Názov umiestnenia pozemku']);
    el('check').textContent='Obnoviť údaje z ESKN';
    status.textContent='ESKN potvrdil číslo aj katastrálne územie.';
  }catch{
    if(item!==selected || pending!==controller)return;
    status.textContent='ESKN je nedostupný. Použi odkaz na ZBGIS.';
  }finally{
    clearTimeout(timeout);
    if(pending===controller)el('check').disabled=false;
  }
};

function choose(item,fly=true,save=true){
  if(mode!==item.reg)setMode(item.reg);
  selected=item;
  officialStructures(item.stavby);
  resetDetails(item);
  el('detail').hidden=false;
  el('number').textContent=item.no;
  el('register').textContent='PARCELA REGISTRA '+item.reg;
  const ku=item.ku||(item.code==='852422'?'Rimavská Sobota':'');
  el('district').textContent=ku?ku+' ('+item.code+')':item.code;
  addInfo('land','Druh pozemku',item.druh);
  addInfo('lv','List vlastníctva',item.lv);
  addInfo('from','Platnosť od',item.validFrom?.slice(0,10).split('-').reverse().join('. '));
  const ver=String(item.version||'').replace(/^(\d{4})-(\d{2})-(\d{2})$/,'$3. $2. $1').replace(/^(\d{4})(\d{2})(\d{2})T(\d{2}:\d{2}):\d{2}$/, '$3. $2. $1, $4');
  addInfo('version','Verzia',ver);
  addInfo('ref','Bod (šírka, dĺžka)',item.refPoint?.slice().reverse().map(v=>Number(v).toFixed(6)).join(', '));
  el('area').textContent=item.area == null ? 'Neuvedená' : sk.format(item.area)+' m²';
  const [lon,lat]=item.refPoint?.length===2?item.refPoint.map(Number):[origin.lon+item.x/(111320*Math.cos(origin.lat*Math.PI/180)),origin.lat-item.z/111320];
  el('model').href='/?obec=1&id='+encodeURIComponent(item.id);
  el('origin').href='https://zbgis.skgeodesy.sk/mapka/sk/kataster/detail/kataster/parcela-'+item.reg.toLowerCase()+'/'+item.code+'/'+item.no.replace('/','_')+'?pos='+lat.toFixed(6)+','+lon.toFixed(6)+',17';
  const list=el('buildings');
  list.replaceChildren();
  for(const id of item.buildings){
    const link=document.createElement('a');
    link.href='/?budovy='+id;
    link.textContent=(buildings[id]?.n || 'RS_'+String(id).padStart(4,'0'))+' →';
    list.append(link);
  }
  if(!item.buildings.length) list.textContent='Bez priradenej budovy.';
  if(fly){
    cx=item.x;cz=item.z;
    zoom=Math.min(20,.65*w/Math.max(1,item.right-item.left),.57*h/Math.max(1,item.bottom-item.top));
    query.value=item.no;
    query.blur();
  } else if(save) query.value=item.no;
  if(save)history.replaceState(null,'','?id='+encodeURIComponent(item.id));
  options.hidden=true;
  el('status').textContent=sk.format(parcels.length)+' parciel registra '+mode;
  schedule();
}
const search = ()=>query.value.trim().replace(/\s/g,'').toUpperCase();
function searchScope(s){
  const prefix=/^[CE]/.test(s);
  return [prefix?registers[s[0]]:parcels,prefix?s.slice(1):s];
}
function matches(s){
  if(byID.has(s))return [byID.get(s)];
  const [scope,no]=searchScope(s);
  return scope.filter(p=>p.no===no || p.code+'_'+p.no===no);
}
query.oninput=()=>{
  const s=search();
  options.replaceChildren();options.hidden=true;
  if(!s)return;
  const items=matches(s);
  const [scope,no]=searchScope(s);
  for(const p of scope){
    if(items.length>=6)break;
    if(p.no.startsWith(no)&&!items.includes(p))items.push(p);
  }
  for(const p of items){
    const b=document.createElement('button');
    b.type='button'; b.textContent=p.reg+' '+p.no+' · '+(p.ku||p.code);
    b.onclick=()=>choose(p);options.append(b);
  }
  options.hidden=!items.length;
};
form.onsubmit=e=>{
  e.preventDefault();
  const found=matches(search());
  if(found.length===1)return choose(found[0]);
  el('status').textContent=found.length?'Vyber katastrálne územie.':'Číslo som v mape nenašiel.';
  if(found.length)query.oninput();
};
document.addEventListener('pointerdown',e=>{if(!form.contains(e.target))options.hidden=true;});
form.onkeydown=e=>{if(e.key==='Escape')options.hidden=true;};
el('focus').onclick=()=>choose(selected);
el('city').onclick=()=>{
  cx=(extent[0]+extent[2])/2;cz=(extent[1]+extent[3])/2;zoom=allZoom();schedule();
};
el('center').onclick=()=>{cx=-220;cz=120;zoom=Math.min(w/1080,h/1270);schedule();};
for(const box of document.querySelectorAll('input[type=checkbox]'))box.onchange=schedule;

function magnify(f,x=w/2,y=h/2) {
  const next=Math.max(allZoom()*.9,Math.min(42,zoom*f));
  cx+=(x-w/2)*(1/zoom-1/next);cz+=(y-h/2)*(1/zoom-1/next);
  zoom=next;schedule();
}
el('zoomIn').onclick=()=>magnify(1.7);
el('zoomOut').onclick=()=>magnify(1/1.7);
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
canvas.onpointerup=e=>{
  pointers.delete(e.pointerId);
  if(!tap)return;
  tap=null;
  const x=cx+(e.offsetX-w/2)/zoom,z=cz+(e.offsetY-h/2)/zoom;
  ctx.save();ctx.resetTransform();
  const found=parcels.find(p=>p.left<=x&&p.right>=x&&p.top<=z&&p.bottom>=z&&ctx.isPointInPath(p.path,x,z,'evenodd'));
  ctx.restore();
  if(found)choose(found,false);else el('status').textContent='Na tomto mieste nemám hranice parcely.';
};
let base, west, south, current, timer, requestNumber=0;
// The map uses metres in the app's local plate carrée projection.
// Interpolate projected Y in short strips to avoid north/south drift at city scale.
function lon(x) { return origin.lon+x/(111320*Math.cos(origin.lat*Math.PI/180)); }
function lat(z) { return origin.lat-z/111320; }
function mx(x) { return 6378137*lon(x)*Math.PI/180; }
function my(z) { return 6378137*Math.asinh(Math.tan(lat(z)*Math.PI/180)); }
function paintPhoto(){
  if(!el('orthoLayer').checked)return;
  ctx.globalAlpha=.78;
  if(base){
    // Same calibrated extent and one-row image offset as the terrain.
    const top=-1998+3996/base.height;
    ctx.drawImage(base,-1998,top,3996,3996);
    if(west)ctx.drawImage(base,0,0,1,base.height,-2016,top,18,3996);
    if(south)ctx.drawImage(base,0,base.height-1,base.width,1,-1998,top+3996,3996,2016-top-3996);
  }
  if(west)ctx.drawImage(west,-3276,-2016,1260,4032);
  if(south)ctx.drawImage(south,-3276,2016,5292,189);
  if(current){
    const {img,left,top,size}=current;
    const stride=size/32;
    const y0=my(top), range=y0-my(top+size);
    for(let i=0;i<32;i++){
      const z=top+stride*i;
      const sy=(y0-my(z))*img.height/range;
      const dy=(my(z)-my(z+stride))*img.height/range;
      ctx.drawImage(img,0,sy,img.width,dy,left,z,size,stride+.3/zoom);
    }
  }
  ctx.globalAlpha=1;
}
let lastKey;
function updatePhoto() {
  const key=[cx,cz,zoom,w,h,el('orthoLayer').checked].join();
  if(!origin || lastKey===key)return;
  lastKey=key;
  clearTimeout(timer);
  const number=++requestNumber;
  if(!el('orthoLayer').checked){
    el('source').textContent='ÚGKK SR · INSPIRE CP';
    return;
  }
  el('source').textContent='Načítavam ortofoto ZBGIS…';
  timer=setTimeout(async()=>{
    const size=1.09*Math.max(w,h)/zoom;
    const left=cx-size/2,top=cz-size/2;
    const px=Math.min(2048, Math.ceil(Math.max(w,h)*Math.min(1.5,ratio)*1.1));
    const box=[mx(left),my(top+size),mx(left+size),my(top)].map(v=>v.toFixed(3)).join(',');
    const img=new Image();
    img.referrerPolicy='no-referrer';
    img.src='https://zbgis.skgeodesy.sk/zbgis/rest/services/Ortofoto_hres/MapServer/export?bbox='+box+'&bboxSR=3857&imageSR=3857&format=jpg&size='+px+','+px+'&f=image';
    try { await img.decode(); } catch {
      if(number===requestNumber) el('source').textContent='Ortofoto výrezu je nedostupné';
      return;
    }
    if(number!==requestNumber || img.width!==px || img.height!==px)return;
    current={img,left,top,size};
    el('source').textContent='© GKÚ Bratislava, NLC · ÚGKK SR';
    el('credit').replaceChildren('Ortofoto © GKÚ Bratislava, NLC',document.createElement('br'));
    schedule();
  },350);
}
async function backdrop(){
  const img=new Image();
  img.src='/textures/RS_Orthophoto_2048.jpg';
  try{await img.decode();}catch{return;}
  base=img;
  const strip=async name=>{
    const texture=new Image();
    texture.src='/textures/RS_'+name+'_Ortho.jpg';
    try{await texture.decode();return texture;}catch{return null;}
  };
  [west,south]=await Promise.all([strip('Sobotka'),strip('South')]);
  if(!current)el('credit').replaceChildren('Esri, Vantor, Earthstar Geographics, GIS User Community',document.createElement('br'));
  schedule();
}
async function load(file){
  const res=await fetch('/data/'+file+'.json');
  if(!res.ok)throw Error(res.status);
  return res.json();
}
backdrop();
try{
  const [data,osm]=await Promise.all([load('rs-parcels'),load('rs-city-map')]);
  origin=osm.origin;
  buildings=osm.buildings.map(b=>geometry({n:b.n},[b.p]));
  for(const {id,rings,...info} of data) {
    const [code,no]=id.replace(/\.[CE]$/,'').split('_');
    const reg=id.endsWith('.E')?'E':'C';
    const p=geometry({...info,id,code,no,reg},rings);
    extent=[Math.min(extent[0],p.left),Math.min(extent[1],p.top),Math.max(extent[2],p.right),Math.max(extent[3],p.bottom)];
    if(p.refPoint?.length===2) {
      p.rx=(p.refPoint[0]-origin.lon)*111320*Math.cos(origin.lat*Math.PI/180);
      p.rz=(origin.lat-p.refPoint[1])*111320;
    }
    byID.set(id,p);registers[reg].push(p);
  }
  for(const reg of ['C','E']){
    const button=el('mode'+reg);
    button.disabled=registers[reg].length===0;
    button.onclick=()=>{
      if(mode===reg)return;
      setMode(reg);
      history.replaceState(null,'',location.pathname+'?register='+reg);
    };
  }
  setMode('C');
  query.disabled=form.querySelector('button').disabled=false;
  choose(byID.get(address)||byID.get(example)||parcels[0],byID.has(address),false);
  if(!address && new URLSearchParams(location.search).get('register')==='E' && registers.E.length)setMode('E');
  if(address&&!byID.has(address))el('status').textContent='Požadovaná parcela je mimo mapy.';
}catch(error){
  console.error(error);
  el('status').textContent='Mapové dáta sa nepodarilo načítať. Obnov stránku.';
}

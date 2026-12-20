// First project the atlas, then replace any overlapping keys with the
// perspective-calibrated projection. A wall counts only once in the gallery.
// node scripts/project_facades.mjs <dir> --photos
// node scripts/project_facades.mjs <dir> --reviews
// node scripts/compare_gallery.mjs <dir> [offline-copy.html]
// Only the compact model diagrams are embedded on the site. The wall
// images come from reviewed photo crops, never from unfiltered frames.
import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {crc32,deflateSync} from 'node:zlib';
import {strict as assert} from 'node:assert';
const [dir,offline]=process.argv.slice(2);
assert(dir,'Choose a folder of projected model views');
const load=p=>readFileSync(new URL('../'+p,import.meta.url));
const city=JSON.parse(load('public/data/rs-city-audit.json'));
const views={...JSON.parse(load('src/data/wall-reviews.json')),...JSON.parse(load('src/data/wall-blends.json'))};
const revision=String(load('public/sw.js')).match(/v(42\.\d+)/)?.[1];
assert(revision);
const n32=n=>{const x=Buffer.alloc(4);x.writeUInt32BE(n);return x;};
const chunk=(tag,bytes)=>{
  const body=Buffer.concat([Buffer.from(tag),bytes]);
  return Buffer.concat([n32(bytes.length),body,n32(crc32(body))]);
};
function diagram(key){
  const raw=readFileSync(join(dir,key+'.ppm'));
  const [header,w,h]=raw.toString('ascii',0,36).match(/^P6\n(\d+) (\d+)\n255\n/);
  const bytes=raw.subarray(header.length);
  const stride=Number(w)*3,rows=Number(h);
  assert(bytes.length===stride*rows && stride>0 && rows>0);
  const body=Buffer.alloc((stride+1)*rows);
  for(let i=0;i<rows;i++)bytes.copy(body,1+i*(stride+1),i*stride,(i+1)*stride);
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',Buffer.concat([n32(+w),n32(rows),Buffer.from([8,2,0,0,0])])),
    chunk('IDAT',deflateSync(body)),chunk('IEND',Buffer.alloc(0))
  ]).toString('base64');
}
const clean=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const atlas=JSON.parse(load('public/data/rs-scan-facades.json'));
const photos=new Set(atlas.photoKeys);
const buildings=new Map(city.buildings.map(b=>[b.id,b]));
const keys=new Set([...Object.keys(views),...photos]);
const records=[...keys].map(k=>{
  const [id,wall]=k.split('_').map(Number);
  const b=buildings.get(id);
  assert(b && (views[k]?b.photoCrops?.includes(wall):atlas.facades[k]),k);
  // A photo already used as a game texture isn't independent evidence.
  const sourceOnly=id===2795;
  const source=views[k]?'camera':sourceOnly?'reference':'atlas';
  const file=source==='camera'?'wall-reviews/'+k+'.jpg':'scan-atlases/'+atlas.atlases[atlas.facades[k][0]];
  assert(/^[a-zA-Z0-9._/-]+$/.test(file)&&!file.includes('..'));
  const rect=source==='camera'?null:atlas.facades[k].slice(1);
  if(rect)assert(rect.length===4&&rect.every(n=>n>=0&&n<=1)&&rect[0]<rect[2]&&rect[1]<rect[3],k);
  return {id,wall,k,b,file,rect,source,name:clean(b.address||b.name||'Budova '+id),model:sourceOnly?null:diagram(k)};
}).sort((a,b)=>a.name.localeCompare(b.name,'sk',{numeric:true})||a.wall-b.wall);
const counts=new Map();
for(const {id} of records)counts.set(id,(counts.get(id)??0)+1);
for(const b of buildings.values())assert.equal(counts.get(b.id)??0,b.photoWalls,String(b.id));
const size=items=>new Set(items.map(r=>r.id)).size;
function page(local){
  const items=local?records.filter(r=>r.source==='camera'):records;
  const total=size(items);
  const host=local?'https://gta.cegledy.sk':'';
  return `<!doctype html>
<html lang="sk"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Porovnanie fasád · Rimavská Sobota</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#142f34;background:#f3f6f5;font:15px/1.45 system-ui,sans-serif;font-variant-numeric:tabular-nums}
a{color:#106761;text-decoration:none;font-weight:650}a:hover{text-decoration:underline}
header,main{max-width:1550px;margin:auto;padding:0 clamp(14px,3vw,48px)}
nav,footer,.captions,.tools,.top{display:flex;align-items:center;gap:12px;justify-content:space-between}
nav{padding:21px 0;border-bottom:1px solid #d5e0dc}nav span,.description,small{color:#4b6367}
h1{font-size:clamp(25px,3vw,36px);line-height:1.15;letter-spacing:-.03em;margin:28px 0 10px}
.description{max-width:81ch;margin:0 0 18px}.tools{flex-wrap:wrap;margin:0 0 21px;gap:9px}
input,select{border:1px solid #becfca;border-radius:8px;padding:10px 12px;color:inherit;background:white;font:inherit;min-width:0}
input{flex:1;max-width:450px}select{max-width:100%}output{margin-left:auto;font-size:14px}
section{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,410px),1fr));gap:18px;padding-bottom:38px}
article{border:1px solid #dbe4e0;background:white;min-width:0;border-radius:12px;overflow:hidden}
.top{padding:15px 16px 3px}h2{font-size:16px;line-height:1.25;margin:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
small{display:block;padding:0 16px 12px}strong{font-size:12px;font-weight:600;white-space:nowrap;color:#44616a}
.issue{color:#a24519}.pair,.captions{display:grid;grid-template-columns:1fr 1fr;gap:2px}
.pair{grid-template-rows:minmax(0,1fr);aspect-ratio:2.08;background:#e5ebe8}.pair img{width:100%;height:100%;min-height:0;object-fit:contain;background:#203036}
.captions{font-size:12px;color:#57706e;text-align:center;padding:6px 0 7px}
footer{padding:12px 16px;border-top:1px solid #e5ebe8;font-size:14px}
:focus-visible{outline:3px solid #157da7;outline-offset:2px}
@media(max-width:640px){.tools>*{flex-basis:100%}input{max-width:none}output{margin-left:0}nav{font-size:14px}.description{font-size:14px}}
.pair canvas,.pair .status{width:100%;height:100%;min-height:0;min-width:0;object-fit:contain;background:#203036}
.pair img{min-width:0}
.pair .status{display:grid;place-items:center;font-size:13px;font-weight:500;line-height:1.35;color:white;text-align:center;padding:8px}
.pair .status[hidden],.pager[hidden]{display:none}
.pager{display:flex;align-items:center;justify-content:center;gap:14px;padding:0 0 28px}
.pager button{border:1px solid #becfca;color:#106761;background:white;border-radius:8px;padding:9px 13px;font:inherit;font-weight:650;cursor:pointer}
.pager button:disabled{opacity:.55;cursor:default}
.pager span{font-variant-numeric:tabular-nums}
small{overflow-wrap:anywhere}
@media(max-width:480px){.pager{gap:9px;font-size:14px}.pager button{padding:9px 10px}}
</style></head>
<body><header><nav><a href="${host}/revizia">← Revízia budov</a><span>Rimavská Sobota · ${revision}</span></nav>
<h1>Porovnanie fasád</h1>
<p class="description">Vľavo je ${local?'výrez z panorámy':'fotografický podklad'}, vpravo schéma modelu. Farby schémy odlišujú materiály. Porovnaj polohu okien, vstupov a striech. ${local?'':'Fotoprojekcia je narovnaná podľa pôvodnej steny. Výrez môže končiť pod strechou. '}Pri označení „Foto + sken“ pochádza časť obrazu z merania LiDAR. Výsledok merania budovy nepotvrdzuje vizuálnu zhodu.</p>
<div class="tools"><input type="search" aria-label="Ulica alebo číslo budovy" placeholder="Hľadať ulicu alebo RS číslo">
<select id="state" aria-label="Výsledok merania"><option value="">Všetky merania</option><option value="review">S nálezom</option><option value="ok">Bez nálezu</option></select>
${local?'':`<select id="source" aria-label="Typ podkladu"><option value="">Všetky podklady</option><option value="camera">Výrezy z panorám</option><option value="atlas">Fotoprojekcie</option><option value="reference">Iba podklad</option></select>`}
<output aria-live="polite"></output></div></header>
<main><section aria-label="Dvojice fasád" tabindex="-1"></section>
<div class="pager" hidden><button id="prev">← Späť</button><span></span><button id="next">Ďalej →</button></div>
</main>
<script>
const records=${JSON.stringify(items.map(({id,wall,k,b,name,model,file,source,rect})=>{
  const issue=b.status==='review', reference=source==='reference', camera=source==='camera';
  const src=local?'data:image/jpeg;base64,'+load('public/textures/'+file).toString('base64'):'/textures/'+file;
  const caption=camera?(views[k].composite?'Foto + sken':'Panoráma'):'Fotoprojekcia';
  const compare='/?budovy='+id+'&amp;stena='+wall;
  const evidence=camera?`<img loading="lazy" alt="${caption}" src="${src}">`:
    `<span class="status">Načítavam…</span><canvas aria-label="Fotoprojekcia" role="img" hidden data-file="${src}?v=32" data-rect="${rect.join(',')}"></canvas>`;
  const href=host+(reference?'/revizia?id='+id:compare);
  const title=reference?'Otvoriť podklad':'Porovnať stenu '+wall+' na budove '+id;
  const html=`<article data-id="${id}" data-state="${b.status}">
  <div class="top"><h2 title="${name}">${name}</h2><strong class="${issue?'issue':''}">${issue?'S nálezom':'Bez nálezu'}</strong></div>
  <small>RS_${id} · stena ${wall}</small>
  <a class="pair" aria-label="${title}" href="${href}">${evidence}${reference?'<span class="status">Táto snímka je už textúrou v hre.</span>':`<img loading="lazy" alt="Schéma" src="data:image/png;base64,${model}">`}</a>
  <div class="captions"><span>${caption}</span><span>${reference?'Bez nezávislého porovnania':'Schéma modelu'}</span></div>
  <footer><a href="${host}/revizia?id=${id}">Merania</a>${reference?'':`<a href="${href}">Porovnať v 3D →</a>`}</footer>
</article>`;
  return {id,name,state:b.status,source,html};
})).replaceAll('<','\\u003c')};
const search=document.querySelector('input'), state=document.querySelector('#state'), source=document.querySelector('#source');
const grid=document.querySelector('section'), pager=document.querySelector('.pager');
const back=document.querySelector('#prev'), next=document.querySelector('#next');
const fold=s=>s.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/[^a-z0-9]/g,'');
const names=records.map(a=>fold(a.name+' rs'+a.id));
const params=new URLSearchParams(location.search);
search.value=params.get('q')||'';
state.value=params.get('stav')||'';
if(source)source.value=params.get('zdroj')||'';
let page=0,shown=[],busy=0;
const pageSize=${local?items.length:24};
// Only decode visible atlas images. Cap the number of large bitmaps
// retained during fast scrolling or repeated filter changes.
const pending=new Set();
async function pump(){
  while(pending.size&&busy<2){
    const c=pending.values().next().value;
    pending.delete(c);
    if(!c.isConnected)continue;
    busy++;
    draw(c).finally(()=>{busy--;pump();});
  }
}
async function draw(c){
  const img=new Image(),label=c.previousElementSibling;
  try {
    img.src=c.dataset.file;
    await img.decode();
    if(!c.isConnected)return;
    const [u,v,p,q]=c.dataset.rect.split(',').map(Number);
    const x=Math.floor(u*img.width),y=Math.floor((1-q)*img.height);
    c.width=Math.ceil(p*img.width)-x;
    c.height=Math.ceil((1-v)*img.height)-y;
    c.getContext('2d').drawImage(img,x,y,c.width,c.height,0,0,c.width,c.height);
    label.hidden=true;c.hidden=false;
  }catch{
    label.textContent='Podklad sa nepodarilo načítať.';
  }
}
const watch=new IntersectionObserver(entries=>{
  for(const entry of entries){
    const c=entry.target.querySelector('canvas');if(!c)continue;
    if(entry.isIntersecting&&c.isConnected){
      watch.unobserve(entry.target);
      pending.add(c);
    }else pending.delete(c);
  }
  pump();
},{rootMargin:'180px'});
function render(n,move){
  const pages=Math.ceil(shown.length/pageSize);
  page=Math.max(0,Math.min(pages-1,Number.isSafeInteger(n)?n:0));
  pending.clear();watch.disconnect();
  grid.innerHTML=shown.slice(page*pageSize,(page+1)*pageSize).map(r=>r.html).join('');
  for(const c of grid.querySelectorAll('canvas'))watch.observe(c.parentElement);
  pager.hidden=pages<2;
  pager.querySelector('span').textContent=(page+1)+' / '+pages;
  back.disabled=page===0;next.disabled=page>=pages-1;
  if(source){
    const ps=new URLSearchParams();
    if(search.value)ps.set('q',search.value);
    if(state.value)ps.set('stav',state.value);
    if(source.value)ps.set('zdroj',source.value);
    if(page)ps.set('strana',page+1);
    history.replaceState(null,'',location.pathname+(ps.size?'?'+ps:''));
  }
  if(move){grid.focus({preventScroll:true});grid.scrollIntoView();}
}
function filter(first=0){
  const q=fold(search.value);
  const id=/^rs([0-9]+)$/.exec(q)?.[1];
  shown=records.filter((r,j)=>(id?String(r.id)===id:names[j].includes(q))&&(!state.value||r.state===state.value)&&(!source?.value||r.source===source.value));
  const ids=new Set(shown.map(r=>r.id));
  document.querySelector('output').textContent=shown.length?'Zábery '+shown.length+' / ${items.length} · Budovy '+ids.size+' / ${total}':'Žiadna zhoda';
  render(first,false);
}
search.addEventListener('input',()=>filter());state.addEventListener('change',()=>filter());
source?.addEventListener('change',()=>filter());
back.onclick=()=>render(page-1,true);next.onclick=()=>render(page+1,true);
filter(Number(params.get('strana'))-1);
</script></body></html>\n`;
}

writeFileSync(new URL('../public/porovnanie.html',import.meta.url),page(false));
if(offline)writeFileSync(offline,page(true));
console.log({revision,buildings:size(records),views:records.length,camera:Object.keys(views).length});

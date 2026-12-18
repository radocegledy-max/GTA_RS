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
const records=Object.keys(views).map(k=>{
  const [id,wall]=k.split('_').map(Number);
  const b=city.buildings.find(o=>o.id===id);
  assert(b?.photoCrops.includes(wall),k);
  return {id,wall,k,b,name:clean(b.address||b.name||'Budova '+id),model:diagram(k)};
}).sort((a,b)=>a.name.localeCompare(b.name,'sk',{numeric:true})||a.wall-b.wall);
const total=new Set(records.map(r=>r.id)).size;
function page(local){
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
</style></head>
<body><header><nav><a href="${host}/revizia">← Revízia budov</a><span>Rimavská Sobota · ${revision}</span></nav>
<h1>Porovnanie fasád</h1>
<p class="description">Vľavo je výrez z panorámy, vpravo schéma 3D modelu. Pri označení „Foto + sken“ vyplňujú časť snímky farby z merania LiDAR. Porovnaj polohu okien, vstupov a striech. Farby schémy rozlišujú materiály. Reklamné plochy sú bez grafiky. Nález sa týka merania budovy. Ani výsledok bez nálezu nezaručuje zhodu so záberom.</p>
<div class="tools"><input type="search" aria-label="Ulica alebo číslo budovy" placeholder="Hľadať ulicu alebo RS číslo">
<select aria-label="Výsledok merania"><option value="">Všetky merania</option><option value="review">S nálezom</option><option value="ok">Bez nálezu</option></select>
<output aria-live="polite"></output></div></header>
<main><section aria-label="Dvojice fasád">${records.map(({id,wall,k,b,name,model})=>{
  const issue=b.status==='review';
  const file='public/textures/wall-reviews/'+k+'.jpg';
  const src=local?'data:image/jpeg;base64,'+load(file).toString('base64'):file.slice(6);
  return `<article data-id="${id}" data-state="${b.status}">
  <div class="top"><h2 title="${name}">${name}</h2><strong class="${issue?'issue':''}">${issue?'S nálezom':'Bez nálezu'}</strong></div>
  <small>RS_${id} · stena ${wall}</small>
  <a class="pair" aria-label="Porovnať stenu ${wall} na budove ${id}" href="${host}/?budovy=${id}&amp;stena=${wall}"><img loading="lazy" alt="Panoráma" src="${src}"><img loading="lazy" alt="Schéma" src="data:image/png;base64,${model}"></a>
  <div class="captions"><span>${views[k].composite?'Foto + sken':'Fotografia'}</span><span>Schéma modelu</span></div>
  <footer><a href="${host}/revizia?id=${id}">Merania</a><a href="${host}/?budovy=${id}&amp;stena=${wall}">Porovnať v 3D →</a></footer>
</article>`;}).join('\n')}</section></main>
<script>
const cards=[...document.querySelectorAll('article')], search=document.querySelector('input'), state=document.querySelector('select');
const fold=s=>s.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/[^a-z0-9]/g,'');
const names=cards.map(a=>fold(a.querySelector('h2').textContent+' rs'+a.dataset.id));
function filter(){
  const q=fold(search.value),ids=new Set();let n=0;
  cards.forEach((card,j)=>{
    card.hidden=!names[j].includes(q)||!!(state.value&&card.dataset.state!==state.value);
    if(!card.hidden){n++;ids.add(card.dataset.id);}
  });
  document.querySelector('output').textContent=n?'Zábery '+n+' / ${records.length} · Budovy '+ids.size+' / ${total}':'Žiadna zhoda';
}
search.addEventListener('input',filter);state.addEventListener('change',filter);filter();
</script></body></html>\n`;
}
writeFileSync(new URL('../public/porovnanie.html',import.meta.url),page(false));
if(offline)writeFileSync(offline,page(true));
console.log({revision,buildings:total,views:records.length});

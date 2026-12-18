from pathlib import Path
from base64 import b64encode
import re,gzip
root=Path('./public')
page=(root/'parcely.html').read_text()
css=(root/'parcely.css').read_text()
js=(root/'parcely.js').read_text()
def base(data):
    return b64encode(data).decode('ascii')
files=['rs-parcels.json','rs-city-map.json','rs-building-parcels.json','rs-kataster.geojson','rs-kataster.csv','rs-stavby.geojson']
tags=[]
for name in files:
    data=(root/'data'/name).read_bytes()
    tags.append('<script type="application/octet-stream" id="file-'+name+'">'+base(gzip.compress(data,compresslevel=5,mtime=0))+'</script>')
    print(name,len(data),len(tags[-1]),flush=True)
tags.append('<script type="application/octet-stream" id="jpg">'+base((root/'textures/RS_Orthophoto_2048.jpg').read_bytes())+'</script>')
for name in ['Sobotka','South']:
    tags.append('<script type="application/octet-stream" id="jpg-'+name+'">'+base((root/f'textures/RS_{name}_Ortho.jpg').read_bytes())+'</script>')
js=js.replace("texture.src='/textures/RS_'+name+'_Ortho.jpg';","texture.src='data:image/jpeg;base64,'+el('jpg-'+name).textContent;")
css+="""
#buildings button, #related button{
  cursor:pointer;background:#dcedea;color:#154e47;font-size:13px;
  padding:7px 10px;border:1px solid transparent;
}
#buildings button[aria-pressed=true]{background:#11564c;color:white}
#related{margin-top:10px;font-size:13px}
#related button{margin:2px; padding:4px 8px}
#related button:hover,#buildings button:hover{border-color:#187f72}
#buildingInfo{margin:10px 0}
#links-title{font-size:13px;font-weight:600;color:#2c635d}
#network{display:flex;align-items:center;gap:7px;margin:12px 0;font-size:14px;cursor:pointer}
#exportMsg{font-size:12px;color:#0a5847}
#downloads{scroll-margin:20px}
#source{max-width:92%;text-align:right}
"""
page=page.replace('<link rel="stylesheet" href="/parcely.css">','<style>'+css+'</style>').replace('<script type="module" src="/parcely.js"></script>','')
page=page.replace('<div class="top"><a href="/">← Do mesta</a><a href="/pokrytie.html">Fasády →</a></div>','''<div class="top"><span id="links-title">31 093 parciel</span><a id="exportLink" href="#downloads">Stiahnuť dáta ↓</a></div>''')
page=page.replace('<a id="model">Zobraziť v 3D</a>','')
page=page.replace('<a id="origin"', '<a id="origin" title="Vyžaduje internet"')
page=page.replace('<div id="buildings"></div>','<div id="buildings"></div><div id="buildingInfo" role="status"></div><div id="related"></div>')
page=page.replace('<div role="status" id="status">','<label id="network"><input id="live" type="checkbox">Podrobné ortofoto ZBGIS online</label><div role="status" id="status">')
page=page.replace('<footer>', '''<footer id="downloads"><div id="exportMsg" role="status"></div>''')
page=page.replace('Mapa je informatívna.', '''Mapa je informatívna. Na prezeranie parciel a stiahnutie údajov nepotrebuješ internet. Podrobné ortofoto, ESKN a externé odkazy vyžadujú internetové pripojenie.''')
page=re.sub(r'<a download href="/data/([^"]+)">',r'<a href="#downloads" data-file="\1">',page)
js=js[:js.index('async function load(file)')]+"""
function packed(name){
  const encoded=el('file-'+name).textContent;
  const bytes=new Uint8Array(encoded.length/4*3);
  let length=0;
  for(let pos=0;pos<encoded.length;pos+=65536){
    const block=atob(encoded.slice(pos,pos+65536));
    for(let i=0;i<block.length;i++)bytes[length++]=block.charCodeAt(i);
  }
  const stream=new Blob([bytes.subarray(0,length)]).stream().pipeThrough(new DecompressionStream('gzip'));
  const mime=name.endsWith('.csv')?'text/csv;charset=utf-8':name.endsWith('.geojson')?'application/geo+json':'application/json';
  return new Response(stream,{headers:{'Content-Type':mime}});
}
async function load(file){
  return packed(file+'.json').json();
}
let highlighted, related;
el('exportLink').onclick=e=>{e.preventDefault();el('downloads').scrollIntoView({block:'end'});};
for(const link of document.querySelectorAll('[data-file]')){
  link.onclick=async event=>{
    event.preventDefault();
    const file=link.dataset.file;
    if(link.getAttribute('aria-busy')==='true')return;
    link.setAttribute('aria-busy','true');
    const status=el('exportMsg');
    status.textContent='Pripravujem '+file+'…';
    try{
      const data=await packed(file).blob();
      const url=URL.createObjectURL(data);
      const anchor=document.createElement('a');
      anchor.download=file;
      anchor.href=url;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      status.textContent='Súbor '+file+' je pripravený.';
      setTimeout(()=>URL.revokeObjectURL(url),90000);
    }catch{
      status.textContent='Dáta nemožno načítať. Otvor súbor v aktuálnom prehliadači.';
    }finally{link.removeAttribute('aria-busy');}
  };
}
function pickBuilding(link,id){
  const b=buildings[id];
  if(!b)return;
  for(const node of el('buildings').children)node.setAttribute('aria-pressed',String(node===link));
  highlighted=b;
  el('houseLayer').checked=true;
  cx=b.x;cz=b.z;
  zoom=Math.min(20,.64*w/Math.max(1,b.right-b.left),.56*h/Math.max(1,b.bottom-b.top));
  const others=(related[id]||[]).filter(key=>key!==selected.id && byID.has(key));
  const info=el('buildingInfo');
  info.textContent='Pôdorys RS_'+String(id).padStart(4,'0')+' je na mape zvýraznený modrou.';
  el('related').replaceChildren();
  if(others.length){
    el('related').append('Ďalšie parcely tejto budovy',document.createElement('br'));
    for(const key of others){
      const p=byID.get(key),btn=document.createElement('button');
      btn.textContent=p.reg+' '+p.no;
      btn.title=p.ku;
      btn.onclick=()=>choose(p);
      el('related').append(btn);
    }
  }
  schedule();
}
""" + js[js.index('backdrop();\ntry{'):]
js=js.replace("const address = new URLSearchParams(location.search).get('id');","const params=new URLSearchParams(location.hash.slice(1)||location.search);\nconst address=params.get('id');")
js=js.replace("if(save)history.replaceState(null,'','?id='+encodeURIComponent(item.id));","if(save)remember('id='+encodeURIComponent(item.id));")
js=js.replace("history.replaceState(null,'',location.pathname+'?register='+reg);","remember('register='+reg);")
js=js.replace("new URLSearchParams(location.search).get('register')","params.get('register')")
js=js.replace("const example =", """function remember(fragment){
  try{history.replaceState(null,'','#'+fragment);}catch{/* Some local file viewers restrict URL updates. */}
}
const example =""")
js=js.replace("  el('model').href='/?obec=1&id='+encodeURIComponent(item.id);","  highlighted=null;\n  el('buildingInfo').replaceChildren();\n  el('related').replaceChildren();")
js=js.replace("  selected=null;", "  selected=null;highlighted=null;")
js=js.replace("""    const link=document.createElement('a');
    link.href='/?budovy='+id;
    link.textContent=(buildings[id]?.n || 'RS_'+String(id).padStart(4,'0'))+' →';""","""    const link=document.createElement('button');
    link.type='button';
    link.setAttribute('aria-pressed','false');
    link.textContent=(buildings[id]?.n?buildings[id].n+' · ':'')+'RS_'+String(id).padStart(4,'0');
    link.onclick=()=>pickBuilding(link,id);""")
js=js.replace("  ctx.restore();\n  ctx.font=", """  if(highlighted && el('houseLayer').checked){
    ctx.fillStyle='#008fdd70';ctx.strokeStyle='#6be3ff';ctx.lineWidth=3/zoom;
    ctx.fill(highlighted.path);ctx.stroke(highlighted.path);
  }
  ctx.restore();
  ctx.font=""")
js=js.replace("if(current){","if(current&&el('live').checked){")
js=js.replace("zoom,w,h,el('orthoLayer').checked].join()", "zoom,w,h,el('orthoLayer').checked,el('live').checked].join()")
js=js.replace("  el('source').textContent='Načítavam ortofoto ZBGIS…';","""  if(!el('live').checked){
    el('credit').replaceChildren('Podklad centra · Esri',document.createElement('br'));
    el('source').textContent='Ortofoto centra · Esri · ÚGKK SR';
    return;
  }
  el('source').textContent='Načítavam ortofoto ZBGIS…';""")
js=js.replace("img.src='/textures/RS_Orthophoto_2048.jpg';", "img.src='data:image/jpeg;base64,'+el('jpg').textContent;")
js=js.replace("  const [data,osm]=await Promise.all([load('rs-parcels'),load('rs-city-map')]);","""  el('live').onchange=()=>{
    if(el('live').checked)el('orthoLayer').checked=true;
    schedule();
  };
  if(!('DecompressionStream' in window))throw Error('Upgrade browser');
  const [data,osm,links]=await Promise.all([load('rs-parcels'),load('rs-city-map'),load('rs-building-parcels')]);
  related=links;""")
js=js.replace("Mapové dáta sa nepodarilo načítať. Obnov stránku.","Mapové dáta sa nepodarilo načítať. Otvor súbor v aktuálnej verzii prehliadača Chrome, Edge, Firefox alebo Safari.")
assert '/?budovy=' not in js and 'obec=1' not in js
page=page.replace('</body>', '\n'.join(tags)+'\n<script type="module">\n'+js+'\n</script>\n</body>')
dest=Path('RS-parcely.html')
dest.write_text(page)
print(dest,dest.stat().st_size)

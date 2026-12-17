"""Generate an interactive survey coverage map from the import report."""
from collections import Counter
import html,json,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'public'
def read(file):
    return json.loads((root/'data'/(file+'.json')).read_text())
manifest=read('rs-scan-facades')
scans=set(manifest['facades'])
photos=set(json.loads(Path(sys.argv[1]).read_text())['scores']) & scans
photos.update(manifest.get('surveyViews',{}))
photos.add('2795_3')
manifest['photoKeys']=sorted(photos)
(root/'data/rs-scan-facades.json').write_text(json.dumps(manifest,separators=(',',':')))
models={b['i']:b for b in read('rs-buildings-3d')}
osm=read('rimavska-sobota-osm')
labels=['Fotografia','Farby zo skenu','Typový materiál','Iba pôdorys OSM','Model Teátria']
colors=['#007765','#347ab6','#b17930','#777f90','#964d7b']
counts=Counter()
paths=[]
for i,raw in enumerate(osm['buildings']):
    b=models.get(i,raw)
    keys={f'{i}_{j}' for j in range(len(b['p']))}
    group=4 if i==2351 else 3 if i not in models else 0 if photos&keys else 1 if scans&keys else 2
    counts[group]+=1
    name=html.escape(raw.get('n') or 'Budova',quote=True)
    label=f"{name} · RS_{i:04d} · {labels[group]} · steny s fotografiou {len(photos&keys)}"
    points=' '.join(f'{x},{y}' for x,y in b['p'])
    paths.append(f'<polygon data-id="{i}" fill="{colors[group]}" points="{points}"><title>{label}</title></polygon>')
legend=''.join(f'<span style="color:{color}">● {label} <b>{counts[i]}</b></span>' for i,(label,color) in enumerate(zip(labels,colors)))
print(counts)
page="""<!doctype html><html lang="sk"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="data:,"><title>Pokrytie fasád | Rimavská Sobota</title>
<style>body{margin:0;font:15px/1.5 system-ui;color:#172e3b;background:#eff2f4;display:flex;flex-direction:column;height:100dvh}
header,footer{padding:14px 4%;background:white}h1{font-size:21px;margin:0 0 6px}span{margin-right:20px;display:inline-block}
svg{width:100%;flex:1;min-height:0;touch-action:none;cursor:grab}polygon{cursor:pointer}polygon:hover{fill:#e53e67}
button{float:right;padding:8px 14px;background:white;border:1px solid #ccd4dc;border-radius:8px;cursor:pointer;margin-left:6px}</style>
<header><button id="reset">Celé mesto</button><button id="plus">+</button><button id="minus">−</button>
<h1>Rimavská Sobota · pokrytie fasád</h1>"""+legend+"""
<div>Farba označuje najlepší dostupný podklad aspoň na jednej stene. Kliknutím otvoríš budovu v aplikácii.</div></header>
<svg viewBox="-2100 -2100 4200 4200">"""+''.join(paths)+"""</svg>
<footer>Kolieskom približuj a ťahaním posúvaj mapu.</footer>
<script>
const svg=document.querySelector('svg'),v=svg.viewBox.baseVal,info=document.querySelector('footer');
function point(e){return new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse())}
function zoom(p,f){
 if(v.width*f<35||v.width*f>6000)return;
 v.x=p.x+(v.x-p.x)*f;v.y=p.y+(v.y-p.y)*f;v.width*=f;v.height*=f;
}
document.querySelector('#reset').onclick=()=>svg.setAttribute('viewBox','-2100 -2100 4200 4200');
for(const [id,f] of [['plus',.6],['minus',1.5]])document.getElementById(id).onclick=()=>zoom({x:v.x+v.width/2,y:v.y+v.height/2},f);
svg.onwheel=e=>{e.preventDefault();zoom(point(e),e.deltaY>0?1.2:1/1.2)};
let start;
svg.onpointerdown=e=>{start=e;svg.setPointerCapture(e.pointerId)};
svg.onpointermove=e=>{
 if(!start){if(e.target.dataset.id) info.textContent=e.target.textContent;return}
 const a=point(start),b=point(e);v.x+=a.x-b.x;v.y+=a.y-b.y;
};
svg.onpointercancel=()=>start=null;
svg.onpointerup=e=>{
 const id=start?.target.dataset.id;
 if(id&&Math.hypot(start.clientX-e.clientX,start.clientY-e.clientY)<5){
   if(location.protocol.startsWith('http'))location.href='/?budovy='+id;
   else info.textContent=start.target.textContent;
 }
 start=null;
};
</script></html>"""
(root/'pokrytie.html').write_text(page)

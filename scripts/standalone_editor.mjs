// Bundle the same viewer, project data and unmodified texture files in one HTML document.
// Run from the repository root with node scripts/standalone_editor.mjs output.html
import {build} from 'esbuild';
import {readFileSync as read, writeFileSync} from 'node:fs';
import {extname} from 'node:path';
import {OROL_ID,orolRaw} from '../src/engine/ciernyOrol.js';
import west from '../src/data/sobotka.json' with {type:'json'};

const out=process.argv[2] || 'RS-budovy.html';
const names=['rimavska-sobota-osm','rimavska-sobota-dem','rs-buildings-3d','rs-scan-facades','rs-bu','rs-building-parcels','rs-height-estimates'];
const data=Object.fromEntries(names.map(name=>[name,JSON.parse(read('public/data/'+name+'.json'))]));
const buildings=data['rimavska-sobota-osm'].buildings;
if(buildings.length===OROL_ID)buildings.push(orolRaw);
const files=[...read('src/engine/materials.js','utf8').matchAll(/['"]([\w.-]+\.(?:jpg|png|webp))['"]/g)].map(m=>m[1]);
files.push(...data['rs-scan-facades'].atlases.map(n=>'scan-atlases/'+n));
const images={};
for(const name of new Set(files)){
  const mime={'.jpg':'jpeg','.png':'png','.webp':'webp'}[extname(name)];
  images['/textures/'+name]='data:image/'+mime+';base64,'+read('public/textures/'+name).toString('base64');
}
const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
  import { DefaultLoadingManager } from 'three';
  import { openEditor } from './src/engine/editor.js';
  const assets = JSON.parse(document.getElementById('payload').textContent);
  DefaultLoadingManager.setURLModifier(url=>assets.images[url.split('?')[0]] || url);
  openEditor(assets.data).catch(e=>{
    console.error(e);
    document.body.textContent='Editor potrebuje podporu WebGL 2. Skontroluj hardvérovú akceleráciu v prehliadači.';
  });`},minify:true,write:false,bundle:true,outdir:'inline',loader:{'.jpg':'dataurl'}});
const js=bundle.outputFiles.find(f=>f.path.endsWith('.js')).text;
const css=bundle.outputFiles.find(f=>f.path.endsWith('.css')).text;
writeFileSync(out,`<!doctype html><html lang="sk"><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Budovy · Rimavská Sobota</title><link rel="icon" href="data:,">
<style>*{box-sizing:border-box}body{margin:0;overflow:hidden;font:16px system-ui}main>canvas{display:block}${css}</style>
<body><p>Načítavam budovy…</p>
<script id="payload" type="application/json">${JSON.stringify({data,images}).replaceAll('<','\\u003c')}</script>
<script>${js.replace(/<\/script/gi,'<\\/script')}</script></body></html>`);
console.log('Bundled', buildings.length + west.length, 'buildings and',Object.keys(images).length,'textures');

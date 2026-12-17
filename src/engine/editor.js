import {liveWeather} from './liveWeather.js';
import {weatherLight,streetWeather} from './weatherLight.js';
import {setApartmentTime} from './apartmentLights.js';
import { installScanInspector } from './inspectScan.js';
import wallDetails from '../data/rs-wall-details.json' with { type: 'json' };
import { createTeatrium, createCatholicChurch, createReformedChurch, churchTips } from './landmarks.js';
import { useMeasuredHeights } from './surveyHeights.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { DemField } from './dem.js';
import { BucketBuilder } from './city.js';
import { createMaterialLibrary } from './materials.js';
import { buildLoD3Buildings } from './buildings3d.js';
import { applyPhotoBuildings } from './photoBuildings.js';
import { applyHeights, saveHeight } from './heights.js';
import './editor.css';

export async function openEditor(embedded) {
  const offline = !!embedded;
  const data = async name => offline ? embedded[name] : (await fetch('/data/'+name+'.json?v=32')).json();
  const [osm, elevation, models, scan, survey, links, estimates] = await Promise.all(
    ['rimavska-sobota-osm','rimavska-sobota-dem','rs-buildings-3d','rs-scan-facades','rs-bu','rs-building-parcels','rs-height-estimates']
      .map(data));
  const photos = new Set(scan.photoKeys || []);
  const dem = new DemField(elevation);
  useMeasuredHeights(models,survey,scan.facades,estimates);
  const items = new Map(models.map(b => [b.i,b]));
  const renderer = new THREE.WebGLRenderer({antialias:true});
  document.body.className = 'rs-editor';
  document.body.innerHTML = `
    <aside>${offline ? '<b>Rimavská Sobota</b>' : '<a href="/">← Späť do mesta</a>'}
    <h1>Budovy</h1>${offline ? '<small>Samostatný editor · '+osm.buildings.length+' objektov</small>' : '<a href="/pokrytie.html">Mapa podkladov →</a>'}
    ${offline?'':'<div id="editor-weather"></div>'}
    <form id="lookup"><input placeholder="ID alebo názov" aria-label="ID alebo názov" required list="names"><datalist id="names"></datalist><button>Otvoriť</button></form>
    <div><button id="prev" aria-label="Predošlá">←</button><strong id="number"></strong><button id="next" aria-label="Ďalšia">→</button></div>
    <h2></h2><p id="origin"></p><section id="compare"></section><nav id="walls" aria-label="Detail fasád"></nav>
    <nav id="parcels"></nav><small id="source"></small>
    <label for="height">Výška po odkvap (m)</label>
    <form id="edit"><input id="height" type="number" step="any" min="2.5" max="100" required><button>Uložiť</button></form>
    <button id="reset">Obnoviť pôvodnú výšku</button>
    <p role="status"></p>
    ${offline ? '<small>Pôdorysy © OpenStreetMap contributors · ODbL<br>ÚGKK SR, INSPIRE CP a GKÚ Bratislava, ZBGIS · CC BY 4.0<br>Odtiene striech © GKÚ Bratislava, NLC<br>Väzby na parcely sú odhadnuté z prekrytia.</small>' : ''}
    </aside><main></main>
    <dialog id="wallDetail"><header><strong></strong><button>Zavrieť</button></header><canvas></canvas><small></small></dialog>`;
  const el = s=>document.querySelector(s);
  const stage = el('main');
  stage.append(renderer.domElement);
  const scene = new THREE.Scene();
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  scene.background = new THREE.Color(0xdce5eb);
  const camera = new THREE.PerspectiveCamera(36,1,.1,5000);
  const controls = new OrbitControls(camera,renderer.domElement);
  const light = new THREE.DirectionalLight(0xfff1de,2.35);
  light.position.set(6,9,4);
  const sky=new THREE.HemisphereLight(0xe4eeff,0xd9baa1,1.65);
  scene.add(light,sky);
  const draw = ()=> renderer.render(scene,camera);
  controls.addEventListener('change',draw);
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  const mats = createMaterialLibrary(renderer);
  const inspect=offline ? null : installScanInspector({scene, draw, host:el('#compare')});
  const facades = applyPhotoBuildings(models,mats,scan);
  const loader = new THREE.TextureLoader();
  const total = osm.buildings.length;
  const detail = el('#wallDetail');
  el('#wallDetail button').onclick = () => detail.close();
  function showWall(key, uv) {
    const [atlas, u0, v0, u1, v1] = uv;
    const texture = mats['scanAtlas_'+atlas]?.map?.image;
    if (!texture?.width) {
      el('[role=status]').textContent = 'Textúra sa ešte načítava. Skús znova o chvíľu.';
      return;
    }
    const canvas = el('#wallDetail canvas');
    const x = Math.floor(u0 * texture.width), y = Math.floor((1-v1) * texture.height);
    canvas.width = Math.ceil(u1 * texture.width) - x;
    canvas.height = Math.ceil((1-v0) * texture.height) - y;
    canvas.getContext('2d').drawImage(texture,x,y,canvas.width,canvas.height,0,0,canvas.width,canvas.height);
    el('#wallDetail strong').textContent = 'Podklad steny '+key;
    const frames = scan.surveyViews?.[key];
    el('#wallDetail small').textContent = frames?.length === 1 ? 'Premietnuté zo záberu '+frames[0] :
      frames || photos.has(key) || typeof atlas==='string' ? 'Projekcia z panorám a skenu' : 'Farby zo skenu';
    detail.showModal();
  }
  let id,root,live,frame,previous=0;
  let range=1;
  const effects=streetWeather(scene,camera,mats);
  function illuminate(){
    if(!root)return;
    const state=root.visible?live:null;
    const mood=state?weatherLight(state):null;
    const aim=mood ? new THREE.Vector3().setFromSphericalCoords(1,
      THREE.MathUtils.degToRad(90-mood.elevation),THREE.MathUtils.degToRad(mood.azimuth)) :
      new THREE.Vector3(.9,1.4,.62).normalize();
    light.position.copy(light.target.position).addScaledVector(aim,range*3);
    light.color.setHex(mood?.sunColor??0xfff1de);
    light.intensity=mood?.sunIntensity??2.35;
    sky.color.setHex(mood?.hemiSky??0xe4eeff);
    sky.groundColor.setHex(mood?.hemiGround??0xd9baa1);
    sky.intensity=mood?mood.hemiIntensity*1.35:1.65;
    scene.background.setHex(mood?.fogColor??0xdce5eb);
    setApartmentTime(mood);
    effects.set(state);
    cancelAnimationFrame(frame);
    if(state?.rain || state?.snow){
      const animate=now=>{
        effects.update(Math.min(.08,(now-previous)/1000));
        previous=now;
        draw();
        frame=requestAnimationFrame(animate);
      };
      frame=requestAnimationFrame(animate);
    }
    draw();
  }
  function show(index, reframe=true) {
    id = (index+total)%total;
    if (!offline) history.replaceState(null,'','?budovy='+id);
    const raw = osm.buildings[id];
    const y = dem.heightAt(...raw.p[0]);
    const b = {...(items.get(id) ?? {i:id,p:raw.p,yg:y,y0:y,h:raw.h||5,c:raw.t,w:'plasterClean',r:'roofSlate',rf:{m:'flat'}})};
    const church = id===2165 ? createCatholicChurch : id===2099 ? createReformedChurch : null;
    const landmark = id===2351 ? createTeatrium : church;
    if (church) b.h=churchTips[id];
    if(id===2351) b.h=survey[id]?.h ?? 5;
    applyHeights([b]);
    const parcels = el('#parcels');
    parcels.replaceChildren();
    for(const ref of links[id]||[]){
      const a=document.createElement('a');
      const [code, parcel] = ref.slice(0,-2).split('_');
      a.href=offline ? 'https://zbgis.skgeodesy.sk/mapka/sk/kataster/detail/kataster/parcela-'+ref.at(-1).toLowerCase()+'/'+code+'/'+parcel.replace('/','_') :
        '/parcely.html?id='+encodeURIComponent(ref);
      if (offline) { a.target='_blank'; a.rel='noopener noreferrer'; }
      a.textContent='Parcela '+ref.at(-1)+' '+parcel+' →';
      a.title='Priestorový prekryv v k. ú. '+ref.split('_')[0];
      parcels.append(a);
    }
    const match=survey[id];
    el('#height').min=b.zbgis || b.estimate || b.calibrated ? '1' : '2.5';
    el('#source').textContent=b.estimate ?
      'Odhad výšky podľa '+({photo:'odkvapu na fotografii',scan:'bodov LiDAR',wall:'zvislého profilu LiDAR',peak:'vrcholu ZBGIS a tvaru strechy',bu_group:'skupiny stavieb ZBGIS'}[b.estimate.source])+' · '+b.estimate.h+' m' :
      b.zbgis ? 'Výška ZBGIS po vrchol '+match.h+' m' : match ? 'ZBGIS · výška po vrchol '+match.h+' m · zhoda pôdorysu '+Math.round(match.iou*100)+' %' : '';
    if(b.surveyRidge)el('#source').textContent+=' · hrebeň z LiDAR '+b.surveyRidge+' m nad ulicou';
    el('label').textContent=church?'Výška po vrchol veže (m)':id===2351?'Výška po strechu (m)':'Výška po odkvap (m)';
    el('#number').textContent = 'RS_'+String(id).padStart(4,'0');
    el('h2').textContent = raw.n || 'Budova '+id;
    const refs = [];
    el('#walls').replaceChildren();
    b.p.forEach((p,i)=>{
      const key=id+'_'+i, uv=facades.facades[key];
      if (!uv || (b.f?.[i] & 1)) return;
      refs.push(uv);
      // The Billa panorama is rendered on a row of adjacent panels.
      if (typeof uv[0] === 'string' && uv[1] !== 0) return;
      const button = document.createElement('button');
      button.textContent = 'Stena '+i;
      button.title = 'Zobraziť podklad '+key;
      button.onclick = ()=>showWall(key,typeof uv[0]==='string'?[uv[0],0,0,1,1]:uv);
      el('#walls').append(button);
    });
    el('#origin').textContent = church ? 'Poloha a strecha podľa LiDAR. Koniec veže je odhadnutý. ZBGIS môže uvádzať výšku inej časti stavby.' : id===2351 ? 'Teátrium · model podľa obrysu ZBGIS' : b.zbgis ? 'ZBGIS · úradný pôdorys a výška, typový vzhľad' : !items.has(id) ? 'Zjednodušený pôdorys OSM · iba náhľad' :
      b.p.some((_,i)=>photos.has(id+'_'+i)) || refs.some(([ref])=>scan.atlases[ref]?.startsWith('detail_') || typeof ref==='string') ? 'K dispozícii je panoráma' : refs.length ? 'K dispozícii je farebný sken' : 'Model s typovými materiálmi';
    if (id===2972) {
      el('#origin').textContent='Dva štíty vymodelované podľa skenu. Detaily okien a strechy sú odhadnuté.';
    } else if (items.has(id)) {
      el('#origin').textContent+=' · nezdokumentované otvory sú odhadnuté';
    }
    el('#height').value = b.h;
    for (const input of document.querySelectorAll('#edit *, #reset')) input.disabled = !landmark && !items.has(id);
    el('[role=status]').textContent = 'Ťahaním otáčaj, kolieskom približuj.';
    if (root) {
      scene.remove(root);
      root.traverse(o=>{ o.geometry?.dispose(); if(o.isInstancedMesh) o.dispose(); });
    }
    for (const [a] of refs) {
      const key = 'scanAtlas_'+a;
      if (mats[key]) continue;
      const map = loader.load('/textures/scan-atlases/'+scan.atlases[a]+'?v=32',draw);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      mats[key] = new THREE.MeshStandardMaterial({map,roughness:.8});
    }
    const builder = new BucketBuilder();
    root = landmark ? landmark(dem,mats,b.h) : buildLoD3Buildings([{...b,s:null}],dem,mats,builder,{addPolygon(){},addOrientedBox(){}},facades);
    builder.buckets.delete('parkingLot');
    builder.buckets.delete('sidewalk');
    renderer.clippingPlanes = [new THREE.Plane(new THREE.Vector3(0,1,0),-(landmark?root.position.y:(b.yg ?? b.y0)))];
    root.add(builder.buildMeshes(mats));
    scene.add(root);
    const extent=new THREE.Box3().setFromObject(root).getBoundingSphere(new THREE.Sphere());
    range=Math.max(5,extent.radius*1.1);
    light.target.position.copy(extent.center);
    scene.add(light.target);

    light.castShadow=true;
    light.shadow.mapSize.set(2048,2048);
    light.shadow.bias=-.00015;
    light.shadow.normalBias=.018;
    Object.assign(light.shadow.camera,{left:-range,right:range,top:range,bottom:-range,near:.1,far:range*6});
    light.shadow.camera.updateProjectionMatrix();
    inspect?.(b,root);
    if (reframe) {
      const sphere = new THREE.Box3().setFromObject(root).getBoundingSphere(new THREE.Sphere());
      controls.target.copy(sphere.center);
      // Fit the projected footprint and height, including the depth of the nearest corner.
      const candidates = b.p.map(([x,z],i)=>{
        const [u,v]=b.p[(i+1)%b.p.length], normal=new THREE.Vector3(z-v,0,u-x);
        const key=id+'_'+i;
        const score = photos.has(key) ? normal.length()+2000 :
          scan.facades[key] ? 1000+normal.length() :
          wallDetails.entrances[id]===i ? 500 : b.f?.[i]&2 ? normal.length() : 0;
        return {normal,score};
      }).sort((a,b)=>b.score-a.score);
      const front=candidates[0];
      const direction = id===2165 ? new THREE.Vector3(-.25,.25,1).normalize() :
        id===2099 ? new THREE.Vector3(1,.26,.12).normalize() :
        id===2351 ? new THREE.Vector3(1,.27,.12).normalize() :
        id===2972 ? new THREE.Vector3(.37,.23,1).normalize() :
        id===2802 ? new THREE.Vector3(.87,.15,.49).normalize() :
        front?.score && id!==2795 ? front.normal.normalize().applyAxisAngle(camera.up,.23).setY(.21).normalize() :
        new THREE.Vector3(.55,.32,-1).normalize();
      const right = new THREE.Vector3().crossVectors(camera.up,direction).normalize();
      const up = new THREE.Vector3().crossVectors(direction,right);
      const slope = Math.tan(camera.fov*Math.PI/360);
      const bounds = new THREE.Box3().setFromObject(root);
      let distance = 1;
      for (const [x,z] of b.p) for (const y of [bounds.min.y,bounds.max.y]) {
        const d = new THREE.Vector3(x,y,z).sub(sphere.center);
        const extent = Math.max(Math.abs(d.dot(right))/camera.aspect,Math.abs(d.dot(up)));
        distance = Math.max(distance,d.dot(direction)+1.2*extent/slope);
      }
      camera.position.copy(sphere.center).addScaledVector(direction,distance);
      controls.update();
    }
    illuminate();
  }
  function resize() {
    renderer.setSize(stage.clientWidth,stage.clientHeight);
    camera.aspect = stage.clientWidth/stage.clientHeight;
    camera.updateProjectionMatrix();
    draw();
  }
  resize();
  window.addEventListener('resize',resize);
  const initial = Number(new URLSearchParams(location.search).get('budovy') ?? (offline ? 2802 : 2795));
  show(Number.isInteger(initial)&&initial>=0&&initial<total ? initial : 2795);
  if(!offline){
    liveWeather([el('#editor-weather')],state=>{live=state;illuminate();});
    // A point inspection must always be free of weather particles.
    new MutationObserver(illuminate).observe(el('#compare'),{subtree:true,attributes:true,attributeFilter:['aria-pressed']});
  }
  THREE.DefaultLoadingManager.onLoad = draw;
  osm.buildings.forEach((b,i)=>{ if(b.n) el('#names').append(new Option(b.n,String(i))); });
  el('#lookup').onsubmit = e=>{
    e.preventDefault();
    const q = el('#lookup input').value.trim().toLowerCase().replace(/^rs_/,'');
    const i = /^\d+$/.test(q) ? Number(q) : osm.buildings.findIndex(b=>q && b.n?.toLowerCase().includes(q));
    if (i>=0 && i<total) show(i);
    else el('[role=status]').textContent = 'Budova sa nenašla.';
  };
  el('#prev').onclick = ()=>show(id-1);
  el('#next').onclick = ()=>show(id+1);
  function update(h) {
    try { saveHeight(id,h); }
    catch { el('[role=status]').textContent = 'Prehliadač nepovolil uloženie.'; return; }
    show(id);
    el('[role=status]').textContent = offline ? 'Zmena platí v tomto prehliadači pre tento súbor.' : 'Zmena platí v tomto prehliadači aj po návrate do mesta.';
  }
  el('#edit').onsubmit = e=>{ e.preventDefault(); update(el('#height').valueAsNumber); };
  el('#reset').onclick = ()=>update(null);
}

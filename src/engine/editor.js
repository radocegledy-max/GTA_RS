import {wallCamera,renderWall,captureWallPlans} from './wallComparison.js';
import crops from '../data/wall-reviews.json' with {type:'json'};
import blends from '../data/wall-blends.json' with {type:'json'};
const reviews={...crops,...blends};
import {openSite102} from './openSites102.js';
import {slabInfo105} from './sobotkaSlabs105.js';
import {coverSource104} from './sobotkaCovers104.js';
import {flatDetail103} from './sobotkaSolar103.js';
import measuredGates from '../data/west-gates.json' with {type:'json'};
import {catholicPlan} from './catholicChurch.js';
import {reformedPlan} from './reformedChurch.js';
import {blockInfo} from './blockLayout.js';
import {civicType} from './civicSurvey.js';
import addresses from '../data/addresses.json' with {type:'json'};
import {addOutbuildings} from './outbuildings.js';
import {OROL_ID,OROL_EAVE,orolRaw,createOrolModel} from './ciernyOrol.js';
import {historicElevation} from './historicFronts.js';
import {elevations} from './squareElevations.js';
import {createHekschov,HEKSCHOV_EAVE} from './hekschov.js';
import {liveWeather} from './liveWeather.js';
import {weatherLight,streetWeather} from './weatherLight.js';
import {setApartmentTime} from './apartmentLights.js';
import { installScanInspector } from './inspectScan.js';
import wallDetails from '../data/rs-wall-details.json' with { type: 'json' };
import { createTeatrium, createCatholicChurch, createReformedChurch, churchTips, createCivicBuilding, civicTops } from './landmarks.js';
import { useMeasuredHeights } from './surveyHeights.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { DemField } from './dem.js';
import { courtyardFlues } from './hurbanova2629.js';
import { BucketBuilder } from './city.js';
import { createMaterialLibrary } from './materials.js';
import { buildLoD3Buildings } from './buildings3d.js';
import { applyPhotoBuildings } from './photoBuildings.js';
import { applyHeights, saveHeight } from './heights.js';
import './editor.css';

export async function openEditor(embedded) {
  const offline = !!embedded;
  const data = async name => offline ? embedded[name] : (await fetch('/data/'+name+'.json?v=37')).json();
  const [osm, elevation, models, scan, survey, links, estimates] = await Promise.all(
    ['rimavska-sobota-osm','rimavska-sobota-dem','rs-buildings-3d','rs-scan-facades','rs-bu','rs-building-parcels','rs-height-estimates']
      .map(data));
  if(osm.buildings.length===OROL_ID) osm.buildings.push(orolRaw);
  links[OROL_ID] ??= ['852422_2060.C'];
  const photos = new Set(scan.photoKeys || []);
  const dem = new DemField(elevation);
  const sourcePlans=captureWallPlans(models);
  addOutbuildings(models,osm.buildings,dem);
  captureWallPlans(models,sourcePlans);
  const requestedWall=new URLSearchParams(location.search).get('stena');
  useMeasuredHeights(models,survey,scan.facades,estimates);
  const items = new Map(models.map(b => [b.i,b]));
  const renderer = new THREE.WebGLRenderer({antialias:true});
  document.body.className = 'rs-editor';
  document.body.innerHTML = `
    <aside>${offline ? '<b>Rimavská Sobota</b>' : '<a href="/">← Späť do mesta</a>'}
    <h1>Budovy</h1>${offline ? '<small>Samostatný editor · '+osm.buildings.length+' objektov</small>' : '<a href="/revizia.html">Revízia mesta</a> · <a href="/pokrytie.html">Podklady</a>'}
    ${offline?'':'<div id="editor-weather"></div>'}
    <form id="lookup"><input placeholder="ID, adresa alebo názov" aria-label="ID, adresa alebo názov" required list="names"><datalist id="names"></datalist><button>Otvoriť</button></form>
    <div><button id="prev" aria-label="Predošlá">←</button><strong id="number"></strong><button id="next" aria-label="Ďalšia">→</button></div>
    <h2></h2><p id="model-address"></p><p id="origin"></p><section id="compare"></section><nav id="walls" aria-label="Detail fasád"></nav>
    <nav id="parcels"></nav><small id="source"></small>
    <label for="height">Výška po odkvap (m)</label>
    <form id="edit"><input id="height" type="number" step="any" min="2.5" max="100" required><button>Uložiť</button></form>
    <button id="reset">Obnoviť pôvodnú výšku</button>
    <p role="status"></p>
    ${offline ? '<small>Pôdorysy © OpenStreetMap contributors · ODbL<br>ÚGKK SR, INSPIRE CP a GKÚ Bratislava, ZBGIS · CC BY 4.0<br>Odtiene striech © GKÚ Bratislava, NLC<br>Väzby na parcely sú odhadnuté z prekrytia.</small>' : ''}
    </aside><main></main>
    <dialog id="wallDetail"><header><strong></strong><button>Zavrieť</button></header>
      <div id="wallWipe"><canvas aria-label="Podklad"></canvas><canvas id="wallModel" aria-label="3D model"></canvas></div>
      <label id="wallScrub"><span>Podklad</span><input type="range" min="0" max="100" value="50" aria-label="Podiel podkladu zľava"><span>Model</span></label>
      <small></small></dialog>`;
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
  const inspect=offline ? null : installScanInspector({scene, draw, host:el('#compare'),camera,controls,renderer});
  const facades = applyPhotoBuildings(models,mats,scan);
  const loader = new THREE.TextureLoader();
  const total = osm.buildings.length;
  const detail = el('#wallDetail');
  el('#wallDetail button').onclick = () => detail.close();
  const slider=el('#wallScrub input');
  slider.oninput=()=>el('#wallWipe').style.setProperty('--split',slider.value+'%');
  let wallRequest=0;
  function showWall(key, uv, image=null) {
    ++wallRequest;
    const [atlas, u0, v0, u1, v1] = uv;
    const texture = image ?? mats['scanAtlas_'+atlas]?.map?.image;
    if (!texture?.width) {
      el('[role=status]').textContent = 'Textúra sa ešte načítava. Skús znova o chvíľu.';
      return;
    }
    const canvas = el('#wallDetail canvas');
    const original=sourcePlans.get(id),edge=Number(key.split('_')[1]);
    // The Billa photo and its subdivided wall keys use a separate projection.
    const view=original?.p[edge] && id!==2795 && typeof atlas==='number'
      ? wallCamera(original,edge,image ? reviews[key] : undefined) : null;
    const x = Math.floor(u0 * texture.width), y = Math.floor((1-v1) * texture.height);
    const w=Math.ceil(u1*texture.width)-x, h=Math.ceil((1-v0)*texture.height)-y;
    const model=el('#wallModel'),wipe=el('#wallWipe');
    const aspect=view?.aspect ?? w/h;
    canvas.width=model.width=Math.max(1,Math.round(Math.min(1400,900*aspect)));
    canvas.height=model.height=Math.max(1,Math.round(canvas.width/aspect));
    wipe.style.setProperty('--ratio',aspect);
    canvas.getContext('2d').drawImage(texture,x,y,w,h,0,0,canvas.width,canvas.height);
    let comparison=!!view;
    if(view){
      try{renderWall(renderer,scene,view.camera,model);}
      catch(error){console.warn('Porovnanie steny',key,error);comparison=false;}
    }
    slider.value=50;slider.oninput();
    model.hidden=el('#wallScrub').hidden=!comparison;
    wipe.classList.toggle('comparing',comparison);
    el('#wallDetail strong').textContent = 'Podklad steny '+key;
    const frames = scan.surveyViews?.[key];
    el('#wallDetail small').textContent = image && reviews[key]?.composite ? 'Panoráma doplnená farbami z merania LiDAR' :
      image ? 'Výrez z panorámy podľa roviny steny a polohy kamery' :
      frames?.length === 1 ? 'Premietnuté zo záberu '+frames[0] :
      frames || photos.has(key) || typeof atlas==='string' ? 'Projekcia z panorám a skenu' : 'Farby zo skenu';
    if(comparison)el('#wallDetail small').textContent+=image && reviews[key]?.eye
      ? ' · Model sledujeme z polohy skenera. Zarovnanie je približné.'
      : ' · Porovnávame výrez v rozsahu pôvodného merania. Zarovnanie je približné.';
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
    const landmark = civicTops[id] ? (field,materials,h)=>createCivicBuilding(id,field,materials,h) : id===OROL_ID ? createOrolModel : id===2182 ? createHekschov : id===2351 ? createTeatrium : church;
    if(civicTops[id])b.h=civicTops[id];
    if (church) { b.h=churchTips[id]; b.p=id===2165?catholicPlan:reformedPlan; }
    if(id===2351) b.h=survey[id]?.h ?? 5;
    if(id===2182){b.h=HEKSCHOV_EAVE; b.yg=dem.heightAt(-404.6,-106.7); b.scanHeight=21;}
    if(id===OROL_ID){b.h=OROL_EAVE; b.yg=dem.heightAt(-409.5,-67.8); b.scanHeight=21;}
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
      'Odhad výšky podľa '+({photo:'odkvapu na fotografii',scan:'bodov LiDAR',wall:'zvislého profilu LiDAR',peak:'vrcholu ZBGIS a tvaru strechy',bu_group:'skupiny stavieb ZBGIS',outbuilding:'typu drobnej stavby',bu:'záznamu ZBGIS',partial:'čiastočnej zhody so ZBGIS'}[b.estimate.source]||'priestorového modelu')+' · '+Number(b.estimate.h.toFixed(2)).toLocaleString('sk-SK')+' m' :
      b.zbgis ? 'Výška ZBGIS po vrchol '+match.h+' m' : match ? 'ZBGIS · výška po vrchol '+match.h+' m · zhoda pôdorysu '+Math.round(match.iou*100)+' %' : '';
    if(b.surveyRidge)el('#source').textContent+=' · hrebeň z LiDAR '+b.surveyRidge+' m nad ulicou';
    if(id===OROL_ID)el('#source').textContent='Po rímsu '+OROL_EAVE.toLocaleString('sk')+' m · odhad podľa uličného profilu';
    if(b.square)el('#source').textContent='Výška po odkvap '+(b.squareRoof?.eave ?? b.square.eave).toLocaleString('sk')+' m'+
      (b.surveyRidge || b.square.ridge?' · po strechu '+(b.surveyRidge ?? b.square.ridge).toLocaleString('sk')+' m':'');
    if(church)el('#source').textContent='Vrchol veže v modeli '+b.h.toLocaleString('sk')+' m · odhad podľa LiDAR'+
      (match?.h?' · výška ZBGIS '+match.h.toLocaleString('sk')+' m':'');
    if(id===610)el('#source').textContent='Telocvičňa 9,12 m · učebne 14,76 m · schodisko 16,39 m';
    if(id===2182)el('#source').textContent='Rímsy 11,6 a 12,5 m · vrchol vežičky 20,55 m nad nárožím';
    el('label').textContent=id===610?'Referenčná výška (m)':civicTops[id]?'Celková výška (m)':church?'Výška po vrchol veže (m)':id===2351?'Výška po strechu (m)':'Výška po odkvap (m)';
    el('#number').textContent = 'RS_'+String(id).padStart(4,'0');
    el('h2').textContent = raw.n || (id===2182?'Hekschov roh':'Budova '+id);
    el('#model-address').textContent=addresses[id]||'';
    el('#model-address').title=id===38||id===41?'OpenStreetMap · Dúžavská cesta':'Register adries MV SR · priestorová zhoda s pôdorysom je odhad';
    el('#model-address').hidden=!addresses[id];
    const refs = [];
    ++wallRequest;
    el('#walls').replaceChildren();
    const support=sourcePlans.get(id)??b;
    support.p.forEach((p,i)=>{
      const key=id+'_'+i, uv=facades.facades[key];
      if(!offline && reviews[key]){
        const button=document.createElement('button');
        button.dataset.edge=i;
        button.dataset.source='photo';
        button.textContent=(reviews[key].composite?'Foto + sken ':'Foto ')+i;
        button.title=reviews[key].composite?'Porovnať panorámu doplnenú skenom s modelom':'Porovnať výrez z panorámy s modelom';
        button.onclick=async()=>{
          const current=++wallRequest;
          const image=new Image();
          image.src='/textures/wall-reviews/'+key+'.jpg';
          try{ await image.decode(); }
          catch{
            if(current===wallRequest)el('[role=status]').textContent='Fotografiu sa nepodarilo načítať. Skús znova.';
            return;
          }
          if(current===wallRequest)showWall(key,[0,0,0,1,1],image);
        };
        el('#walls').append(button);
      }
      if (!uv || (support.f?.[i] & 1)) return;
      refs.push(uv);
      // The Billa panorama is rendered on a row of adjacent panels.
      if (typeof uv[0] === 'string' && uv[1] !== 0) return;
      const button = document.createElement('button');
      button.dataset.edge=i;
      button.dataset.source='atlas';
      button.textContent = (!offline && reviews[key]?'Atlas ':photos.has(key)?'Foto ':'Stena ')+i;
      button.title = 'Zobraziť podklad '+key;
      button.onclick = ()=>showWall(key,typeof uv[0]==='string'?[uv[0],0,0,1,1]:uv);
      el('#walls').append(button);
    });
    el('#origin').textContent = id===2182 ? 'Hekschov roh · rímsy, hrebene a veža podľa LiDAR. Členenie okien a ozdoby sú rekonštrukciou.' : church ? 'Poloha a strecha podľa LiDAR. Koniec veže je odhadnutý. ZBGIS môže uvádzať výšku inej časti stavby.' : id===2351 ? 'Teátrium · model podľa obrysu ZBGIS' : b.zbgis ? 'ZBGIS · úradný pôdorys a výška, typový vzhľad' : !items.has(id) ? 'Zjednodušený pôdorys OSM · iba náhľad' :
      support.p.some((_,i)=>photos.has(id+'_'+i) || (!offline && reviews[id+'_'+i])) || refs.some(([ref])=>scan.atlases[ref]?.startsWith('detail_') || typeof ref==='string') ? 'K dispozícii je panoráma' : refs.length ? 'K dispozícii je farebný sken' : 'Model s typovými materiálmi';
    if(b.housesBu60 && id===4272){
      el('#origin').textContent='Cukrovarská 38 · pôdorys ZBGIS, tri okná a samostatná brána podľa fotografie a skenu. Porovnanie zachováva pôvodný rozsah záberu.';
    }else if(id===2362&&b.premises1949){
      el('#origin').textContent='P. Dobšinského · súp. č. 1949. Osem otvorov a bočná stena podľa skenu. Fotografia zachytáva iba časť steny 11. Dve úrovne strechy podľa skenu a ortofotomapy. Vstupy a obsah tabule ostávajú neisté.';
    }else if(id===4736&&b.source4736){
      el('#origin').textContent='Jesenského 63/1 · rovina čelnej steny, dve okná a prístrešok podľa jázd 20 a 31. Fotografia zachytáva iba dolnú časť steny 4. Zakryté detaily vstupu a zadná hrana strešnej miestnosti ostávajú neisté.';
    }else if(id===2397&&b.source630){
      el('#origin').textContent='Súp. č. 630 · priečelie s ôsmimi hornými oknami podľa jázd 25 a 43. Rebrík a strešné prvky podľa bodov skenu, presné členenie výkladov je odhadnuté.';
    }else if(id===2383&&b.source4620){
      el('#origin').textContent='Súp. č. 4620 · kratšia čelná stena a dva rady okien podľa jázd 25 a 43. Pôvodný obrys ostáva v evidencii. Tvary strešných zariadení sú približné.';
    }else if(id===1610&&b.services48){
      el('#origin').textContent='Súp. č. 4027 · prístrešok, zvod a povrch uloženého materiálu podľa záberu 1610_7 a jazdy 40. Zakryté časti ostávajú neoverené.';
    }else if(id===610){
      el('#origin').textContent='Športová 1 · výšky podľa skenu, skladba striech podľa ortofotomapy. Skryté fasády a vstupy sú odhadnuté.';
    }else if(id===2166){
      el('#origin').textContent='Dom kultúry · javisková veža a členenie objemov podľa skenu. Členenie presklenia je približné.';
    }else if(id===2119){
      el('#origin').textContent='Daxnerovo námestie · šesť výškových stupňov podľa LiDAR. Členenie okien je odhadnuté.';
    }else if([4003,4031,4014,4028,4001,4034].includes(id)){
      el('#origin').textContent='Amfiteáter · obrysy a hľadisko podľa ortofota, rozmery podľa dostupných skenov. Výška stupňov a vybavenie sú odhadnuté.';
    }else if(id===4042 || id===4267){
      el('#origin').textContent='Mestská záhrada · strechy a solárne panely podľa ortofota. Fasády a výška zadného krídla sú odhadnuté.';
    }else if(b.tomasikova){
      el('#origin').textContent='Tomášikova 396/1 · dve uličné fasády podľa fotiek a skenu. Časť hrebeňa je zakrytá, vrchol strechy je odhadnutý.';
    }else if(id===4352){
      el('#origin').textContent='Čerenčianska 221/24 · bočné krídla, stred a uličné otvory podľa skenu. Rámy, farby a zábradlia sú približné.';
    }else if(id===4313 || id===4346){
      el('#origin').textContent='Stavbárov · sedlová strecha s vikiermi podľa skenu. Hrúbky ostení a odtiene sú odhadnuté.';
    }else if(openSite102(b)?.evidence){
      el('#origin').textContent=openSite102(b).evidence+' Podkladom sú ortofotomapy GKÚ a NLC. Chýba overenie z úrovne ulice.';
    }else if(b.west){
      const plan=b.west.startsWith('ortho/')?'ortofoto GKÚ/NLC 2024':b.west.startsWith('bu/')?'ZBGIS':'OpenStreetMap';
      const source=b.estimate?.source==='scan'?'Výška odvodená z LiDARu.':b.calibrated?'Výška podľa ZBGIS.':'Odhad výšky.';
      const assessment={
        6139:'Kaštieľ · krídla a nádvoria podľa parcely C 2889/2 a ortofotomapy. Výška po hrebeň 13 m podľa ZBGIS. Okná a sklon strechy sú odhadnuté.',
        6301:'Žánovská 138/22 · hrebeň a rozloženie jedenástich panelov podľa ortofotomapy GKÚ/NLC. Profil východnej časti, výška a fasády sú odhady.',
        6136:'Skrátené valby a tri rady panelov podľa ortofotomapy GKÚ/NLC. Výška štítov, sklon strechy a fasády sú odhady.',
        6064:'Štíty a tri úseky strešnej krytiny podľa ortofotomapy GKÚ/NLC. Fasády sú odhadnuté.',
        6082:'Depo DPD · výška a nakladacie brány podľa prvého prejazdu LiDAR a fotografií. Spiatočný prejazd je výškovo posunutý približne o 6 m.',
        6092:'Strecha podľa spodného profilu LiDAR. Po zarovnaní dvoch prejazdov vidno štyri bočné okná, široký otvor s dvoma priečkami a okno v štíte. Spodok otvoru, výplne a zvyšné steny sú odhadnuté.',
        6176:'Dve tmavé polia na južnom sklone a farba strechy podľa ortofotomapy GKÚ/NLC. Sklon, výška a fasády sú odhady.',
        6198:'Štyri rady tmavých polí na každej strane hrebeňa a farba krytiny podľa ortofotomapy GKÚ/NLC. Sklon, výška a fasády sú odhady.',
        6387:'Sedlová strecha s dvojicou vikierov a stredovými poľami podľa ortofotomapy GKÚ/NLC. Profil vikierov, výška a fasády sú odhady.',
        6290:'Dva kolmé hrebene, 18 tmavých a štyri svetlé polia podľa ortofotomapy GKÚ/NLC. Západný prístrešok, výška a fasády sú odhady.',
        6219:'ZBGIS uvádza bývanie, OpenStreetMap dvojpodlažnú administratívnu budovu. Dva pásy okien a vstup podľa uličného skenu. Zadná fasáda je odhadnutá.',
        6258:'Čelo podľa projekcie 6258_2 a skenu. Sedem otvorov na západe a výškový zlom hrebeňa z 8,40 na 5,27 m podľa LiDARu. Ortofotomapa GKÚ a NLC potvrdzuje zmenu krytiny. Východná a zadná fasáda, výplne a tvar tyčí sú odhadnuté.',
        6364:'Tri rady po 12 okien a výška štítu podľa uličného skenu. Pozícia rámov a farba sú približné.',
        6375:'Plný štít a sklon strechy podľa uličného skenu. Nápis sa nepodarilo spoľahlivo prečítať.',
        6465:'Spoločná južná strecha s objektom RS_6467 a 36 polí podľa ortofotomapy GKÚ/NLC. Napojenie valieb, výška a fasády sú odhady.',
        6467:'Spoločná južná strecha s objektom RS_6465 a desať polí podľa ortofotomapy GKÚ/NLC. Napojenie valieb, výška a fasády sú odhady.',
        6141:'Južný prístup je na troch ortofotomapách GKÚ/NLC nekrytý. V modeli upravený pôdorys a kolízia, zachovaný obrys BU. Dve protiľahlé strešné časti, valba a svetlé polia podľa HRES. Výšky, vzhľad fasád aj vstup na konci chodníka sú odhady.',
        6374:'Protiľahlé vikiere, valby pri južnej hrane, štyri svetlé a tmavé krajné pole podľa ortofotomáp GKÚ/NLC. Presné lomy, sklony, výšky, účel polí a fasády sú odhady.',
        6463:'Priečny hrebeň, severný a južný vikier, západné členité prestrešenie a svetlé polia podľa troch ortofotomáp GKÚ/NLC. Presné lomy, sklony, výšky, účel polí a fasády sú odhady.',
        6276:'Západná sedlová časť, nadväzujúce šikmé pásy a dve koncové valby podľa ortofotomáp GKÚ/NLC. Presné lomy, sklony, výšky a fasády sú odhady.',
        6348:'Pozdĺžny a bočné hrebene, tmavé a svetlé polia a dve prekrytia podľa ortofotomáp GKÚ/NLC. Presné výšky, napojenie prekrytí, ich konštrukcia a fasády sú odhady. Pôvodný obrys BU a os vstupu zachované.',
        6171:'Tri členité krídla so samostatnými hrebeňmi, dva rady tmavých polí a dvojica na južnom sklone podľa ortofotomáp GKÚ/NLC. Presné lomy, krytie západného a juhovýchodného výstupku, výšky a fasády sú odhady.',
        6169:'Štyri diagonálne pásy a bočné hrebene podľa troch ortofotomáp GKÚ/NLC. Polkruhový výstupok na juhu a pás na severe sú v BU dlhšie než viditeľná hlavná strecha. Ich krytie, výšky a skryté steny sú odhady.',
        6068:'Samostatné severné zastrešenie, šikmé pásy na hlavnom krove, menšie západné a južné krídlo, radiálne lomy na východe a polia podľa ortofotomáp GKÚ/NLC. Presné lomy, sklony, výšky a fasády sú odhady.',
        6413:'Dva odsadené priečne hrebene, tmavé pole a svetlé prvky podľa ortofotomáp GKÚ/NLC. Presné výšky, prekrytie výstupku na východe, severná časť a fasády sú odhady.',
        6285:'Tri ortofotomapy GKÚ/NLC potvrdzujú otvorenú terasu na juhozápade. Zachovaný pôvodný obrys BU, upravený model a kolízia. Viditeľná valba, priečny hrebeň, tmavé pruhy a modrý kruh podľa HRES. Výšky, napojenia a steny pod strechou sú odhady.',
        6086:'Kruhový stred s priemerom približne 4,4 m, štyri krídla, severná valba a polia na streche podľa troch ortofotomáp GKÚ/NLC. Presné výšky, zakrivenie, úzke výbežky, povrchy a fasády sú odhady.',
        6314:'Pozdĺžny a priečny hrebeň, šesť bočných štítov, dvojica polí a západné prekrytie podľa ortofotomáp GKÚ/NLC. Presné lomy strechy, výšky, napojenie štítov, materiály a fasády sú odhady.',
        6242:'Žánovská 4695/27, C 4314/2. Na troch ortofotomapách GKÚ/NLC je namiesto juhovýchodného krídla voľný vjazd. V modeli je upravený roh, priečna strecha, severný štít, západné prekrytie a polia. Úradný obvod je uložený osobitne. Presné výšky, zakryté steny, podoba vjazdu a fasády sú odhady.',
        6444:'Štyri spojené štíty, červené a svetlé strešné polia, presah na severozápade a menšie plochy podľa dvojice ortofotomáp. Viditeľný posun oboch snímok. Presné okraje, výška, krytina a fasády sú odhady.',
        6358:'Pozdĺžna sedlová strecha s priečnym západným krídlom, dvojica tmavých polí so svetlým pásom a štyri svetlé plochy podľa ortofotomapy GKÚ/NLC. Presné výšky, južná strieška, severný okraj, účel polí a fasády sú odhady.',
        6260:'Dva odstupňované hrebene, severný a južný vikier, svetlé polia a južné prekrytie s pásmi podľa ortofotomapy GKÚ/NLC. Presné výšky, napojenie krídel, účel a materiál polí, prekrytie a fasády sú odhady.',
        6436:'Pozdĺžny hrebeň, dva západné vikiere, severná a východná strecha a dvojica svetlých prvkov podľa ortofotomapy GKÚ/NLC. Presné výšky, napojenie severnej časti, juhovýchodný okraj a fasády sú odhady.',
        6322:'Priečny hrebeň, severozápadné krídlo, bočné zalomenia a dve menšie plochy podľa ortofotomapy GKÚ/NLC. Presné lomy sklonov, výšky, napojenie štítov a fasády sú odhady.',
        6245:'Súvislý priečny hrebeň, dve dvojice polí, stredový svetlý prvok a plochy pri severovýchodnom okraji podľa ortofotomapy GKÚ/NLC. Presné výšky, bočné prestrešenia, účel polí a fasády sú odhady.',
        6070:'Priečny hrebeň, dva severné presahy, južná valba a deväť svetlých pásov na prekrytí podľa ortofotomapy GKÚ/NLC. Presné výšky, materiál prekrytia, malé prvky a fasády sú odhady.',
        6233:'Priečny hrebeň, tri južné vikiere, svetlé polia a tmavá plocha na juhovýchode podľa ortofotomapy GKÚ/NLC. Presné výšky, obvod juhovýchodného prestrešenia, napojenie úžľabí a fasády sú odhady.',
        6241:'Súvislý priečny hrebeň, južný vikier, dve dvojice tmavých plôch a svetlé pásy podľa ortofotomapy GKÚ/NLC. Presné výšky, napojenie severných krídel a fasády sú odhady.',
        6223:'Samostatné strešné časti, zalomenia valieb a dve tmavé polia podľa ortofotomapy GKÚ/NLC. Presné výšky, napojenie v mieste zmeny krytiny a fasády sú odhady.',
        6193:'Priečny hrebeň, južný štít a šesť svetlých plôch podľa ortofotomapy GKÚ/NLC. Presné výšky, prekrytie pri juhozápadnom rohu a fasády nie sú potvrdené.',
        6426:'Súvislý západný sklon, bočný štít, tri susedné polia na juhu a päť menších svetlých plôch podľa ortofotomapy GKÚ/NLC. Rozdiel výšok odkvapov, napojenie krídla a vzhľad fasád sú odhady.',
        6349:'Dlhší hrebeň, severná a južná valba, prekrytie výklenku a tmavé pole podľa ortofotomapy GKÚ/NLC. Juhovýchodná hrana krytiny nesedí s pôdorysom BU približne o meter. Presah v tomto kúte, výšky a fasády sú odhady.',
        6432:'Dva posunuté priečne hrebene, južný štít, tmavá plocha a tri menšie polia podľa ortofotomapy GKÚ/NLC. Presné sklony, výšky a vzhľad fasád sú odhady.',
        6091:'Priečny hrebeň, dve tmavé línie na severnom krídle a svetlý pás na juhu podľa ortofotomapy GKÚ/NLC. Presné výšky, napojenie krídla a fasády sú odhady.',
        6167:'Priečny hrebeň, dvojica tmavých línií, pás so svetlými okrajmi a dve orámované plochy podľa ortofotomapy GKÚ/NLC. Presné výšky, napojenie krídla a fasády sú odhady.',
        6154:'Priečny hrebeň, stupňovité valby, svetlé prekrytie a tmavá plocha podľa ortofotomapy GKÚ/NLC. Presné výšky, napojenie strešných rovín a fasády sú odhady.',
        6328:'Hrebeň západného krídla a sedem polí podľa ortofotomapy GKÚ/NLC. Strecha na snímke presahuje pôdorys ZBGIS. Presah, výška, východná časť a fasády sú odhady.',
        6102:'Svetlá severozápadná časť, priečny zlom strechy a tmavé polia podľa ortofotomapy GKÚ/NLC. Využitie svetlej časti nie je potvrdené. Výšky, štíty a fasády sú odhady.',
        6249:'Priečny hrebeň, vikier, dve bočné polia a dvojica modrých plôch podľa ortofotomapy GKÚ/NLC. Napojenie južného krídla, výška a fasády sú odhady.',
        6335:'Dve sedlové časti s posunutými hrebeňmi, dva vikiere, tmavá plocha a tri svetlé polia podľa ortofotomapy GKÚ/NLC. Presné výšky, napojenie krídel a fasády sú odhady.',
        6250:'Súvislá valba nad výklenkom a dve tmavé polia podľa ortofotomapy GKÚ/NLC. Presah odkvapu, východná časť, výška a fasády sú odhady.',
        6306:'Pozdĺžny hrebeň so skrátenými valbami a tmavá plocha na južnom sklone podľa ortofotomapy GKÚ/NLC. Spojenie krídel, výška a fasády sú odhady.',
        6226:'Štyri rady so svetlými rámami a dve menšie plochy na južnom sklone podľa ortofotomapy GKÚ/NLC. Profil valieb, výška a fasády sú odhady.',
        6187:'Päť skupín tmavých polí na troch sklonoch strechy podľa ortofotomapy GKÚ/NLC. Profil valieb, výška a fasády sú odhady.',
        6293:'Dlhší hrebeň západného krídla a 19 tmavých polí na dvoch sklonoch podľa ortofotomapy GKÚ/NLC. Profil valieb, výška a fasády sú odhady.',
        6209:'Sklon východného krídla podľa 91 bodov skenu. Severný hrebeň a rozloženie 36 polí podľa ortofotomapy GKÚ/NLC. Výška odkvapu a fasáda sú odhadnuté.',
        6089:'Pôdorys podľa ZBGIS. Odkvap a sklon strechy podľa LiDARu. Dve zostavy fotovoltických panelov podľa ortofotomapy. Uchytenie a fasáda sú odhadnuté.',
        6534:'Obrys strechy podľa ortofotomapy GKÚ/NLC 2024. Pôdorys, výška a fasády sú odhady. Chýba samostatný záznam ZBGIS.',
        6130:'Plechové pásy a bočné prístrešky podľa ortofotomapy GKÚ a NLC. LiDAR potvrdzuje západný sklon, dva stĺpy, rad otvorov a východné čelo. Dolné hrany otvorov, zadná stena, interiér a zakryté časti sú odhadnuté.',
        6481:'Tri nádrže podľa ortofotomapy GKÚ/NLC. Rozmery sú odhadnuté.',
        6511:'Otvorená kruhová konštrukcia podľa ortofotomapy GKÚ/NLC a OpenStreetMap. Výška steny je odhadnutá.'
      };
      const detail=[6327,6408].includes(id)?'Ortofotomapa nepotvrdzuje strechu. Zobrazený je odhad podľa registra.':
        slabInfo105(b)?'Odtieň krytiny a šesť strešných prvkov podľa ortofotomapy GKÚ/NLC. Výška prvkov, steny a schodiská pri vstupoch nie sú overené.':
        coverSource104(b)?'Deliace línie a odtiene krytiny podľa ortofotomapy GKÚ/NLC. Členenie fasád a sklon strechy sú odhadnuté.':
        flatDetail103(b)?'Poloha strešných polí a pásov podľa ortofotomapy GKÚ/NLC. Presné rozmery, uchytenie a fasády sú odhadnuté.':
        b.sobotkaWork?'Tvar strechy podľa ortofotomapy a dostupných meraní. Neviditeľné časti fasády sú odhadnuté.':
        'Členenie fasády a sklon strechy sú odhadnuté.';
      el('#origin').textContent=measuredGates[id+'_'+b.garageEntry] ? 'Západ · farba brány odvodená z farebných bodov skenu. Tieň ovplyvňuje odtieň. Kovania sú odhadnuté.' : assessment[id] ?? ('Sobôtka · pôdorys '+plan+'. '+source+' '+detail);
    }else if(b.shopParts){
      el('#origin').textContent='Potraviny na Rybárskej · bočné steny podľa fotografií 917_1 a 917_3. Prístrešok a vstup podľa LiDARu. Písmo a členenie skla sú odhadnuté.';
    }else if(b.restaurant){
      el('#origin').textContent='Reštaurácia pri L. Svobodu · členenie priečelia podľa farebného skenu. Nápis a vybavenie sú odhadnuté.';
    }else if (civicTops[id]){
      el('#origin').textContent='Samostatný model podľa dostupných podkladov. Členenie fasád a doplnky sú odhadnuté.';
    }else if (id===OROL_ID){
      el('#origin').textContent='Čierny orol · uličné priečelia podľa LiDAR. Nádvorie a zadné krídlo sú rekonštrukciou.';
    }else if (b.square || b.p.some((_,i)=>historicElevation(b,i))){
      const notes=[...new Set(b.p.map((_,i)=>elevations[id+'_'+i]?.notes ?? historicElevation(b,i)?.notes).filter(Boolean))];
      el('#origin').textContent=notes.shift() || 'Hlavné námestie · individuálny model. Časť detailov je odhadnutá.';
      if(notes.length){
        const details=document.createElement('details'), title=document.createElement('summary');
        title.textContent='Ďalšie časti priečelia';
        details.append(title);
        for(const text of notes){
          const line=document.createElement('p');
          line.textContent=text;
          details.append(line);
        }
        el('#origin').append(details);
      }
    }else if (id===2924) {
      el('#origin').textContent='Tompova 8 · dve podlažia, tri komíny a šesť okien na dvoch uličných stenách podľa farebného skenu. Vstup z dvora je odhad.';
    }else if (id===2972) {
      el('#origin').textContent='Dva štíty vymodelované podľa skenu. Detaily okien a strechy sú odhadnuté.';
    } else if(id===2000 || id===3056) {
      el('#origin').textContent='Chýba záber fasády. Vstup a presklenie sú odhadnuté podľa pôdorysu a okolia.';
    } else if(items.has(id) && (b.c==='cinziak'||b.c==='tower')) {
      const info=blockInfo(b);
      if (id===5783) {
        el('#origin').textContent='Tri časti pôdorysu ZBGIS na parcele 833/70. Farby a neviditeľné detaily sú odhadnuté.';
      }
      const n=info.edges.filter(e=>e.ref?.windows?.length && !e.party && !e.blind).length;
      const label=info.basement?'poschodí + zvýšený suterén':info.floors===1?'podlažie':info.floors<5?'podlažia':'podlaží';
      el('#origin').textContent+=' · '+info.family+' · '+info.floors+' '+label+
        (n?' · Raster podľa skenov a zhodných fasád.':' · Raster je čiastočne odhadnutý.')+
        (info.edges.some(e=>e.blind)?' Plné steny šácht sú určené podľa pôdorysu.':'');
    } else if (items.has(id) && civicType(b)==='school') {
      el('#origin').textContent+=' · pravdepodobný školský objekt. Nezdokumentované časti sú odhadnuté.';
    } else if (items.has(id)) {
      el('#origin').textContent+=' · nezdokumentované otvory sú odhadnuté';
    }
    if (church || b.squareRoof) {
      const note=document.createElement('p');
      note.textContent=church?'Tvar pôdorysu, strechy a veže podľa uličného a leteckého skenu. Členenie fasády je približné.':
        'Tvar strechy vychádza z leteckého skenu. Detaily strešnej krytiny sú odhadnuté.';
      el('#origin').append(note);
    }
    if (b.airborneRoof || b.office4516 || id===2178) {
      const crest=b.office4516?b.h*b.surveyRidge/b.estimate.h:b.h+b.rise;
      const metres=value=>value.toLocaleString('sk-SK',{maximumFractionDigits:2})+' m';
      el('#source').textContent='Odkvap '+metres(b.h)+' · vrchol strechy '+metres(crest);
      const note=document.createElement('p');
      note.textContent=id===2178?'Štyri krídla strechy a dvor podľa leteckého LiDARu.':
        b.office4516?'Hlavné krídlo, prístavba a nadstavba podľa leteckého LiDARu. Členenie okien je odhadnuté.':
        'Sklon a výška strechy podľa leteckého LiDARu. Drobné strešné detaily sú zjednodušené.';
      el('#origin').append(note);
    }
    el('#height').value = Number(b.h.toFixed(2));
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
    if(id===2105){
      const flues=courtyardFlues(b,BucketBuilder,mats,dem);
      if(flues){
        root.add(flues);
        // Keep the registered plan independent from the three shafts.
        // Include each shaft in the street and airborne comparisons.
        b.scanParts=flues.children.map(o=>o.userData);
        const info=el('#origin');
        info.textContent='Súp. č. 2629 pri Hurbanovej · svetlík a komíny podľa samostatných jázd LiDAR a ortofotomapy. Výšky komínov sú merané od úrovne budovy. Členenie presklenia a skryté úseky fasády sú odhady.';
        for(const shaft of flues.children){
          const label=document.createElement('label'),toggle=document.createElement('input');
          toggle.type='checkbox';
          toggle.checked=true;
          toggle.onchange=()=>{shaft.visible=toggle.checked;draw();};
          label.append(toggle,shaft.name+' · '+shaft.userData.h.toFixed(2).replace('.',',')+' m');
          info.append(document.createElement('br'),label);
        }
      }
    }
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
        const score = elevations[key] ? 3000+normal.length() : historicElevation(b,i) ? 2500+normal.length() : photos.has(key) ? normal.length()+2000 :
          scan.facades[key] ? 1000+normal.length() :
          wallDetails.entrances[id]===i ? 500 : b.f?.[i]&2 ? normal.length() : 0;
        return {normal,score};
      }).sort((a,b)=>b.score-a.score);
      const front=candidates[0];
      const direction = id===OROL_ID ? new THREE.Vector3(.49,.24,-.87).normalize() :
        b.shopParts ? new THREE.Vector3(-.21,.24,1).normalize() :
        id===2182 ? new THREE.Vector3(-.69,.23,.724).normalize() :
        id===2165 ? new THREE.Vector3(-.25,.25,1).normalize() :
        id===2099 ? new THREE.Vector3(1,.26,.12).normalize() :
        id===2351 ? new THREE.Vector3(1,.27,.12).normalize() :
        id===2105 ? new THREE.Vector3(.29,.49,1).normalize() :
        id===2972 ? new THREE.Vector3(.37,.23,1).normalize() :
        id===2802 ? new THREE.Vector3(.87,.15,.49).normalize() :
        front?.score && id!==2795 ? front.normal.normalize().applyAxisAngle(camera.up,.23).setY(.21).normalize() :
        new THREE.Vector3(.55,.32,-1).normalize();
      const right = new THREE.Vector3().crossVectors(camera.up,direction).normalize();
      const up = new THREE.Vector3().crossVectors(direction,right);
      const slope = Math.tan(camera.fov*Math.PI/360);
      const bounds = new THREE.Box3().setFromObject(root);
      let distance = 1;
      const plan=b.shopParts ? raw.p : b.scanParts ? [...b.p,...b.scanParts.flatMap(q=>q.p)] : b.p;
      for (const [x,z] of plan) for (const y of [bounds.min.y,bounds.max.y]) {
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
  let initialWall=requestedWall;
  THREE.DefaultLoadingManager.onLoad = ()=>{
    draw();
    if(initialWall!==null && /^\d+$/.test(initialWall) && id===initial){
      const source=new URLSearchParams(location.search).get('zdroj')==='sken'?'[data-source="atlas"]':'';
      el('#walls [data-edge="'+initialWall+'"]'+source)?.click();
    }
    initialWall=null;
  };
  const queryText=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
  const names=osm.buildings.map((b,i)=>{
    const label=[b.n,addresses[i]].filter(Boolean).join(' · ');
    if(label)el('#names').append(new Option(label,String(i)));
    return queryText(label);
  });
  el('#lookup').onsubmit = e=>{
    e.preventDefault();
    const q = queryText(el('#lookup input').value).replace(/^rs_/,'');
    const i = /^\d+$/.test(q) ? Number(q) : names.findIndex(label=>q && label.includes(q));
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

import {addOutbuildings} from './engine/outbuildings.js';
import {OROL_ID,OROL_EAVE} from './engine/ciernyOrol.js';
import {installToolbar} from './engine/toolbar.js';
import {HEKSCHOV_EAVE} from './engine/hekschov.js';
import {liveWeather} from './engine/liveWeather.js';
import {weatherLight, streetWeather} from './engine/weatherLight.js';
import { setApartmentTime } from './engine/apartmentLights.js';
import { useMeasuredHeights } from './engine/surveyHeights.js';
import { applyHeights } from './engine/heights.js';
import { applyPhotoBuildings } from './engine/photoBuildings.js';
/**
 * GTA: Rimavská Sobota Edition 4.0 — Studio WebGL2 3D City Simulator
 * OpenStreetMap and ZBGIS footprints, LiDAR, terrain model and orthophotos
 * Playable on foot (rigged skeletal human) & in 4 AAA high-poly cars (BMW M3 E30, Ferrari 458, Mercedes GLE 63, Tesla Model 3)
 */
import * as THREE from 'three';
import { DemField } from './engine/dem.js';
import { createEnvironmentRig, createMaterialLibrary } from './engine/materials.js';
import { buildRimavskaSobotaLandmarks, churchTips, civicTops } from './engine/landmarks.js';
import { buildRimavskaSobotaCity } from './engine/city.js';
import {vehicleHull,driveStep,constrainChase,safePlacement,exitSpot} from './engine/drivingCollision.js';
import { VEHICLE_SPECS, loadAllAAAModels, createVehicleInstance, createRiggedPedestrian, createAmbientTraffic } from './engine/vehicles.js';
import { SoundEngine } from './engine/audio.js';
import { createAdStudio } from './engine/adstudio.js';
import { ScanSurfelEngine, fetchScanManifest } from './engine/scanSurfels.js';
import { createItineraryEngine } from './engine/itinerary.js';

const ORIGIN_LAT = 48.3827;
const ORIGIN_LON = 20.0222;
const METERS_PER_DEG_LAT = 111320.0;
const METERS_PER_DEG_LON = 111320.0 * Math.cos((ORIGIN_LAT * Math.PI) / 180);

function worldToLatLon(x, z) {
  return {
    lat: ORIGIN_LAT - z / METERS_PER_DEG_LAT,
    lon: ORIGIN_LON + x / METERS_PER_DEG_LON,
  };
}

const FAST_TRAVEL_POIS = [
  { name: 'Hlavné námestie', sub: 'Kostol sv. Jána Krstiteľa, Sklenený pavilón & fontána', x: -337, z: -68 },
  { name: 'Hekschov roh & Hatvaniho 2 (IMM)', sub: 'Telekom, IMM, microDENT clinic, iSkin & Čierny orol', x: -395, z: -102 },
  { name: 'Teátrium — RSNET & Správcovia', sub: 'P. Hostinského 2593 • TeatrO & Bytový dom Záboj', x: -91, z: 454 },
  { name: 'STK u Myšiaka (Školská 38/A)', sub: 'Technická & emisná kontrola • betónový dvor', x: 856, z: 874 },
  { name: 'MIMESIS Nábytok & štúdio', sub: 'Školská 2418 • Dizajnové štúdio & výroba nábytku', x: 785, z: 680 },
  { name: 'Gemersko-malohontské múzeum', sub: 'Námestie M. Tompu & Nový župný dom', x: -12, z: -152 },
  { name: 'Dom kultúry & Kaufland', sub: 'Centrum kultúry', x: -135, z: 54 },
  { name: 'Sídlisko Západ', sub: 'Farebné 12-posch. paneláky & Evanjelický kostol', x: -640, z: -170 },
  { name: 'Lidl / Billa / Rimava', sub: 'Obchodné centrá & sídlisko Rimava', x: 60, z: 270 },
];

// Build SVG speedometer ticks (0..240 km/h)
function initSpeedometerSVG() {
  const g = document.getElementById('speedo-ticks');
  if (!g) return;
  const ns = 'http://www.w3.org/2000/svg';
  for (let kmh = 0; kmh <= 240; kmh += 10) {
    const major = kmh % 20 === 0;
    const deg = -130 + (kmh / 240) * 260;
    const line = document.createElementNS(ns, 'line');
    line.setAttribute('x1', '90');
    line.setAttribute('y1', major ? '15' : '18');
    line.setAttribute('x2', '90');
    line.setAttribute('y2', major ? '27' : '24');
    line.setAttribute('stroke', kmh >= 180 ? '#f87171' : '#e5e7eb');
    line.setAttribute('stroke-width', major ? '2.2' : '1.2');
    line.setAttribute('stroke-linecap', 'round');
    line.setAttribute('transform', `rotate(${deg} 90 90)`);
    g.appendChild(line);

    if (kmh % 40 === 0) {
      const rad = ((deg - 90) * Math.PI) / 180;
      const tx = 90 + Math.cos(rad) * 52;
      const ty = 90 + Math.sin(rad) * 52 + 3.5;
      const txt = document.createElementNS(ns, 'text');
      txt.setAttribute('x', tx.toFixed(1));
      txt.setAttribute('y', ty.toFixed(1));
      txt.setAttribute('text-anchor', 'middle');
      txt.setAttribute('font-size', '10.5');
      txt.setAttribute('font-weight', '700');
      txt.setAttribute('fill', '#cbd5e1');
      txt.textContent = String(kmh);
      g.appendChild(txt);
    }
  }
}

async function boot() {
  const params=new URLSearchParams(location.search);
  const inspection=params.has('pohlad');
  let conditions=null,refreshWeather=null;
  const weatherHost=document.getElementById('splash-weather');
  const weather=liveWeather(inspection?[weatherHost]:[weatherHost,document.getElementById('tb-weather')],state=>{
    conditions=state;
    refreshWeather?.();
  });
  initSpeedometerSVG();

  const isTouchCapable = window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints || 0) > 0;
  const canvas = document.getElementById('gl-canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isTouchCapable ? 1.75 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.55, 2800);

  const envRig = createEnvironmentRig(renderer, scene);
  setApartmentTime(envRig.getMood());
  const mats = createMaterialLibrary(renderer);
  const sound = new SoundEngine();

  // Load real Rimavská Sobota OSM + DEM + LoD3 buildings + 2026 Real LiDAR-Baked Photo Facade Atlases + 5 AAA GLB models in parallel!
  const statusEl = document.getElementById('loading-status');
  statusEl.textContent = 'Načítavam model Rimavskej Soboty…';
  const [osm, demJson, buildings3d, scanFacades, scanManifest, survey, estimates, gltfAssets] = await Promise.all([
    fetch('/data/rimavska-sobota-osm.json?v=32', { cache: 'no-cache' }).then((r) => r.json()),
    fetch('/data/rimavska-sobota-dem.json?v=27').then((r) => r.json()),
    fetch('/data/rs-buildings-3d.json?v=32', { cache: 'no-cache' }).then((r) => r.json()),
    fetch('/data/rs-scan-facades.json?v=32', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetchScanManifest('v28'),
    fetch('/data/rs-bu.json?v=32').then(r=>r.json()),
    fetch('/data/rs-height-estimates.json?v=32').then(r=>r.json()),
    inspection?null:loadAllAAAModels((done, total) => {
      statusEl.textContent = `Načítavam reálne 3D modely (${done}/${total}) + 2026 3D sken Rimavskej Soboty...`;
    }),
  ]);

  const dem = new DemField(demJson);
  const scanEngine = new ScanSurfelEngine(scene, scanManifest, '/scan-tiles', 'v28');
  scanEngine.setEnabled(false); // Default OFF: Solid geometry (press [G] to inspect raw LiDAR point cloud!)
  const orol = {i:OROL_ID,h:OROL_EAVE};
  const hekschov = {i:2182,h:HEKSCHOV_EAVE};
  const teatrium = {i:2351, h:survey[2351]?.h ?? 5};
  const towers = Object.entries(churchTips).map(([id,h])=>({i:Number(id),h}));
  const civic = Object.entries(civicTops).map(([id,h])=>({i:Number(id),h}));
  applyHeights([teatrium,hekschov,orol,...towers,...civic]);
  const landmarks = buildRimavskaSobotaLandmarks(scene, dem, mats, null,teatrium.h, Object.fromEntries(towers.map(t=>[t.i,t.h])),hekschov.h,orol.h,Object.fromEntries(civic.map(t=>[t.i,t.h])));
  addOutbuildings(buildings3d,osm.buildings,dem);
  useMeasuredHeights(buildings3d,survey,scanFacades?.facades,estimates);
  const numberOfWalls=Object.keys(scanFacades?.facades || {}).length;
  document.getElementById('rs-facade-count').textContent=numberOfWalls.toLocaleString('sk-SK')+' stien';
  applyHeights(buildings3d);
  document.getElementById("tb-buildings").onclick = () => location.assign("?budovy=2972");
  const city = buildRimavskaSobotaCity(scene, osm, dem, mats, landmarks.colliders, buildings3d, applyPhotoBuildings(buildings3d, mats, scanFacades));
  if(inspection) {
    const {cityViews}=await import('./engine/cityViews.js');
    const lighting=cityViews(scene,camera,renderer,envRig,mats,dem,params,weather,weatherHost);
    refreshWeather=()=>lighting(conditions);
    if(conditions)refreshWeather();
    return;
  }
  // Keep the near plane inside the chase camera's wall clearance even
  // on a wide display. Leave the separate inspection cameras unchanged.
  camera.near = .19;
  camera.updateProjectionMatrix();
  const traffic = createAmbientTraffic(scene, dem, city.trafficPaths, gltfAssets);

  // Minimap image
  const minimapImg = new Image();
  minimapImg.src = '/textures/RS_Minimap_OSM_1024.jpg?v=27';

  // Park all 4 AAA high-poly cars neatly along the WIDE-OPEN cobblestone promenade
  // right SW of Kostol sv. Jána Krstiteľa (100% clear of the central green park lawn!)
  const carSpawns = [
    { x: -358.5, z: -93.0, heading: 0.84 },
    { x: -353.5, z: -88.0, heading: 0.84 },
    { x: -348.5, z: -83.0, heading: 0.84 },
    { x: -343.5, z: -78.0, heading: 0.84 },
  ];
  const vehicles = VEHICLE_SPECS.map((spec, i) => {
    const v = createVehicleInstance(spec, gltfAssets[spec.id]);
    // Exclude the contact-shadow plane from the physical size.
    v.hull = vehicleHull(spec, new THREE.Box3().setFromObject(v.body).getSize(new THREE.Vector3()));
    const sp = carSpawns[i];
    v.pos.set(sp.x, dem.surfaceAt(sp.x, sp.z), sp.z);
    v.heading = sp.heading;
    v.root.position.copy(v.pos);
    v.root.rotation.y = v.heading;
    scene.add(v.root);
    return v;
  });

  // Spawn photorealistic rigged civilian human on Hlavné námestie facing NE toward the 4 AAA cars, church & fountain!
  const ped = createRiggedPedestrian(gltfAssets);
  ped.pos.set(-355.5, dem.surfaceAt(-355.5, -73.0), -73.0);
  ped.heading = 2.45; // facing NE (+X, -Z) straight toward cars, Kostol sv. Jána Krstiteľa & circular fountain!
  ped.root.position.copy(ped.pos);
  ped.root.rotation.y = ped.heading;
  scene.add(ped.root);

  // Game state
  let started = false;
  let selectedStart = '1';
  let selectedExp = 'quest';
  let itinerary = null;
  let activeVehicle = null;
  let camMode = 0; // 0 = chase, 1 = hood/first-person, 2 = cinematic
  let camYawOffset = 0;
  let camPitch = 0.08;
  let camPointerId = null;
  let lastMouseX = 0;
  let lastMouseY = 0;
  let mapOpen = false;
  let toastTimer = 0;
  let touchUI = isTouchCapable;

  const keys = Object.create(null);
  const touchInput = {
    joyX: 0,
    joyY: 0,
    steer: 0,
    gas: 0,
    brake: 0,
    handbrake: false,
    jump: false,
    sprint: false,
  };

  const splashEl = document.getElementById('splash-overlay');
  const hudRoot = document.getElementById('hud-root');
  installToolbar();
  const btnPlay = document.getElementById('btn-play');
  const interactEl = document.getElementById('interact-prompt');
  const toastEl = document.getElementById('hud-toast');
  const mapModal = document.getElementById('map-modal');
  const touchControlsEl = document.getElementById('touch-controls');
  const tbTouchBtn = document.getElementById('tb-touch');
  const tcEnterBtn = document.getElementById('tc-enter');

  let snapCamera = true;

  function showToast(msg, sec = 2.8) {
    toastEl.textContent = msg;
    toastEl.classList.remove('hidden');
    toastTimer = sec;
  }

  function clearTouchInputs() {
    touchInput.joyX = 0;
    touchInput.joyY = 0;
    touchInput.steer = 0;
    touchInput.gas = 0;
    touchInput.brake = 0;
    touchInput.handbrake = false;
    touchInput.jump = false;
    touchInput.sprint = false;
    document.querySelectorAll('#touch-controls .active').forEach((el) => el.classList.remove('active'));
    const knobEl = document.getElementById('touch-joy-knob');
    if (knobEl) knobEl.style.transform = '';
  }

  function syncModeClasses() {
    const inCar = !!activeVehicle;
    document.body.classList.toggle('mode-car', inCar);
    document.body.classList.toggle('mode-foot', !inCar);
    if (tcEnterBtn) tcEnterBtn.textContent = inCar ? 'Vystúpiť' : 'Nastúpiť';
    touchInput.gas = 0;
    touchInput.brake = 0;
    touchInput.steer = 0;
    touchInput.handbrake = false;
    touchInput.jump = false;
    touchInput.sprint = false;
    document.querySelectorAll('#touch-controls .active').forEach((el) => el.classList.remove('active'));
  }

  function setTouchUI(enabled) {
    touchUI = !!enabled;
    document.body.classList.toggle('touch-ui', touchUI);
    if (touchControlsEl) touchControlsEl.classList.toggle('hidden', !touchUI);
    if (tbTouchBtn) tbTouchBtn.classList.toggle('active', touchUI);
    if (!touchUI) clearTouchInputs();
  }

  setTouchUI(isTouchCapable);
  syncModeClasses();

  function enterVehicle(v) {
    if (!v) return;
    activeVehicle = v;
    ped.root.visible = false;
    camYawOffset = 0;
    snapCamera = true;
    syncModeClasses();
    showToast(
      touchUI
        ? `Šoféruješ: ${v.spec.name} (${v.spec.year})`
        : `Šoféruješ: ${v.spec.name} (${v.spec.year}) — [E] Vystúpiť | [Space] Ručná brzda`
    );
  }

  function exitVehicle() {
    if (!activeVehicle) return;
    const v = activeVehicle;
    const spot = exitSpot(city.colliderGrid,v);
    if (!spot) {
      showToast('Na vystúpenie tu nie je miesto. Skús kúsok prejsť.');
      return;
    }
    ped.pos.set(spot.x, dem.surfaceAt(spot.x, spot.z), spot.z);
    ped.heading = v.heading;
    ped.root.position.copy(ped.pos);
    ped.root.rotation.y = ped.heading;
    ped.root.visible = true;
    activeVehicle = null;
    camYawOffset = 0;
    snapCamera = true;
    syncModeClasses();
    showToast(
      touchUI
        ? 'Vystúpil si z auta — ťukni Nastúpiť pri aute'
        : 'Vystúpil si z auta — [E] pri aute pre nastúpenie'
    );
  }

  function findNearestVehicle(maxDist = 5.2) {
    let best = null;
    let bestD = maxDist;
    for (const v of vehicles) {
      const d = Math.hypot(v.pos.x - ped.pos.x, v.pos.z - ped.pos.z);
      if (d < bestD) { bestD = d; best = v; }
    }
    return best;
  }

  function teleportTo(x, z, label, heading = null) {
    const direction = Number.isFinite(heading) ? heading : (activeVehicle || ped).heading;
    const spot = safePlacement(city.colliderGrid,x,z,direction,activeVehicle?.hull);
    if (!spot) {
      showToast('Na tomto mieste sa nedá bezpečne zastaviť.');
      return;
    }
    x=spot.x;
    z=spot.z;
    const y = dem.surfaceAt(x, z);
    if (activeVehicle) {
      activeVehicle.pos.set(x, y, z);
      activeVehicle.speed = 0;
      if (typeof heading === 'number' && !Number.isNaN(heading)) {
        activeVehicle.heading = heading;
        activeVehicle.root.rotation.y = heading;
      }
      activeVehicle.root.position.copy(activeVehicle.pos);
    } else {
      ped.pos.set(x, y, z);
      if (typeof heading === 'number' && !Number.isNaN(heading)) {
        ped.heading = heading;
        ped.root.rotation.y = heading;
      }
      ped.root.position.copy(ped.pos);
    }
    camYawOffset = 0;
    snapCamera = true;
    setMapOpen(false);
    showToast(`Presun na: ${label}`);
  }

  // Experience Mode picker (Herný Itinerár / Automatická jazda / Voľná jazda)
  document.querySelectorAll('#splash-exp-picker .exp-card').forEach((card) => {
    card.addEventListener('click', () => {
      sound.playUiTap?.();
      document.querySelectorAll('#splash-exp-picker .exp-card').forEach((c) => c.classList.remove('active'));
      card.classList.add('active');
      selectedExp = card.dataset.exp || 'quest';
    });
  });

  // Splash picker (pešo / 4 autá)
  document.querySelectorAll('#splash-picker .mode-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.playUiTap?.();
      document.querySelectorAll('#splash-picker .mode-chip').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      selectedStart = btn.dataset.start;
      const carLabel = btn.querySelector('strong')?.textContent?.trim() || btn.textContent.trim();
      btnPlay.textContent = selectedStart === 'foot'
        ? '▶ Vstúpiť do mesta'
        : `▶ Nasadnúť do ${carLabel}`;
    });
  });

  function startGame() {
    if (started) return;
    started = true;
    sound.unlock();
    splashEl.classList.add('hidden');
    hudRoot.classList.remove('hidden');
    if (selectedStart !== 'foot') {
      const idx = Number(selectedStart);
      if (vehicles[idx]) enterVehicle(vehicles[idx]);
      else syncModeClasses();
    } else {
      syncModeClasses();
      showToast(
        touchUI
          ? 'Vitaj na Hlavnom námestí! Ľavý palec: chôdza, Pravý: skok / auto'
          : 'Vitaj na Hlavnom námestí v Rimavskej Sobote! Podiď k autu a stlač [E]'
      );
    }
    if (itinerary) {
      if (selectedExp === 'freeroam') {
        itinerary.setQuestActive(false);
      } else if (selectedExp === 'autopilot') {
        itinerary.setQuestActive(true);
        itinerary.startAutopilot(0);
      } else {
        itinerary.setQuestActive(true);
      }
    }
    if (!paused && !rafId) {
      clock.getDelta();
      rafId = requestAnimationFrame(tick);
    }
  }

  btnPlay.disabled = false;
  document.getElementById('btn-splash-itinerary')?.removeAttribute('disabled');
  statusEl.textContent = `Pripravené · ${(buildings3d.length+civic.length+towers.length+3).toLocaleString('sk')} 3D budov • ${osm.roads.length.toLocaleString('sk')} ulíc • 4 reálne 3D autá`;
  btnPlay.addEventListener('click', startGame);

  // PWA 1-click install prompt
  let deferredPrompt = null;
  const btnInstall = document.getElementById('btn-install-pwa');
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    btnInstall.classList.remove('hidden');
  });
  btnInstall.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    btnInstall.classList.add('hidden');
  });
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }

  // Full Map Modal + POI Fast Travel
  const poiList = document.getElementById('map-poi-list');
  const fullMapCanvas = document.getElementById('fullmap-canvas');
  const fullMapCtx = fullMapCanvas.getContext('2d');

  FAST_TRAVEL_POIS.forEach((p) => {
    const b = document.createElement('button');
    b.className = 'poi-btn';
    b.innerHTML = `<b>${p.name}</b><small>${p.sub}</small>`;
    b.addEventListener('click', () => teleportTo(p.x, p.z, p.name));
    poiList.appendChild(b);
  });

  function drawFullMap() {
    const w = fullMapCanvas.width;
    const h = fullMapCanvas.height;
    fullMapCtx.fillStyle = '#141d2a';
    fullMapCtx.fillRect(0, 0, w, h);
    if (minimapImg.complete && minimapImg.naturalWidth) {
      fullMapCtx.drawImage(minimapImg, 0, 0, w, h);
    }
    const span = dem.span;
    const toPx = (wx, wz) => [((wx + span * 0.5) / span) * w, ((wz + span * 0.5) / span) * h];

    // Draw POIs
    for (const p of FAST_TRAVEL_POIS) {
      const [px, py] = toPx(p.x, p.z);
      fullMapCtx.fillStyle = '#facc15';
      fullMapCtx.beginPath();
      fullMapCtx.arc(px, py, 5, 0, Math.PI * 2);
      fullMapCtx.fill();
      fullMapCtx.strokeStyle = '#0f172a';
      fullMapCtx.lineWidth = 1.5;
      fullMapCtx.stroke();
    }

    // Draw interactive 8-stop golden itinerary route + numbered pins
    if (itinerary && itinerary.stops.length) {
      const stState = itinerary.getState();
      const visited = new Set(stState.visitedIds || []);
      fullMapCtx.save();
      fullMapCtx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
      fullMapCtx.lineWidth = 3;
      fullMapCtx.setLineDash([8, 6]);
      fullMapCtx.beginPath();
      itinerary.stops.forEach((st, i) => {
        const [sx, sy] = toPx(st.x, st.z);
        if (i === 0) fullMapCtx.moveTo(sx, sy);
        else fullMapCtx.lineTo(sx, sy);
      });
      fullMapCtx.stroke();
      fullMapCtx.setLineDash([]);

      itinerary.stops.forEach((st, idx) => {
        const [sx, sy] = toPx(st.x, st.z);
        const isVisited = visited.has(st.id);
        const isCur = idx === stState.activeIndex;
        fullMapCtx.fillStyle = isCur ? '#facc15' : isVisited ? '#10b981' : '#0f172a';
        fullMapCtx.beginPath();
        fullMapCtx.arc(sx, sy, 11, 0, Math.PI * 2);
        fullMapCtx.fill();
        fullMapCtx.strokeStyle = isCur ? '#ffffff' : '#facc15';
        fullMapCtx.lineWidth = isCur ? 3 : 2;
        fullMapCtx.stroke();

        fullMapCtx.fillStyle = isCur ? '#0f172a' : '#ffffff';
        fullMapCtx.font = '800 11px -apple-system, BlinkMacSystemFont, sans-serif';
        fullMapCtx.textAlign = 'center';
        fullMapCtx.textBaseline = 'middle';
        fullMapCtx.fillText(String(idx + 1), sx, sy + 0.5);
      });
      fullMapCtx.restore();
    }

    // Draw player dot
    const pl = activeVehicle ? activeVehicle.pos : ped.pos;
    const [ux, uy] = toPx(pl.x, pl.z);
    fullMapCtx.fillStyle = '#38bdf8';
    fullMapCtx.beginPath();
    fullMapCtx.arc(ux, uy, 8, 0, Math.PI * 2);
    fullMapCtx.fill();
    fullMapCtx.strokeStyle = '#ffffff';
    fullMapCtx.lineWidth = 3;
    fullMapCtx.stroke();
  }

  function setMapOpen(flag) {
    mapOpen = !!flag;
    mapModal.classList.toggle('hidden', !mapOpen);
    if (mapOpen) {
      toastTimer = 0;
      toastEl.classList.add('hidden');
      drawFullMap();
    }
  }

  fullMapCanvas.addEventListener('click', (e) => {
    const rect = fullMapCanvas.getBoundingClientRect();
    const u = (e.clientX - rect.left) / rect.width;
    const v = (e.clientY - rect.top) / rect.height;
    const cx = u * fullMapCanvas.width;
    const cy = v * fullMapCanvas.height;

    if (itinerary && itinerary.stops.length) {
      const span = dem.span;
      for (let i = 0; i < itinerary.stops.length; i++) {
        const st = itinerary.stops[i];
        const sx = ((st.x + span * 0.5) / span) * fullMapCanvas.width;
        const sy = ((st.z + span * 0.5) / span) * fullMapCanvas.height;
        if (Math.hypot(cx - sx, cy - sy) <= 18) {
          setMapOpen(false);
          itinerary.goToStop(i, true);
          return;
        }
      }
    }

    const wx = (u - 0.5) * dem.span;
    const wz = (v - 0.5) * dem.span;
    teleportTo(wx, wz, 'Vybrané miesto na mape');
  });

  // Virtual Advertising & Building Signage Studio (Reklamy — B)
  const adStudio = createAdStudio({
    scene,
    camera,
    canvas,
    dem,
    raycastRoots: [city.cityRoot, landmarks.root],
    onTeleport: teleportTo,
    onToast: showToast,
  });

  // Toolbar actions
  const effects=streetWeather(scene,camera,mats);
  let autoLights;
  function showLighting(m){
    const lights=m.isNight || (conditions?.fog > .55) || (conditions?.rain > .4) || (conditions?.snow > .3);
    setApartmentTime(m);
    document.getElementById('tb-mood-label').textContent = conditions ? 'Ručný čas' : m.name.split(' ')[0];
    document.getElementById('hud-clock').textContent = m.clock;
    mats.streetLampBulb.emissiveIntensity = m.isNight ? 3.2 : 0.35;
    adStudio.setNight(m.isNight);
    if(lights!==autoLights){
      for(const v of vehicles)v.setHeadlights(lights);
      autoLights=lights;
    }
  }
  refreshWeather=()=>{
    effects.set(conditions);
    showLighting(envRig.applyWeather(conditions ? weatherLight(conditions) : null));
  };
  if(conditions)refreshWeather();
  function toggleMood() {
    if(weather.isOn()){
      weather.disable();
      showToast('Obnovený ručný čas');
      return;
    }
    const m=envRig.cycleMood();
    showLighting(m);
    showToast(`Čas dňa: ${m.name} (${m.clock})`);
  }

  function cycleCam() {
    camMode = (camMode + 1) % 3;
    camYawOffset = 0;
    const names = ['Pohľad zozadu', 'Pohľad z kapoty / očí', 'Filmová kamera'];
    showToast(`Kamera: ${names[camMode]}`);
  }

  function toggleLights() {
    if (!activeVehicle) {
      showToast('Svetlá zapneš po nastúpení do auta [E]');
      return;
    }
    activeVehicle.setHeadlights(!activeVehicle.headlightsOn);
    showToast(activeVehicle.headlightsOn ? 'Svetlomety zapnuté' : 'Svetlomety vypnuté');
  }

  function openStreetView() {
    const pl = activeVehicle ? activeVehicle.pos : ped.pos;
    const { lat, lon } = worldToLatLon(pl.x, pl.z);
    window.open(`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat.toFixed(6)},${lon.toFixed(6)}`, '_blank', 'noopener');
  }

  const tbScanBtn = document.getElementById('tb-scan');
  const tbScanLabel = document.getElementById('tb-scan-label');
  const toggleScanMode = () => {
    if (!scanEngine.tiles.length) {
      showToast('Bodový 3D pohľad nie je k dispozícii');
      return;
    }
    const nextOn = !scanEngine.enabled;
    scanEngine.setEnabled(nextOn);
    if (tbScanBtn) tbScanBtn.classList.toggle('active', nextOn);
    if (tbScanLabel) tbScanLabel.textContent = nextOn ? '3D body: Zap' : '3D body';
    showToast(nextOn ? 'Bodový 3D pohľad zapnutý' : 'Foto pohľad budov (reálne fasády)');
  };

  // Interactive Video-Game Itinerary, Checkpoints, GPS Arrow, Autopilot & Layman Ad Sandbox
  itinerary = createItineraryEngine({
    scene,
    camera,
    dem,
    sound,
    adStudio,
    onTeleport: (x, z, lbl, h) => {
      if (!started) {
        selectedExp = 'quest';
        startGame();
      }
      teleportTo(x, z, lbl, h);
    },
    onToast: showToast,
    onCycleMood: toggleMood,
    onToggleLidar: toggleScanMode,
    onOpenAdStudio: (mode = 'simple') => {
      if (!started) startGame();
      if (mapOpen) setMapOpen(false);
      adStudio.setPanelMode(mode === 'pro' ? 'pro' : 'simple');
      adStudio.setOpen(true);
    },
    onEnsureCarForAutopilot: (x, z, heading) => {
      if (!started) startGame();
      if (!activeVehicle && vehicles[1]) enterVehicle(vehicles[1]);
      const spot = safePlacement(city.colliderGrid,x,z,heading,activeVehicle?.hull);
      if (!spot) return;
      x=spot.x;
      z=spot.z;
      const y = dem.surfaceAt(x, z);
      if (activeVehicle) {
        activeVehicle.pos.set(x, y, z);
        activeVehicle.speed = 0;
        activeVehicle.heading = heading;
        activeVehicle.root.position.copy(activeVehicle.pos);
        activeVehicle.root.rotation.y = heading;
      } else {
        ped.pos.set(x, y, z);
        ped.heading = heading;
        ped.root.position.copy(ped.pos);
        ped.root.rotation.y = heading;
      }
      snapCamera = false;
    },
    onModalToggle: (open) => {
      if (open) {
        toastTimer = 0;
        toastEl.classList.add('hidden');
        if (mapOpen) setMapOpen(false);
        if (adStudio.isOpen()) adStudio.setOpen(false);
      }
    },
  });

  document.getElementById('btn-splash-itinerary')?.addEventListener('click', () => {
    sound.playUiTap?.();
    itinerary?.openModal('route');
  });
  document.getElementById('tb-itinerary')?.addEventListener('click', () => {
    if (mapOpen) setMapOpen(false);
    if (adStudio.isOpen()) adStudio.setOpen(false);
    itinerary?.setModalOpen(!itinerary.isModalOpen());
  });
  document.getElementById('tb-map').addEventListener('click', () => setMapOpen(!mapOpen));
  document.getElementById('tb-ads')?.addEventListener('click', () => {
    if (mapOpen) setMapOpen(false);
    itinerary?.closeModal();
    adStudio.setOpen(!adStudio.isOpen());
  });
  document.getElementById('minimap-btn').addEventListener('click', () => setMapOpen(!mapOpen));
  document.getElementById('btn-close-map').addEventListener('click', () => setMapOpen(false));
  document.getElementById('tb-mood').addEventListener('click', toggleMood);
  document.getElementById('tb-cam').addEventListener('click', cycleCam);
  document.getElementById('tb-lights').addEventListener('click', toggleLights);
  document.getElementById('tb-sv').addEventListener('click', openStreetView);
  tbScanBtn?.addEventListener('click', toggleScanMode);
  const tbMusicLabel = document.getElementById('tb-music-label');
  const cycleMusic = () => {
    const lbl = sound.cycleMusic();
    if (tbMusicLabel) tbMusicLabel.textContent = lbl;
    document.getElementById('tb-audio-label').textContent = sound.enabled ? 'Zvuk' : 'Ticho';
  };
  document.getElementById('tb-music')?.addEventListener('click', cycleMusic);
  document.getElementById('tb-audio').addEventListener('click', () => {
    sound.unlock();
    sound.setEnabled(!sound.enabled);
    document.getElementById('tb-audio-label').textContent = sound.enabled ? 'Zvuk' : 'Ticho';
    if (tbMusicLabel) tbMusicLabel.textContent = sound.getMusicLabel();
  });
  tbTouchBtn?.addEventListener('click', () => setTouchUI(!touchUI));

  // ==================== iPHONE & MOBILE MULTI-TOUCH CONTROLS ====================
  const joyZone = document.getElementById('touch-joy-zone');
  const joyKnob = document.getElementById('touch-joy-knob');
  let joyPointerId = null;
  const updateJoystick = (clientX, clientY) => {
    if (!joyZone || !joyKnob) return;
    const rect = joyZone.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const maxR = Math.max(24, rect.width * 0.36);
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    const nx = dx / maxR;
    const ny = dy / maxR;
    const mag = Math.hypot(nx, ny);
    if (mag < 0.10) {
      touchInput.joyX = 0;
      touchInput.joyY = 0;
    } else {
      touchInput.joyX = nx;
      touchInput.joyY = -ny;
    }
    joyKnob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
  };
  const resetJoystick = () => {
    joyPointerId = null;
    touchInput.joyX = 0;
    touchInput.joyY = 0;
    if (joyKnob) joyKnob.style.transform = '';
  };
  if (joyZone) {
    joyZone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      sound.unlock();
      if (itinerary?.isAutopilotActive()) itinerary.stopAutopilot(false);
      if (joyPointerId !== null) return;
      joyPointerId = e.pointerId;
      try { joyZone.setPointerCapture(e.pointerId); } catch {}
      updateJoystick(e.clientX, e.clientY);
    });
    joyZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== joyPointerId) return;
      e.preventDefault();
      updateJoystick(e.clientX, e.clientY);
    });
    const onJoyEnd = (e) => {
      if (e.pointerId !== joyPointerId) return;
      resetJoystick();
    };
    joyZone.addEventListener('pointerup', onJoyEnd);
    joyZone.addEventListener('pointercancel', onJoyEnd);
  }

  const steerPad = document.getElementById('touch-steer-pad');
  const tcLeft = document.getElementById('tc-left');
  const tcRight = document.getElementById('tc-right');
  let steerPointerId = null;
  const updateSteerPad = (clientX) => {
    if (!steerPad) return;
    const rect = steerPad.getBoundingClientRect();
    const rel = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    if (rel < -0.08) {
      touchInput.steer = Math.min(1, -rel * 1.35);
      tcLeft?.classList.add('active');
      tcRight?.classList.remove('active');
    } else if (rel > 0.08) {
      touchInput.steer = -Math.min(1, rel * 1.35);
      tcRight?.classList.add('active');
      tcLeft?.classList.remove('active');
    } else {
      touchInput.steer = 0;
      tcLeft?.classList.remove('active');
      tcRight?.classList.remove('active');
    }
  };
  const resetSteerPad = () => {
    steerPointerId = null;
    touchInput.steer = 0;
    tcLeft?.classList.remove('active');
    tcRight?.classList.remove('active');
  };
  if (steerPad) {
    steerPad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      sound.unlock();
      if (itinerary?.isAutopilotActive()) itinerary.stopAutopilot(false);
      if (steerPointerId !== null) return;
      steerPointerId = e.pointerId;
      try { steerPad.setPointerCapture(e.pointerId); } catch {}
      updateSteerPad(e.clientX);
    });
    steerPad.addEventListener('pointermove', (e) => {
      if (e.pointerId !== steerPointerId) return;
      e.preventDefault();
      updateSteerPad(e.clientX);
    });
    const onSteerEnd = (e) => {
      if (e.pointerId !== steerPointerId) return;
      resetSteerPad();
    };
    steerPad.addEventListener('pointerup', onSteerEnd);
    steerPad.addEventListener('pointercancel', onSteerEnd);
  }

  function bindHoldButton(el, onChange) {
    if (!el) return;
    let activePtrId = null;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      sound.unlock();
      if (activePtrId !== null) return;
      activePtrId = e.pointerId;
      try { el.setPointerCapture(e.pointerId); } catch {}
      el.classList.add('active');
      onChange(true);
    });
    const release = (e) => {
      if (e.pointerId !== activePtrId) return;
      activePtrId = null;
      el.classList.remove('active');
      onChange(false);
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
  }
  bindHoldButton(document.getElementById('tc-gas'), (down) => {
    if (down && itinerary?.isAutopilotActive()) itinerary.stopAutopilot(false);
    touchInput.gas = down ? 1 : 0;
  });
  bindHoldButton(document.getElementById('tc-brake'), (down) => {
    if (down && itinerary?.isAutopilotActive()) itinerary.stopAutopilot(false);
    touchInput.brake = down ? 1 : 0;
  });
  bindHoldButton(document.getElementById('tc-handbrake'), (down) => { touchInput.handbrake = down; });
  bindHoldButton(document.getElementById('tc-jump'), (down) => { touchInput.jump = down; });
  bindHoldButton(document.getElementById('tc-sprint'), (down) => { touchInput.sprint = down; });

  const handleEnterAction = () => {
    sound.unlock();
    if (activeVehicle) exitVehicle();
    else {
      const near = findNearestVehicle(6.5);
      if (near) enterVehicle(near);
      else showToast('Podiď bližšie k autu alebo ťukni na „Auto“');
    }
  };
  tcEnterBtn?.addEventListener('click', handleEnterAction);
  interactEl?.addEventListener('click', handleEnterAction);
  document.getElementById('tc-switch')?.addEventListener('click', () => {
    sound.unlock();
    const idx = activeVehicle ? (vehicles.indexOf(activeVehicle) + 1) % vehicles.length : 0;
    enterVehicle(vehicles[idx]);
  });
  document.getElementById('tc-horn')?.addEventListener('click', () => {
    sound.unlock();
    sound.playHorn();
  });

  // Keyboard & Mouse controls (guarded only when focused in text-editable form inputs!)
  const isTypingInForm = () => {
    const el = document.activeElement;
    if (!el) return false;
    if (el.isContentEditable) return true;
    const tag = el.tagName;
    if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
    if (tag === 'INPUT') {
      const t = (el.type || 'text').toLowerCase();
      return !['checkbox', 'radio', 'range', 'color', 'button', 'submit'].includes(t);
    }
    return false;
  };
  const DRIVE_KEY_CODES = new Set([
    'KeyW', 'KeyS', 'KeyA', 'KeyD',
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  ]);
  window.addEventListener('keydown', (e) => {
    if (isTypingInForm()) {
      if (e.code === 'Escape') document.activeElement.blur();
      return;
    }
    keys[e.code] = true;
    if (!started) {
      if (e.code === 'Enter' || e.code === 'Space') startGame();
      return;
    }
    if (e.code === 'Space' && !itinerary?.isModalOpen() && !mapOpen && !adStudio.billing.isModalOpen()) {
      if (document.activeElement?.tagName === 'BUTTON') document.activeElement.blur();
      e.preventDefault();
    }
    if (e.code === 'Escape' && adStudio.billing.isModalOpen()) {
      adStudio.billing.setModalOpen(false);
    } else if (adStudio.billing.isModalOpen()) {
      return;
    } else if (e.code === 'Escape' && adStudio.isPlacing()) {
      adStudio.setPlacingMode(false);
    } else if (e.code === 'KeyI' || (e.code === 'Escape' && itinerary?.isModalOpen())) {
      if (mapOpen) setMapOpen(false);
      if (adStudio.isOpen()) adStudio.setOpen(false);
      itinerary?.setModalOpen(!itinerary.isModalOpen());
    } else if (e.code === 'KeyB' || (e.code === 'Escape' && adStudio.isOpen())) {
      if (mapOpen) setMapOpen(false);
      itinerary?.closeModal();
      adStudio.setOpen(!adStudio.isOpen());
    } else if (e.code === 'KeyM' || (e.code === 'Escape' && mapOpen)) {
      if (adStudio.isOpen()) adStudio.setOpen(false);
      itinerary?.closeModal();
      setMapOpen(!mapOpen);
    } else if (itinerary?.isModalOpen() || mapOpen) {
      return;
    } else if (e.code === 'Escape' && itinerary?.getState().popupVisible) {
      itinerary.hideStopPopup();
    } else if (e.code === 'Escape' && !document.getElementById('ad-offer-card')?.classList.contains('hidden')) {
      document.getElementById('ad-offer-card')?.classList.add('hidden');
    } else if (DRIVE_KEY_CODES.has(e.code) && itinerary?.isAutopilotActive()) {
      itinerary.stopAutopilot(false);
    } else if (e.code === 'KeyE') {
      if (activeVehicle) exitVehicle();
      else {
        const near = findNearestVehicle(5.6);
        if (near) enterVehicle(near);
        else showToast('Podiď bližšie k autu alebo stlač [Tab]');
      }
    } else if (e.code === 'Tab') {
      e.preventDefault();
      const idx = activeVehicle ? (vehicles.indexOf(activeVehicle) + 1) % vehicles.length : 0;
      enterVehicle(vehicles[idx]);
    } else if (e.code === 'KeyC') {
      cycleCam();
    } else if (e.code === 'KeyN') {
      toggleMood();
    } else if (e.code === 'KeyL') {
      toggleLights();
    } else if (e.code === 'KeyH') {
      sound.playHorn();
    } else if (e.code === 'KeyV') {
      openStreetView();
    } else if (e.code === 'KeyG') {
      toggleScanMode();
    } else if (e.code === 'KeyR') {
      cycleMusic();
      showToast(`Rádio: ${sound.getMusicLabel()}`);
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });

  let pointerDownX = 0;
  let pointerDownY = 0;
  canvas.addEventListener('pointerdown', (e) => {
    if (camPointerId !== null) return;
    camPointerId = e.pointerId;
    pointerDownX = e.clientX;
    pointerDownY = e.clientY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId !== camPointerId) return;
    camYawOffset -= (e.clientX - lastMouseX) * 0.0055;
    camPitch = THREE.MathUtils.clamp(camPitch + (e.clientY - lastMouseY) * 0.004, 0.04, 0.85);
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  });
  const onCamPointerEnd = (e, isCancel = false) => {
    if (e.pointerId !== camPointerId) return;
    if (!isCancel && started) {
      const moved = Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY);
      const maxTapDrag = e.pointerType === 'touch' ? 12 : 6;
      if (moved < maxTapDrag && e.target === canvas) {
        adStudio.handleCanvasClick(e.clientX, e.clientY);
      }
    }
    camPointerId = null;
  };
  window.addEventListener('pointerup', (e) => onCamPointerEnd(e, false));
  window.addEventListener('pointercancel', (e) => onCamPointerEnd(e, true));

  const clearAllInputs = () => {
    for (const k of Object.keys(keys)) keys[k] = false;
    camPointerId = null;
    resetJoystick();
    resetSteerPad();
    clearTouchInputs();
  };
  window.addEventListener('blur', clearAllInputs);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearAllInputs();
  });

  const handleViewportResize = () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  };
  window.addEventListener('resize', handleViewportResize);
  window.addEventListener('orientationchange', () => {
    clearAllInputs();
    setTimeout(handleViewportResize, 120);
  });

  // Circular OSM Radar Minimap renderer
  const mmCanvas = document.getElementById('minimap-canvas');
  const mmCtx = mmCanvas.getContext('2d');
  const streetEl = document.getElementById('hud-street');
  const districtEl = document.getElementById('hud-district');
  const elevEl = document.getElementById('hud-elev');
  const vehNameEl = document.getElementById('hud-veh-name');
  const vehPlateEl = document.getElementById('hud-veh-plate');
  const kmhEl = document.getElementById('hud-kmh');
  const gearEl = document.getElementById('hud-gear');
  const needleEl = document.getElementById('speedo-needle');

  function drawMinimap(px, pz, heading) {
    const W = mmCanvas.width;
    const H = mmCanvas.height;
    const R = W * 0.5;
    mmCtx.clearRect(0, 0, W, H);
    mmCtx.save();
    mmCtx.beginPath();
    mmCtx.arc(R, R, R, 0, Math.PI * 2);
    mmCtx.clip();

    mmCtx.fillStyle = '#1b2636';
    mmCtx.fillRect(0, 0, W, H);

    if (minimapImg.complete && minimapImg.naturalWidth) {
      const span = dem.span;
      const u = (px + span * 0.5) / span;
      const v = (pz + span * 0.5) / span;
      const zoom = 3.8; // ~530m radius visible
      const drawW = W * zoom;
      const drawH = H * zoom;
      mmCtx.save();
      mmCtx.translate(R, R);
      mmCtx.rotate(heading - Math.PI);
      mmCtx.drawImage(minimapImg, -u * drawW, -v * drawH, drawW, drawH);

      // Draw parked cars as crisp yellow dots on radar
      for (const car of vehicles) {
        const dx = ((car.pos.x - px) / span) * drawW;
        const dz = ((car.pos.z - pz) / span) * drawH;
        mmCtx.fillStyle = '#facc15';
        mmCtx.beginPath();
        mmCtx.arc(dx, dz, 4, 0, Math.PI * 2);
        mmCtx.fill();
      }
      mmCtx.restore();
    }

    // Golden itinerary target dot (clamped on radar perimeter if far away)
    if (itinerary && itinerary.isQuestActive()) {
      const stState = itinerary.getState();
      const targetStop = itinerary.stops[stState.activeIndex];
      if (targetStop) {
        const span = dem.span;
        const zoom = 3.8;
        const drawW = W * zoom;
        const drawH = H * zoom;
        let dx = ((targetStop.x - px) / span) * drawW;
        let dz = ((targetStop.z - pz) / span) * drawH;
        const d = Math.hypot(dx, dz);
        const maxR = R - 10;
        if (d > maxR && d > 0.001) {
          dx = (dx / d) * maxR;
          dz = (dz / d) * maxR;
        }
        mmCtx.save();
        mmCtx.translate(R, R);
        mmCtx.rotate(heading - Math.PI);
        mmCtx.fillStyle = 'rgba(250, 204, 21, 0.28)';
        mmCtx.beginPath();
        mmCtx.arc(dx, dz, 9.5, 0, Math.PI * 2);
        mmCtx.fill();
        mmCtx.fillStyle = '#facc15';
        mmCtx.strokeStyle = '#0f172a';
        mmCtx.lineWidth = 2.4;
        mmCtx.beginPath();
        mmCtx.arc(dx, dz, 5.5, 0, Math.PI * 2);
        mmCtx.fill();
        mmCtx.stroke();
        mmCtx.restore();
      }
    }

    // Crisp player directional chevron at center
    mmCtx.fillStyle = '#38bdf8';
    mmCtx.strokeStyle = '#ffffff';
    mmCtx.lineWidth = 2.2;
    mmCtx.beginPath();
    mmCtx.moveTo(R, R - 11);
    mmCtx.lineTo(R + 8, R + 8);
    mmCtx.lineTo(R, R + 4);
    mmCtx.lineTo(R - 8, R + 8);
    mmCtx.closePath();
    mmCtx.fill();
    mmCtx.stroke();
    mmCtx.restore();
  }

  let paused = false;
  let rafId = 0;

  // Expose debug helper for Playwright automated playtest & QA screenshots!
  window.__GTA_RS__ = {
    startGame,
    setTouchUI,
    enterVehicle: (idx) => enterVehicle(vehicles[idx]),
    exitVehicle,
    toggleMood,
    getWeather: () => ({live:weather.isOn(),conditions,mood:envRig.getMood()}),
    cycleCam,
    teleportTo,
    setPaused: (p) => {
      paused = !!p;
      if (paused && rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!paused && !rafId) {
        clock.getDelta();
        rafId = requestAnimationFrame(tick);
      }
    },
    setCamera: (px, py, pz, lx, ly, lz) => {
      camera.position.set(px, py, pz);
      camera.lookAt(lx, ly, lz);
      const anchor = new THREE.Vector3(lx, ly, lz);
      envRig.updateAnchor(anchor, 0.016);
      scanEngine.update(anchor, camera, renderer, envRig.getMood ? envRig.getMood() : 'day');
      renderer.render(scene, camera);
    },
    ensureScanNear: async (x, z, maxTiles = 16) => {
      await scanEngine.ensureTilesNear(x, z, maxTiles);
      scanEngine.update(new THREE.Vector3(x, 0, z), camera, renderer, envRig.getMood ? envRig.getMood() : 'day');
      renderer.render(scene, camera);
      return scanEngine.getStats();
    },
    toggleScanMode,
    getScanStats: () => scanEngine.getStats(),
    stepPed: (speed, dt) => {
      ped.animate(speed, dt);
    },
    testRoadAudit: () => {
      let tested = 0, blocked = 0;
      const samples = [];
      const p = new THREE.Vector3();
      for (const rd of (osm.roads || [])) {
        if (['pedestrian', 'footway', 'path', 'service'].includes(rd.t)) continue;
        const pts = rd.p || [];
        for (let i = 0; i < pts.length - 1; i++) {
          const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
          if (Math.hypot(ax + 327, az + 86) > 500) continue;
          for (let s = 0; s <= 4; s++) {
            const t = s / 4;
            p.set(ax + (bx - ax) * t, 0, az + (bz - az) * t);
            tested++;
            if (city.colliderGrid.resolve(p, 1.25).hit) {
              blocked++;
              if (samples.length < 12) samples.push({ n: rd.n || '?', t: rd.t, x: +p.x.toFixed(1), z: +p.z.toFixed(1) });
            }
          }
        }
      }
      return { tested, blocked, samples };
    },
    renderNow: () => { renderer.render(scene, camera); },
    adStudio,
    itinerary,
    getState: () => ({
      started,
      inCar: activeVehicle ? activeVehicle.spec.name : null,
      pos: (activeVehicle ? activeVehicle.pos : ped.pos).toArray(),
      heading: activeVehicle ? activeVehicle.heading : ped.heading,
      cameraPosition: camera.position.toArray(),
      hull: activeVehicle ? {...activeVehicle.hull} : null,
      speedKmh: activeVehicle ? Math.abs(activeVehicle.speed) * 3.6 : 0,
      touchUI,
    }),
  };

  // Main 60 FPS Simulation & Render Loop
  const clock = new THREE.Clock();
  const camTarget = new THREE.Vector3();
  const camDesired = new THREE.Vector3();
  const surfNorm = new THREE.Vector3();
  let hudAccum = 0;

  function tick() {
    if (paused) {
      rafId = 0;
      return;
    }
    try {
    const dt = Math.min(0.05, clock.getDelta());
    const elapsed = clock.elapsedTime;
    effects.update(dt);

    landmarks.update(elapsed);

    const activePos = activeVehicle ? activeVehicle.pos : ped.pos;
    traffic.update(dt, activePos);

    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) toastEl.classList.add('hidden');
    }

    if (!started) {
      // Slow cinematic sunlit orbit from SW side of real diagonal Hlavné námestie
      // framing all 4 AAA cars on cobblestones, civilian player, Kostol sv. Jána Krstiteľa (-61.3°), circular fountain & baroque townhouses!
      ped.animate(0, dt);
      const ang = -0.72 + Math.sin(elapsed * 0.14) * 0.18;
      const cx = -348 + Math.sin(ang) * 28;
      const cz = -74 + Math.cos(ang) * 26;
      const cy = dem.surfaceAt(cx, cz) + 7.2;
      camera.position.set(cx, cy, cz);
      camera.lookAt(-328, dem.surfaceAt(-328, -96) + 9.2, -96);
      envRig.updateAnchor(ped.pos, dt);
      itinerary?.update(dt, elapsed, ped.pos, ped.heading, { started: false, inCar: false });
      renderer.render(scene, camera);
      return;
    }

    const keyFwd = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    const keyTurn = (keys.KeyA || keys.ArrowLeft ? 1 : 0) - (keys.KeyD || keys.ArrowRight ? 1 : 0);
    const joyMag = Math.hypot(touchInput.joyX, touchInput.joyY);
    const fwd = THREE.MathUtils.clamp(keyFwd + (activeVehicle ? (touchInput.gas - touchInput.brake) : touchInput.joyY), -1, 1);
    const turn = THREE.MathUtils.clamp(keyTurn + (activeVehicle ? touchInput.steer : -touchInput.joyX), -1, 1);
    const sprint = !!(keys.ShiftLeft || keys.ShiftRight || touchInput.sprint || (!activeVehicle && joyMag > 0.82));
    const space = !!(keys.Space || (activeVehicle ? touchInput.handbrake : touchInput.jump));

    if (!mapOpen && !itinerary?.isAutopilotActive() && !itinerary?.isModalOpen() && !adStudio.billing.isModalOpen()) {
      if (activeVehicle) {
        const v = activeVehicle;
        const maxSpeedMs = v.spec.topKmh / 3.6;

        // Silky-smooth sub-stepped vehicle physics (max 12ms step) + tangential wall-sliding!
        const braking = (fwd < 0 && v.speed > 1.2) || (fwd > 0 && v.speed < -1.2) || space;
        const subSteps = Math.max(1, Math.ceil(dt / 0.012));
        const subDt = dt / subSteps;

        for (let s = 0; s < subSteps; s++) {
          if (space) {
            v.speed *= Math.max(0, 1 - subDt * 3.0);
          } else if (braking) {
            v.speed += Math.sign(fwd) * 26.0 * subDt;
          } else if (fwd !== 0) {
            const ratio = Math.min(1, Math.abs(v.speed) / maxSpeedMs);
            const force = v.spec.accel * (1.06 - ratio * 0.80);
            v.speed += fwd * force * subDt;
            v.speed = THREE.MathUtils.clamp(v.speed, -13.0, maxSpeedMs);
          } else {
            v.speed *= Math.max(0, 1 - subDt * 0.90);
            if (Math.abs(v.speed) < 0.06) v.speed = 0;
          }

          // Smooth speed-sensitive steering (exponential damping = zero twitchiness!)
          const targetSteer = turn * (space ? 0.56 : 0.46);
          const steerAlpha = 1 - Math.exp(-11.0 * subDt);
          v.steerAngle = THREE.MathUtils.lerp(v.steerAngle, targetSteer, steerAlpha);
          let yawStep=0;
          if (Math.abs(v.speed) > 0.12) {
            const steerRate = (v.speed / v.spec.wheelbase) * Math.tan(v.steerAngle) * (space ? 1.42 : 1.0);
            const highSpeedClamp = THREE.MathUtils.clamp(1.0 - Math.abs(v.speed) / 72, 0.34, 1.0);
            yawStep = steerRate * highSpeedClamp * subDt;
          }

          const impact = driveStep(city.colliderGrid,v,v.speed*subDt,yawStep);
          if (impact>.97) v.speed=0;
          else if (impact>0) v.speed*=1-impact*.68;
        }

        // Always grounded mathematically to real DEM surface (NEVER falls through or floats!)
        v.pos.y = dem.surfaceAt(v.pos.x, v.pos.z);
        dem.normalAt(v.pos.x, v.pos.z, surfNorm);

        const fwdX = Math.sin(v.heading);
        const fwdZ = Math.cos(v.heading);
        const rightX = Math.cos(v.heading);
        const rightZ = -Math.sin(v.heading);
        const slopePitch = -(surfNorm.x * fwdX + surfNorm.z * fwdZ);
        const slopeRoll = (surfNorm.x * rightX + surfNorm.z * rightZ);
        const bodyDive = (braking ? 0.024 : -fwd * 0.013);
        const bodyRoll = -v.steerAngle * Math.min(1, Math.abs(v.speed) / 18) * 0.042;

        const suspAlpha = 1 - Math.exp(-9.5 * dt);
        v.pitch = THREE.MathUtils.lerp(v.pitch, slopePitch + bodyDive, suspAlpha);
        v.roll = THREE.MathUtils.lerp(v.roll, slopeRoll + bodyRoll, suspAlpha);

        v.root.position.copy(v.pos);
        v.root.rotation.set(v.pitch, v.heading, v.roll, 'YXZ');

        // Wheel spin animation on real GLB wheel nodes
        v.updateWheels(dt);

        const kmh = Math.abs(v.speed) * 3.6;
        const rpmNorm = THREE.MathUtils.clamp((kmh % 42) / 42 * 0.72 + (kmh / v.spec.topKmh) * 0.35, 0.08, 1.0);
        sound.updateEngine(true, rpmNorm, v.spec.baseHz, v.spec.isV8);

        if (camPointerId === null && Math.abs(v.speed) > 1.5) {
          camYawOffset = THREE.MathUtils.lerp(camYawOffset, 0, 1 - Math.exp(-2.8 * dt));
        }

        // Smooth frame-rate-independent chase camera
        const yaw = v.heading + camYawOffset;
        if (camMode === 1) {
          camera.position.set(v.pos.x + Math.sin(v.heading) * 0.6, v.pos.y + 1.38, v.pos.z + Math.cos(v.heading) * 0.6);
          camTarget.set(v.pos.x + Math.sin(v.heading) * 18, v.pos.y + 1.2, v.pos.z + Math.cos(v.heading) * 18);
        } else {
          const dist = camMode === 2 ? 9.5 : 6.4;
          const height = camMode === 2 ? 3.8 : 2.55;
          camDesired.set(
            v.pos.x - Math.sin(yaw) * dist,
            Math.max(dem.surfaceAt(v.pos.x - Math.sin(yaw) * dist, v.pos.z - Math.cos(yaw) * dist) + 0.9, v.pos.y + height + camPitch * 2.2),
            v.pos.z - Math.cos(yaw) * dist
          );
          if (snapCamera) {
            camera.position.copy(camDesired);
            snapCamera = false;
          } else {
            camera.position.lerp(camDesired, 1 - Math.exp(-9.0 * dt));
          }
          camTarget.set(v.pos.x + Math.sin(v.heading) * 2.5, v.pos.y + 1.15, v.pos.z + Math.cos(v.heading) * 2.5);
          constrainChase(city.colliderGrid,v.pos,camera.position,camTarget,dist,true,
            camera.near,camera.aspect,camera.fov);
        }
        camera.lookAt(camTarget);
      } else {
        // ON FOOT MOVEMENT
        sound.updateEngine(false, 0);
        const turnRate = 2.4;
        if (turn !== 0) ped.heading += turn * turnRate * dt;

        const fwdMag = Math.abs(fwd);
        const moveSpeed = fwdMag > 0.05 ? (sprint ? 7.2 : 3.6 * Math.min(1, fwdMag)) : 0;
        if (moveSpeed > 0) {
          const dir = Math.sign(fwd);
          ped.pos.x += Math.sin(ped.heading) * dir * moveSpeed * dt;
          ped.pos.z += Math.cos(ped.heading) * dir * moveSpeed * dt;
          ped.pos.x = THREE.MathUtils.clamp(ped.pos.x, -1920, 1920);
          ped.pos.z = THREE.MathUtils.clamp(ped.pos.z, -1920, 1920);
          city.colliderGrid.resolve(ped.pos, 0.55);
        }

        // Smooth jump arc
        if (space && ped.jumpOffset <= 0.001) ped.vy = 5.4;
        ped.vy -= 14.5 * dt;
        ped.jumpOffset = Math.max(0, ped.jumpOffset + ped.vy * dt);
        if (ped.jumpOffset === 0) ped.vy = 0;

        ped.pos.y = dem.surfaceAt(ped.pos.x, ped.pos.z) + ped.jumpOffset;
        ped.root.position.copy(ped.pos);
        ped.root.rotation.y = ped.heading;
        ped.animate(moveSpeed, dt);

        if (camPointerId === null && fwdMag > 0.05) {
          camYawOffset = THREE.MathUtils.lerp(camYawOffset, 0, Math.min(1, dt * 2.4));
        }

        const yaw = ped.heading + camYawOffset;
        if (camMode === 1) {
          camera.position.set(ped.pos.x, ped.pos.y + 1.62, ped.pos.z);
          camTarget.set(ped.pos.x + Math.sin(yaw) * 14, ped.pos.y + 1.55 - camPitch * 4, ped.pos.z + Math.cos(yaw) * 14);
        } else {
          const dist = camMode === 2 ? 7.2 : 4.5;
          const height = camMode === 2 ? 3.2 : 2.15;
          camDesired.set(
            ped.pos.x - Math.sin(yaw) * dist,
            Math.max(dem.surfaceAt(ped.pos.x - Math.sin(yaw) * dist, ped.pos.z - Math.cos(yaw) * dist) + 0.8, ped.pos.y + height + camPitch * 1.8),
            ped.pos.z - Math.cos(yaw) * dist
          );
          if (snapCamera) {
            camera.position.copy(camDesired);
            snapCamera = false;
          } else {
            camera.position.lerp(camDesired, Math.min(1, dt * 9.5));
          }
          camTarget.set(ped.pos.x + Math.sin(ped.heading) * 2.2, ped.pos.y + 1.45, ped.pos.z + Math.cos(ped.heading) * 2.2);
          constrainChase(city.colliderGrid,ped.pos,camera.position,camTarget,dist,false,
            camera.near,camera.aspect,camera.fov);
        }
        camera.lookAt(camTarget);
      }
    } else if (itinerary?.isAutopilotActive()) {
      sound.updateEngine(false, 0);
    }

    const curPos = activeVehicle ? activeVehicle.pos : ped.pos;
    const curHeading = activeVehicle ? activeVehicle.heading : ped.heading;
    envRig.updateAnchor(curPos, dt);
    scanEngine.update(curPos, camera, renderer, envRig.getMood ? envRig.getMood() : 'day');
    itinerary?.update(dt, elapsed, curPos, curHeading, { started, inCar: !!activeVehicle });

    // Update HUD smoothly (~20Hz for text, 60Hz for needle & minimap)
    const speedKmh = activeVehicle ? Math.abs(activeVehicle.speed) * 3.6 : (Math.abs(fwd) > 0.05 ? (sprint ? 24 : 11) : 0);
    const needleDeg = -130 + (Math.min(240, speedKmh) / 240) * 260;
    needleEl.setAttribute('transform', `rotate(${needleDeg.toFixed(1)} 90 90)`);
    kmhEl.textContent = String(Math.round(speedKmh));

    if (activeVehicle) {
      vehNameEl.textContent = activeVehicle.spec.name;
      vehPlateEl.textContent = `${activeVehicle.spec.plate} • ${activeVehicle.spec.year}`;
      if (activeVehicle.speed < -0.5) gearEl.textContent = 'R';
      else if (speedKmh < 1.5) gearEl.textContent = 'N';
      else if (speedKmh < 38) gearEl.textContent = '1';
      else if (speedKmh < 75) gearEl.textContent = '2';
      else if (speedKmh < 118) gearEl.textContent = '3';
      else gearEl.textContent = '4';
      interactEl.classList.add('hidden');
    } else {
      vehNameEl.textContent = 'Pešo';
      vehPlateEl.textContent = touchUI ? 'Hlavné námestie • Ťukni Auto' : 'Hlavné námestie • [Tab] auto';
      gearEl.textContent = 'P';
      const near = findNearestVehicle(touchUI ? 6.5 : 5.6);
      if (near) {
        interactEl.textContent = touchUI
          ? `Ťukni pre nastúpenie — ${near.spec.name}`
          : `[E] Nastúpiť — ${near.spec.name} (${near.spec.year})`;
        interactEl.classList.remove('hidden');
      } else {
        interactEl.classList.add('hidden');
      }
    }

    drawMinimap(curPos.x, curPos.z, curHeading);

    hudAccum += dt;
    if (hudAccum > 0.25) {
      hudAccum = 0;
      const loc = city.getStreetAndDistrict(curPos.x, curPos.z);
      streetEl.textContent = loc.street;
      districtEl.textContent = loc.district;
      elevEl.textContent = `${Math.round(dem.elevationASL(curPos.x, curPos.z))} m n. m.`;
    }

    renderer.render(scene, camera);
    } finally {
      if (!paused) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    }
  }

  const qaStartPaused = new URLSearchParams(window.location.search).has('qa');
  if (qaStartPaused) {
    paused = true;
    renderer.render(scene, camera);
  } else {
    tick();
  }
}

async function launch() {
  const params = new URLSearchParams(location.search);
  if (params.has('obec')) return (await import('./engine/cadastral3d.js')).openMunicipality();
  if (params.has('budovy')) return (await import('./engine/editor.js')).openEditor();
  return boot();
}
launch().catch((err) => {
  console.error('[GTA-RS] Boot error:', err);
  const el = document.getElementById('loading-status');
  if (el) el.textContent = `Chyba načítania: ${err.message}`;
});

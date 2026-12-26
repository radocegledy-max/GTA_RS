import {addRsPaths} from './engine/rsPaths.js';
import {driveTimeline} from './engine/driveTimeline.js';
import {partitionDriveGeometry} from './engine/driveGeometry.js';
import {bindTouchControls,movementCode} from './engine/drivingInput.js';
import {clampToWorld} from './engine/worldBounds.js';
import {westMap,mapX,mapZ,mapPoint} from './engine/westMap.js';
import westRoads from './data/sobotka-roads.json' with {type:'json'};
import {applyRoadFits} from './engine/roadFits.js';
import {addOutbuildings} from './engine/outbuildings.js';
import {OROL_ID,OROL_EAVE} from './engine/ciernyOrol.js';
import {installToolbar} from './engine/toolbar.js';
import {installBuildingPicker} from './engine/buildingPicker.js';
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
import { useAerialGround } from './engine/aerialGround.js';
import { useAerialBuildings } from './engine/aerialBuildings.js';
import {useRoofFixes53} from './engine/roofFixes53.js';
import {useRoofFixes54} from './engine/roofFixes54.js';
import {useHandModels56} from './engine/handModels56.js';
import {useRoofFixes58} from './engine/roofFixes58.js';
import {useRoofFixes67} from './engine/roofFixes67.js';
import {useFloors73} from './engine/floors73.js';
import {useRoofs77} from './engine/roofs77.js';
import {useRoofs81a} from './engine/roofs81a.js';
import {useRoofs81b} from './engine/roofs81b.js';
import {useGables84} from './engine/garageGables84.js';
import {useLoggias85} from './engine/loggias85.js';
import {useKiosk84} from './engine/kiosk84.js';
import {useTurrets83} from './engine/turrets83.js';
import {useGarages78} from './engine/garages78.js';
import {useHalls79} from './engine/halls79.js';
import {useFinish80} from './engine/overhang80.js';
import {useOutlines71,fencesOutside71} from './engine/outlines71.js';
import {useDepot63} from './engine/depot63.js';
import {useGymnasium60} from './engine/gymnasium60.js';
import {useHouse1635} from './engine/house1635_60.js';
import { createEnvironmentRig, createMaterialLibrary } from './engine/materials.js';
import { buildRimavskaSobotaLandmarks, churchTips, civicTops } from './engine/landmarks.js';
import { buildRimavskaSobotaCity } from './engine/city.js';
import {driveManual,parkVehicle,cityLimitKmh} from './engine/traction.js';
import {vehicleHull,constrainChase,safePlacement,exitSpot,armLength} from './engine/drivingCollision.js';
import { createAdMetrics67 } from './engine/adMetrics67.js';
import { VEHICLE_SPECS, loadAllAAAModels, loadBayCars, parkedCar, createVehicleInstance, createRiggedPedestrian, createAmbientTraffic, createVehicleGround } from './engine/vehicles.js';
import { SoundEngine } from './engine/audio.js';
import { createAdStudio } from './engine/adstudio.js';
import { ScanSurfelEngine, fetchScanManifest } from './engine/scanSurfels.js';
import { createItineraryEngine } from './engine/itinerary.js';
import kurinecData from './data/kurinec-osm.json' with { type: 'json' };
import { createCityAutoDrive90 } from './engine/cityAutoDrive90.js';
import { createPhotoWalls } from './engine/photoWalls.js';
import { wallColors54 } from './engine/wallColors54.js';
import { wallColors57 } from './engine/wallColors57.js';
import { buildCityFences90 } from './engine/cityFences90.js';
import {fences75,buildFences75} from './engine/fences75.js';
import { buildCityGreenery90 } from './engine/greenery90.js';
import { createCampaignStudio90 } from './engine/campaignStudio90.js';
import { applyFootprintShifts54 } from './engine/footprintShifts54.js';
import { createCarCatalogModal } from './engine/carCatalog50.js';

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
  { name: 'Sídlisko Západ', sub: 'Bytové domy a Evanjelický kostol', x: -640, z: -170 },
  { name: 'Sobôtka', sub: 'Hlavná ulica pri dome č. 59', x: -2514.9, z: -645.6, heading: 1.748 },
  { name: 'Lidl / Billa / Rimava', sub: 'Obchodné centrá & sídlisko Rimava', x: 60, z: 270 },
  { name: 'Kurinec – Zelená voda', sub: 'Vodná nádrž, 6 bazénov, tobogany & 286 chatiek', x: -206, z: 3948, heading: 0.1 },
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
  const camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.55, 6400);

  const envRig = createEnvironmentRig(renderer, scene);
  setApartmentTime(envRig.getMood());
  const mats = createMaterialLibrary(renderer);
  const sound = new SoundEngine();

  // Load real Rimavská Sobota OSM + DEM + LoD3 buildings + 2026 Real LiDAR-Baked Photo Facade Atlases + 5 AAA GLB models in parallel!
  const statusEl = document.getElementById('loading-status');
  statusEl.textContent = 'Načítavam model Rimavskej Soboty…';
  const [osm, demJson, buildings3d, scanFacades, scanManifest, survey, estimates, fencesData, greeneryData, adSurfaces, photoData, gltfAssets] = await Promise.all([
    fetch('/data/rimavska-sobota-osm.json?v=32', { cache: 'no-cache' }).then((r) => r.json()),
    fetch('/data/rimavska-sobota-dem.json?v=28', { cache: 'no-cache' }).then((r) => r.json()),
    fetch('/data/rs-buildings-3d.json?v=33', { cache: 'no-cache' }).then((r) => r.json()),
    fetch('/data/rs-scan-facades.json?v=32', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetchScanManifest('v28'),
    fetch('/data/rs-bu.json?v=37').then(r=>r.json()),
    fetch('/data/rs-height-estimates.json?v=32').then(r=>r.json()),
    fetch('/data/rs-fences90.json?v=53', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
    fetch('/data/rs-greenery90.json?v=53', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch('/data/rs-ad-surfaces90.json?v=46', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : [])).catch(() => []),
    fetch('/data/rs-photo-walls.json?v=1', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    inspection ? (params.get('pohlad')==='potraviny' ? loadBayCars().catch(()=>null) : null) : loadAllAAAModels((done, total) => {
      statusEl.textContent = `Načítavam reálne 3D modely (${done}/${total}) + 2026 3D sken Rimavskej Soboty...`;
    }),
  ]);

  for (const {id,p} of westRoads.adjustments) osm.roads[id].p = p;
  osm.roads.push(...westRoads.roads);
  applyRoadFits(osm);
  osm.waterways.push(...westRoads.waterways);
  osm.walks = westRoads.walks;
  addRsPaths(osm);
  const dem = new DemField(demJson);
  applyFootprintShifts54(buildings3d, dem);
  const scanEngine = new ScanSurfelEngine(scene, scanManifest, '/scan-tiles', 'v28');
  scanEngine.setEnabled(false); // Default OFF: Solid geometry (press [G] to inspect raw LiDAR point cloud!)
  const orol = {i:OROL_ID,h:OROL_EAVE};
  const hekschov = {i:2182,h:HEKSCHOV_EAVE};
  const teatrium = {i:2351, h:survey[2351]?.h ?? 5};
  const towers = Object.entries(churchTips).map(([id,h])=>({i:Number(id),h}));
  const civic = Object.entries(civicTops).map(([id,h])=>({i:Number(id),h}));
  applyHeights([teatrium,hekschov,orol,...towers,...civic]);
  addOutbuildings(buildings3d,osm.buildings,dem);
  useMeasuredHeights(buildings3d,survey,scanFacades?.facades,estimates);
  const numberOfWalls=Object.keys(scanFacades?.facades || {}).length;
  document.getElementById('rs-facade-count').textContent=numberOfWalls.toLocaleString('sk-SK')+' stien';
  applyHeights(buildings3d);
  useAerialGround(dem,buildings3d);
  useAerialBuildings(buildings3d);
  useRoofFixes53(buildings3d);
  useRoofFixes54(buildings3d);
  useHandModels56(buildings3d);
  useRoofFixes58(buildings3d);
  useDepot63(buildings3d);
  useGymnasium60(buildings3d);
  useHouse1635(buildings3d);
  useOutlines71(buildings3d);
  useRoofFixes67(buildings3d);
  useFloors73(buildings3d);
  useRoofs77(buildings3d);
  useRoofs81b(buildings3d);
  useRoofs81a(buildings3d);
  useTurrets83(buildings3d);
  useKiosk84(buildings3d);
  useGables84(buildings3d);
  useLoggias85(buildings3d);
  useHalls79(buildings3d);
  useFinish80(buildings3d);
  useGarages78(buildings3d);
  const landmarks = buildRimavskaSobotaLandmarks(scene, dem, mats, null,teatrium.h, Object.fromEntries(towers.map(t=>[t.i,t.h])),hekschov.h,orol.h,Object.fromEntries(civic.map(t=>[t.i,t.h])));
  document.getElementById("tb-buildings").onclick = () => location.assign("?budovy=2972");
  const city = buildRimavskaSobotaCity(scene, osm, dem, mats, landmarks.colliders, buildings3d, applyPhotoBuildings(buildings3d, mats, scanFacades), i=>parkedCar(gltfAssets,i), photoData&&createPhotoWalls(wallColors57(wallColors54(photoData)),mats));
  const fencesGroup = buildCityFences90(fencesOutside71(fences75(fencesData)), dem, mats);
  fencesGroup.add(buildFences75(dem, mats));
  scene.add(fencesGroup);
  const greeneryGroup = buildCityGreenery90(greeneryData, dem, mats);
  scene.add(greeneryGroup);
  if(inspection) {
    partitionDriveGeometry(city.cityRoot);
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
  const vehicleGround = createVehicleGround(city.cityRoot, mats, dem);
  partitionDriveGeometry(city.cityRoot);
  const traffic = createAmbientTraffic(scene, dem, city.trafficPaths, gltfAssets, vehicleGround, city.colliderGrid);

  // Minimap image
  const drawMapBase = westMap(osm);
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
    v.pos.y = vehicleGround.pose(v).y;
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
  let autoDrive = null;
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
  const picker = installBuildingPicker({canvas,camera,models:buildings3d,landmarks:landmarks.root,raw:osm.buildings,dem});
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

  const timeline=driveTimeline();
  const driveMode=document.getElementById('tb-drive');
  let cityDrive=false;
  driveMode.addEventListener('click',()=>{
    cityDrive=!cityDrive;
    driveMode.setAttribute('aria-pressed',String(cityDrive));
    document.getElementById('drive-mode').textContent=cityDrive?'Mesto':'Voľná';
    timeline.reset();
    showToast(cityDrive?`Mestská jazda do ${cityLimitKmh} km/h`:'Voľná jazda · bez obmedzovača');
  });
  function readControls(){
    const gas=keys.KeyW || keys.ArrowUp || touchInput.gas;
    const stop=keys.KeyS || keys.ArrowDown || touchInput.brake;
    const side=Number(!!(keys.KeyA || keys.ArrowLeft))-Number(!!(keys.KeyD || keys.ArrowRight));
    return {
      pedal:Number(!!gas)-Number(!!stop),
      turn:THREE.MathUtils.clamp(side+touchInput.steer,-1,1),
      brake:!!(keys.Space || touchInput.handbrake || (gas && stop)),
      parking:cityDrive,boost:!!(keys.ShiftLeft || keys.ShiftRight)
    };
  }
  function recordControls(t=performance.now()){
    if(activeVehicle && !mapOpen)timeline.push(t,readControls());
  }
  const clearTouchInputs = bindTouchControls(touchControlsEl,touchInput,()=>{
    sound.unlock();
    if (itinerary?.isAutopilotActive()) itinerary.stopAutopilot(false);
  },recordControls);

  function syncModeClasses() {
    const inCar = !!activeVehicle;
    document.body.classList.toggle('mode-car', inCar);
    document.body.classList.toggle('mode-foot', !inCar);
    if (tcEnterBtn) tcEnterBtn.textContent = inCar ? 'Vystúpiť' : 'Nastúpiť';
    clearTouchInputs();
    timeline.reset();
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
    if (activeVehicle) parkVehicle(activeVehicle);
    parkVehicle(v);
    activeVehicle = v;
    ped.root.visible = false;
    camYawOffset = 0;
    snapCamera = true;
    syncModeClasses();
    showToast(
      touchUI
        ? `Šoféruješ: ${v.spec.name} (${v.spec.year})`
        : `${v.spec.name} · ${cityDrive ? "Mesto" : "Voľná jazda · Shift pre plný výkon"} · Medzerník brzdí`
    );
  }

  function exitVehicle() {
    if (!activeVehicle) return;
    autoDrive?.stop();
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
    parkVehicle(v);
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
    const spot = safePlacement(city.colliderGrid,...clampToWorld(x,z),direction,activeVehicle?.hull);
    if (!spot) {
      showToast('Na tomto mieste sa nedá bezpečne zastaviť.');
      return;
    }
    x=spot.x;
    z=spot.z;
    const y = dem.surfaceAt(x, z);
    if (activeVehicle) {
      activeVehicle.pos.set(x, y, z);
      parkVehicle(activeVehicle);
      if (typeof heading === 'number' && !Number.isNaN(heading)) {
        activeVehicle.heading = heading;
        activeVehicle.root.rotation.y = heading;
      }
      activeVehicle.pos.y = vehicleGround.pose(activeVehicle).y;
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
    hudAccum = 1;
    if (label) showToast(`Presun na ${label}`);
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
    // v86: the music starts with the game, so the button says what is playing from the start
    { const label = document.getElementById('tb-music-label'); if (label) label.textContent = sound.getMusicLabel(); }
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
    if (params.get("superadmin") === "1") adStudio.setOpen(true, "admin");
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
    b.addEventListener('click', () => teleportTo(p.x, p.z, p.name,p.heading));
    poiList.appendChild(b);
  });

  function drawFullMap() {
    const w = fullMapCanvas.width;
    const h = fullMapCanvas.height;
    fullMapCtx.fillStyle = '#141d2a';
    fullMapCtx.fillRect(0, 0, w, h);
    if (minimapImg.complete && minimapImg.naturalWidth) {
      drawMapBase(fullMapCtx,minimapImg,mapX(-2016)*w,0,(1-mapX(-2016))*w,mapZ(2016)*h);
    }
    const toPx = (wx, wz) => [mapX(wx)*w,mapZ(wz)*h];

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
      picker.close();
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
      for (let i = 0; i < itinerary.stops.length; i++) {
        const st = itinerary.stops[i];
        const sx = mapX(st.x) * fullMapCanvas.width;
        const sy = mapZ(st.z) * fullMapCanvas.height;
        if (Math.hypot(cx - sx, cy - sy) <= 18) {
          setMapOpen(false);
          itinerary.goToStop(i, true);
          return;
        }
      }
    }

    const [wx,wz]=mapPoint(u,v);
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
      picker.close();
      if (!started) startGame();
      if (mapOpen) setMapOpen(false);
      adStudio.setPanelMode(mode === 'pro' ? 'pro' : 'simple');
      adStudio.setOpen(true);
    },
    onEnsureCarForAutopilot: (x, z, heading) => {
      if (!started) startGame();
      if (!activeVehicle && vehicles[1]) enterVehicle(vehicles[1]);
      const spot = safePlacement(city.colliderGrid,...clampToWorld(x,z),heading,activeVehicle?.hull);
      if (!spot) return;
      x=spot.x;
      z=spot.z;
      const y = dem.surfaceAt(x, z);
      if (activeVehicle) {
        activeVehicle.pos.set(x, y, z);
        parkVehicle(activeVehicle);
        activeVehicle.heading = heading;
        activeVehicle.pos.y = vehicleGround.pose(activeVehicle).y;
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
        picker.close();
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

  // Autonomous Non-Repeating Full-City Car Drive (Auto-jazda [P])
  const tbAutoDriveBtn = document.getElementById('tb-autodrive');
  const autoDriveBanner = document.getElementById('autodrive-banner');
  const autoDriveLabel = document.getElementById('autodrive-label');
  const autoDriveSub = document.getElementById('autodrive-sub');
  const autoDriveFill = document.getElementById('autodrive-progress-fill');
  const autoDrivePauseBtn = document.getElementById('autodrive-pause');
  const autoDriveSpeedBtn = document.getElementById('autodrive-speed');
  const autoDriveJumpBtn = document.getElementById('autodrive-jump');
  const autoDriveTakeBtn = document.getElementById('autodrive-take');

  function syncAutoDriveUI(stats) {
    const on = !!stats?.active;
    tbAutoDriveBtn?.classList.toggle('active', on);
    tbAutoDriveBtn?.setAttribute('aria-pressed', String(on));
    autoDriveBanner?.classList.toggle('hidden', !on);
    if (!on) return;
    const prefix = stats.paused ? '⏸ Pozastavené' : stats.isTransit ? '↪ Presun' : '🚗 Auto-jazda';
    if (autoDriveLabel) {
      autoDriveLabel.textContent = `${prefix} · ${stats.streetName}${stats.streetName !== stats.district ? ' (' + stats.district + ')' : ''}`;
    }
    if (autoDriveSub) {
      autoDriveSub.textContent = `${stats.visitedEdges} / ${stats.totalEdges} úsekov (${stats.pct.toFixed(1)} %) · ${stats.visitedKm.toFixed(1)} / ${stats.totalKm.toFixed(1)} km bez opakovania`;
    }
    if (autoDriveFill) autoDriveFill.style.width = `${Math.min(100, stats.pct).toFixed(1)}%`;
    if (autoDrivePauseBtn) autoDrivePauseBtn.textContent = stats.paused ? '▶' : '⏸';
    if (autoDriveSpeedBtn) autoDriveSpeedBtn.textContent = `${stats.speedMult}×`;
  }

  autoDrive = createCityAutoDrive90(osm.roads, kurinecData.roads, {
    onStateChange: syncAutoDriveUI,
    onToast: showToast,
  });

  function startAutoDriveTour() {
    if (!started) {
      selectedExp = 'freeroam';
      startGame();
    }
    if (mapOpen) setMapOpen(false);
    if (adStudio.isOpen()) adStudio.setOpen(false);
    itinerary?.closeModal();
    if (itinerary?.isAutopilotActive()) itinerary.stopAutopilot(true);
    if (!activeVehicle) enterVehicle(vehicles[1] || vehicles[0]);
    if (!activeVehicle) return false;
    const ok = autoDrive.start(activeVehicle);
    if (ok) {
      const st = autoDrive.getStats();
      showToast(`🚗 Auto-jazda spustená — prejde všetkých ${st.totalEdges} úsekov (${st.totalKm.toFixed(1)} km) bez opakovania`);
    }
    return ok;
  }

  function stopAutoDriveTour(silent = false) {
    if (!autoDrive?.isActive()) return;
    autoDrive.stop();
    if (!silent) showToast('🚗 Prevzal si volant');
  }

  function toggleAutoDrive() {
    if (autoDrive?.isActive()) stopAutoDriveTour(false);
    else startAutoDriveTour();
  }

  tbAutoDriveBtn?.addEventListener('click', toggleAutoDrive);
  autoDrivePauseBtn?.addEventListener('click', () => autoDrive?.togglePause());
  autoDriveSpeedBtn?.addEventListener('click', () => {
    const m = autoDrive?.cycleSpeed();
    if (m) showToast(`Auto-jazda rýchlosť: ${m}×`);
  });
  autoDriveJumpBtn?.addEventListener('click', () => {
    if (activeVehicle) {
      autoDrive?.jumpToNextDistrict(activeVehicle);
      snapCamera = true;
    }
  });
  autoDriveTakeBtn?.addEventListener('click', () => stopAutoDriveTour(false));

  document.getElementById('tb-map').addEventListener('click', () => setMapOpen(!mapOpen));
  function togglePicker() {
    if (!started || mapOpen || itinerary?.isModalOpen() || adStudio.billing.isModalOpen()) return;
    if (adStudio.isOpen() || adStudio.isPlacing()) {
      showToast('Najprv zatvor 3D nápisy.');
      return;
    }
    document.getElementById('ad-offer-card')?.classList.add('hidden');
    picker.toggle();
  }
  document.getElementById('tb-identify').addEventListener('click', togglePicker);
  const campaignStudio = createCampaignStudio90({
    scene,
    dem,
    renderer,
    camera,
    adStudio,
    surfaces: adSurfaces,
    streetAt: (x, z) => city.getStreetAndDistrict(x, z)?.street || '',
    onTeleport: (vx, vz, tx, tz, label) => {
      if (!started) startGame();
      teleportTo(vx, vz, Math.atan2(tx - vx, tz - vz), label);
    },
    onToast: showToast,
  });
  // Ad measurement (v67): what visitors could really see. Nothing is counted while the owner
  // is editing surfaces or looking at the map. Report: /meranie.html
  const adMetrics = createAdMetrics67({
    scene,
    camera,
    clearDistance: (from, to) => armLength(city.colliderGrid, from, to, 0.05),
    isActive: () => started && !mapOpen && !adStudio.isOpen() && !adStudio.isPlacing() &&
      !campaignStudio.isOpen() && !campaignStudio.isAdminMode() && document.visibilityState === 'visible',
  });
  addEventListener('gta-rs-ad-click', (e) => adMetrics.click(e.detail?.slotId));
  window.__adMetrics67 = adMetrics; // console check: __adMetrics67.debug()
  document.getElementById('tb-admin-ads')?.addEventListener('click', () => {
    picker.close();
    if (mapOpen) setMapOpen(false);
    if (adStudio.isOpen()) adStudio.setOpen(false);
    itinerary?.closeModal();
    carCatalogModal.close();
    if (!started) startGame();
    campaignStudio.toggleAdminMode();
  });
  document.getElementById('tb-ads')?.addEventListener('click', () => {
    picker.close();
    if (mapOpen) setMapOpen(false);
    itinerary?.closeModal();
    campaignStudio.close();
    campaignStudio.setAdminMode(false);
    adStudio.setOpen(!adStudio.isOpen());
  });
  const carCatalogModal = createCarCatalogModal();
  document.getElementById('tb-campaign')?.addEventListener('click', () => {
    picker.close();
    if (mapOpen) setMapOpen(false);
    if (adStudio.isOpen()) adStudio.setOpen(false);
    itinerary?.closeModal();
    carCatalogModal.close();
    campaignStudio.open();
  });
  document.getElementById('tb-cars50')?.addEventListener('click', () => {
    picker.close();
    if (mapOpen) setMapOpen(false);
    if (adStudio.isOpen()) adStudio.setOpen(false);
    itinerary?.closeModal();
    campaignStudio.close();
    carCatalogModal.open();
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
  const tbFencesBtn = document.getElementById('tb-fences');
  const tbFencesLabel = document.getElementById('tb-fences-label');
  const setFencesVisible = (on) => {
    fencesGroup.visible = !!on;
    tbFencesBtn?.classList.toggle('active', fencesGroup.visible);
    if (tbFencesLabel) tbFencesLabel.textContent = fencesGroup.visible ? 'Ploty: Zap.' : 'Ploty: Vyp.';
    return fencesGroup.visible;
  };
  tbFencesBtn?.addEventListener('click', () => {
    const on = setFencesVisible(!fencesGroup.visible);
    showToast(on ? 'Ploty a zábradlia: Zapnuté' : 'Ploty a zábradlia: Vypnuté');
  });
  document.getElementById('tb-audio').addEventListener('click', () => {
    sound.unlock();
    sound.setEnabled(!sound.enabled);
    document.getElementById('tb-audio-label').textContent = sound.enabled ? 'Zvuk' : 'Ticho';
    if (tbMusicLabel) tbMusicLabel.textContent = sound.getMusicLabel();
  });
  tbTouchBtn?.addEventListener('click', () => setTouchUI(!touchUI));

  // ==================== iPHONE & MOBILE MULTI-TOUCH CONTROLS ====================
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
  function clearMovementKeys() {
    for (const code of Object.keys(keys)) keys[code] = false;
    timeline.reset();
  }
  document.addEventListener('focusin', () => {
    if (isTypingInForm()) clearMovementKeys();
  });
  window.addEventListener('keydown', (e) => {
    if (isTypingInForm()) {
      if (e.code === 'Escape') document.activeElement.blur();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    const move = movementCode(e);
    if (!started) {
      if (e.code === 'Enter' || move === 'Space') startGame();
      return;
    }
    if (move) {
      if (itinerary?.isModalOpen() || mapOpen || adStudio.billing.isModalOpen()) return;
      if (move === 'Space' && document.activeElement?.tagName === 'BUTTON') document.activeElement.blur();
      if (!move.startsWith('Shift')) {
        e.preventDefault();
        if (itinerary?.isAutopilotActive()) itinerary.stopAutopilot(false);
        if (autoDrive?.isActive()) stopAutoDriveTour(false);
      }
      if(!keys[move]){keys[move]=true;recordControls(e.timeStamp);}
      return;
    }
    if (e.repeat) return;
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
    } else if (e.code === 'Escape' && campaignStudio.isOpen()) {
      campaignStudio.close();
    } else if (campaignStudio.isOpen()) {
      return;
    } else if (e.code === 'Escape' && campaignStudio.isAdminMode()) {
      campaignStudio.setAdminMode(false);
    } else if (e.code === 'KeyK') {
      picker.close();
      if (mapOpen) setMapOpen(false);
      if (adStudio.isOpen()) adStudio.setOpen(false);
      itinerary?.closeModal();
      campaignStudio.open();
    } else if (e.code === 'KeyB' || (e.code === 'Escape' && adStudio.isOpen())) {
      picker.close();
      if (mapOpen) setMapOpen(false);
      itinerary?.closeModal();
      adStudio.setOpen(!adStudio.isOpen());
    } else if (e.code === 'KeyM' || (e.code === 'Escape' && mapOpen)) {
      if (adStudio.isOpen()) adStudio.setOpen(false);
      itinerary?.closeModal();
      setMapOpen(!mapOpen);
    } else if (itinerary?.isModalOpen() || mapOpen) {
      return;
    } else if (e.code === 'KeyP') {
      toggleAutoDrive();
    } else if (e.code === 'KeyJ') {
      if (!document.getElementById('tb-menu').hidden) document.getElementById('tb-more').click();
      togglePicker();
    } else if (e.code === 'Escape' && picker.active()) {
      picker.close();
    } else if (e.code === 'Escape' && itinerary?.getState().popupVisible) {
      itinerary.hideStopPopup();
    } else if (e.code === 'Escape' && !document.getElementById('ad-offer-card')?.classList.contains('hidden')) {
      document.getElementById('ad-offer-card')?.classList.add('hidden');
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
      showToast(sound.getMusicLabel());
    } else if (e.code === 'KeyO') {
      const on = setFencesVisible(!fencesGroup.visible);
      showToast(on ? 'Ploty a zábradlia: Zapnuté' : 'Ploty a zábradlia: Vypnuté');
    }
  });
  window.addEventListener('keyup', (e) => {
    const move = movementCode(e);
    if(move && keys[move]){keys[move]=false;recordControls(e.timeStamp);}
    if (e.key === 'Meta') clearMovementKeys();
  }, true);

  let pointerDownX = 0;
  let pointerDownY = 0;
  let pickerTap = false;
  canvas.addEventListener('pointerdown', (e) => {
    if (camPointerId !== null) return;
    camPointerId = e.pointerId;
    pointerDownX = e.clientX;
    pointerDownY = e.clientY;
    pickerTap = picker.active() && e.button === 0;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId !== camPointerId) return;
    if (pickerTap && Math.hypot(e.clientX-pointerDownX,e.clientY-pointerDownY) >= (e.pointerType === 'touch' ? 12 : 6)) pickerTap = false;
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
        if (picker.active()) {
          if (pickerTap && e.button === 0) picker.pick(e.clientX, e.clientY);
        } else if (!pickerTap) adStudio.handleCanvasClick(e.clientX, e.clientY);
      }
    }
    camPointerId = null;
  };
  window.addEventListener('pointerup', (e) => onCamPointerEnd(e, false));
  window.addEventListener('pointercancel', (e) => onCamPointerEnd(e, true));

  const clearAllInputs = () => {
    clearMovementKeys();
    camPointerId = null;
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
      drawMapBase(mmCtx,minimapImg,-u*drawW,-v*drawH,drawW,drawH);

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
    setFencesVisible,
    campaignStudio,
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
    heightAt: (x, z) => dem.heightAt(x, z),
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
    campaignStudio,
    itinerary,
    startAutoDrive: startAutoDriveTour,
    stopAutoDrive: () => stopAutoDriveTour(true),
    getAutoDriveStats: () => autoDrive?.getStats() ?? null,
    jumpAutoDriveDistrict: () => activeVehicle ? autoDrive?.jumpToNextDistrict(activeVehicle) : false,
    getState: () => ({
      started,
      inCar: activeVehicle ? activeVehicle.spec.name : null,
      pos: (activeVehicle ? activeVehicle.pos : ped.pos).toArray(),
      heading: activeVehicle ? activeVehicle.heading : ped.heading,
      cameraPosition: camera.position.toArray(),
      hull: activeVehicle ? {...activeVehicle.hull} : null,
      speedKmh: activeVehicle ? Math.abs(activeVehicle.speed) * 3.6 : 0,
      touchUI,
      autoDrive: autoDrive?.getStats() ?? null,
    }),
  };

  // Main 60 FPS Simulation & Render Loop
  const clock = new THREE.Clock();
  const camTarget = new THREE.Vector3();
  const camDesired = new THREE.Vector3();
  let hudAccum = 1;

  function tick() {
    if (paused) {
      rafId = 0;
      return;
    }
    try {
    // The car takes 120 Hz substeps. Keep input responsive down to 5 fps
    // while capping long stalls, e.g. after restoring a background tab.
    const dt = Math.min(activeVehicle ? .2 : .05, clock.getDelta());
    adMetrics.update(); // real time, not the capped dt: a slow device must not shorten what was seen
    const elapsed = clock.elapsedTime;
    const frameTime=performance.now();
    effects.update(dt);

    landmarks.update(elapsed);
    if(mats.rimavaFlow) mats.rimavaFlow.userData.time.value=elapsed;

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

    const manual=!mapOpen && !itinerary?.isAutopilotActive() && !itinerary?.isModalOpen() && !adStudio.billing.isModalOpen();
    if(!manual)timeline.reset();
    if (manual) {
      if (activeVehicle) {
        const v = activeVehicle;
        const xBefore = v.pos.x, zBefore = v.pos.z;
        let braking=false;
        if (autoDrive?.isActive()) {
          timeline.reset();
          if (Math.abs(touchInput.gas) > 0.15 || Math.abs(touchInput.brake) > 0.15 || Math.abs(touchInput.steer) > 0.15) {
            stopAutoDriveTour(false);
          } else {
            braking = autoDrive.step(v, dt, city.colliderGrid);
          }
        } else {
          timeline.step(frameTime,dt,readControls(),(state,duration)=>{
            braking=driveManual(city.colliderGrid,v,state,duration) || braking;
          });
        }

        const {y, slopePitch, slopeRoll} = vehicleGround.pose(v);
        v.pos.y = y;
        const bodyDive = braking ? Math.sign(v.speed) * 0.024 : -fwd * 0.013;
        const bodyRoll = -v.steerAngle * Math.min(1, Math.abs(v.speed) / 18) * 0.042;

        const suspAlpha = 1 - Math.exp(-9.5 * dt);
        v.pitch = THREE.MathUtils.lerp(v.pitch, slopePitch + bodyDive, suspAlpha);
        v.roll = THREE.MathUtils.lerp(v.roll, slopeRoll * 0.14 + bodyRoll, suspAlpha);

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
            // Track translation exactly. Damping forward motion too would
            // retract the camera on every reverse even on an empty road.
            camera.position.x += v.pos.x - xBefore;
            camera.position.z += v.pos.z - zBefore;
            camera.position.lerp(camDesired, 1 - Math.exp(-19 * dt));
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
          [ped.pos.x,ped.pos.z] = clampToWorld(ped.pos.x,ped.pos.z);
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

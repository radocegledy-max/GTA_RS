import * as THREE from 'three';
import { createPBRMaterials, createSkyTexture } from './pbr-materials.js';
import { buildRealRimavskaSobota, worldToLatLon, latLonToWorld } from './real-city-builder.js';
import { VEHICLE_SPECS, createDetailedCarMesh, createOnFootCharacter } from './vehicles-3d.js';
import { RetroAudioEngine } from './audio-es.js';

// Real verified Rimavská Sobota teleport landmarks (EXACT OSM coordinates!)
const REAL_TELEPORTS = [
  { name: 'Hlavné námestie', sub: 'Kostol sv. Jána Krstiteľa & Čierny orol', x: -327, z: -42, yaw: Math.PI },
  { name: 'JYSK & Tesco (P. Hostinského)', sub: 'Obchodná zóna & Kruhový objazd', x: -165, z: 910, yaw: Math.PI * 0.25 },
  { name: 'Malohontská — Kruháč & Kaufland', sub: 'Hlavný ťah centrom Rimavskej Soboty', x: -248, z: 168, yaw: Math.PI * 0.5 },
  { name: 'Sídlisko Západ (L. Novomeského)', sub: 'Paneláky a kruhový objazd Cukrovarská', x: -1525, z: 125, yaw: Math.PI },
  { name: 'Zimný štadión & Mestská plaváreň', sub: 'Športový areál & Lidl', x: -1330, z: -58, yaw: -Math.PI * 0.5 },
  { name: 'Dom Kultúry & Gemerské múzeum', sub: 'Námestie Š. M. Daxnera & Župný dom', x: -165, z: 45, yaw: 0 },
  { name: 'Billa & Lidl (Rožňavská)', sub: 'Východný ťah mesta', x: 105, z: 265, yaw: Math.PI * 0.4 },
  { name: 'Kruhový objazd Cukrovarská / Sobôtka', sub: 'Slovnaft & výjazd na I/16', x: -1520, z: -425, yaw: -Math.PI * 0.5 },
  { name: 'Krajská Hvezdáreň & Kaštieľ', sub: 'Tomašová & juhozápad mesta', x: -1205, z: 865, yaw: -Math.PI * 0.3 },
  { name: 'Košická cesta (I/16) & Shell', sub: 'Hlavný tranzitný ťah', x: -588, z: -1055, yaw: Math.PI * 0.5 },
];

class GTARimavskaSobotaReal3D {
  constructor() {
    this.canvas = document.getElementById('gl-canvas');
    this.audio = new RetroAudioEngine();

    // 1. THREE.JS PHOTOREALISTIC RENDERER (PCFSoftShadowMap + ACES Filmic!)
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2('#c8dcf0', 0.00058);

    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.35, 3400);

    // 2. SKY DOME + BRIGHT DAYLIGHT SUN & HEMISPHERE LIGHTING (Matching Humenné Simulator!)
    this.skyTextures = {
      noon: createSkyTexture('noon'),
      sunset: createSkyTexture('sunset'),
      night: createSkyTexture('night'),
    };
    const skyGeo = new THREE.SphereGeometry(2800, 32, 18);
    this.skyMat = new THREE.MeshBasicMaterial({ map: this.skyTextures.noon, side: THREE.BackSide, fog: false });
    this.skyDome = new THREE.Mesh(skyGeo, this.skyMat);
    this.scene.add(this.skyDome);

    this.hemiLight = new THREE.HemisphereLight('#c4e0ff', '#6a7852', 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff6e5', 2.45);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 360;
    const S = 95;
    this.sunLight.shadow.camera.left = -S;
    this.sunLight.shadow.camera.right = S;
    this.sunLight.shadow.camera.top = S;
    this.sunLight.shadow.camera.bottom = -S;
    this.sunLight.shadow.bias = -0.0006;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.mats = createPBRMaterials();

    // State
    this.started = false;
    this.ready = false;
    this.time = 0;
    this.mood = 'noon'; // Crisp sunlit daylight by default (matches Humenné Simulator screenshots!)
    this.moods = ['noon', 'sunset', 'night'];
    this.moodLabels = { noon: 'Slnečný deň', sunset: 'Zlatá hodinka', night: 'Nočná jazda' };
    this.camMode = 0;
    this.camLabels = ['GTA 3D Chase', 'Kapota', 'Kruhová (Orbit)', 'Letecká 3D'];
    this.orbitYaw = 0.5;
    this.orbitPitch = 0.28;
    this.draggingOrbit = false;
    this.lastMouse = [0, 0];

    this.inCar = true;
    this.selectedCarIdx = 0;
    this.playerCar = {
      spec: VEHICLE_SPECS[0],
      x: -327,
      z: -42,
      y: 0.14,
      yaw: Math.PI, // Facing North straight at real Kostol sv. Jána Krstiteľa on Hlavné námestie!
      speed: 0,
      vx: 0,
      vz: 0,
      steerAngle: 0,
      wheelSpin: 0,
      pitch: 0,
      roll: 0,
      health: 100,
    };
    this.ped = { x: -323, z: -42, y: 0.14, yaw: Math.PI, moving: false };
    this.wantedLevel = 0;
    this.wantedTimer = 0;
    this.shake = 0;

    this.keys = {};
    this.touchInput = { left: false, right: false, up: false, down: false, drift: false };
    this.openDrawer = null;
    this.toastTimer = 0;
    this.bannerTimer = 0;
    this.lastStreetName = '';
    this.osmData = null;
    this.city = null;
    this.traffic = [];
    this.customOverlayGroup = new THREE.Group();
    this.scene.add(this.customOverlayGroup);

    // Build all 4 detailed smooth clearcoat 3D cars + on-foot runner!
    this.playerCarMeshes = VEHICLE_SPECS.map((sp) => {
      const m = createDetailedCarMesh(sp);
      m.root.visible = false;
      this.scene.add(m.root);
      return m;
    });
    this.playerCarMeshes[0].root.visible = true;

    this.runner = createOnFootCharacter();
    this.runner.group.visible = false;
    this.scene.add(this.runner.group);

    // VB Patrol Car
    this.vbMesh = createDetailedCarMesh(VEHICLE_SPECS[3], null, true);
    this.vbMesh.root.visible = false;
    this.scene.add(this.vbMesh.root);
    this.vbCar = { active: false, x: -240, z: 0, yaw: 0, wheelSpin: 0 };

    // Minimap & Fullmap
    this.minimapCanvas = document.getElementById('minimap-canvas');
    this.minimapCtx = this.minimapCanvas.getContext('2d');
    this.fullmapCanvas = document.getElementById('fullmap-canvas');
    this.fullmapCtx = this.fullmapCanvas.getContext('2d');

    this.bindEvents();
    this.populateUI();
    this.loadRealRimavskaSobota();

    this.lastFrame = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  async loadRealRimavskaSobota() {
    const badge = document.getElementById('loading-status');
    try {
      const res = await fetch('/data/rimavska-sobota-osm.json');
      this.osmData = await res.json();
      this.city = buildRealRimavskaSobota(this.osmData, this.mats);
      this.scene.add(this.city.root);

      this.spawnRealTraffic();
      this.ready = true;
      // Snap initial spawn cleanly onto the real Hlavné námestie road facing Kostol sv. Jána Krstiteľa!
      this.teleportTo(-328, -22, Math.PI, 'Hlavné námestie', true);
      if (badge) {
        badge.textContent = `REÁLNA RIMAVSKÁ SOBOTA • ${this.osmData.buildings.length.toLocaleString('sk-SK')} 3D BUDOV • ${this.osmData.roads.length} ULÍC`;
      }
      const btn = document.getElementById('btn-play-gta');
      if (btn) btn.disabled = false;
      this.snapCamera();
    } catch (err) {
      if (badge) badge.textContent = 'Chyba načítania OSM mapy: ' + err.message;
    }
  }

  spawnRealTraffic() {
    const paths = this.city.drivablePaths;
    if (!paths || paths.length === 0) return;
    const colors = ['#f3f4f6', '#2b323d', '#9e2a2b', '#2b5f8c', '#4b6b4c', '#d4a238', '#70757d'];
    const count = Math.min(16, paths.length);
    for (let i = 0; i < count; i++) {
      const road = paths[Math.floor((i * 29) % paths.length)];
      const spec = VEHICLE_SPECS[i % VEHICLE_SPECS.length];
      const meshObj = createDetailedCarMesh(spec, colors[i % colors.length]);
      this.scene.add(meshObj.root);
      const seg = Math.floor(Math.random() * (road.p.length - 1));
      const [x1, z1] = road.p[seg], [x2, z2] = road.p[seg + 1];
      this.traffic.push({
        spec,
        meshObj,
        road,
        seg,
        t: Math.random(),
        dir: i % 2 === 0 ? 1 : -1,
        x: x1,
        z: z1,
        yaw: Math.atan2(x2 - x1, z2 - z1),
        speed: 9 + (i % 6) * 1.8,
        wheelSpin: 0,
      });
    }
  }

  bindEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    });

    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const k = e.key.toLowerCase();
      this.keys[k] = true;
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!this.started) {
        if ((k === 'enter' || k === ' ') && this.ready) this.startGame();
        return;
      }
      if (k === '1') this.selectVehicle(0);
      if (k === '2') this.selectVehicle(1);
      if (k === '3') this.selectVehicle(2);
      if (k === '4') this.selectVehicle(3);
      if (k === 'c') this.cycleCamera();
      if (k === 'n') this.cycleMood();
      if (k === 'e') this.audio.honk(this.playerCar.spec);
      if (k === 'f') this.toggleOnFoot();
      if (k === 'm') this.toggleDrawer('map');
      if (k === 'v') this.toggleDrawer('streetview');
      if (k === 'l') this.toggleDrawer('layers');
      if (k === 'r') this.clearWantedAndRepair();
      if (k === 'escape' && this.openDrawer) this.toggleDrawer(null);
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.key.toLowerCase()] = false;
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.camMode === 2) {
        this.draggingOrbit = true;
        this.lastMouse = [e.clientX, e.clientY];
      }
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.draggingOrbit) return;
      this.orbitYaw -= (e.clientX - this.lastMouse[0]) * 0.008;
      this.orbitPitch = Math.max(0.08, Math.min(1.15, this.orbitPitch + (e.clientY - this.lastMouse[1]) * 0.006));
      this.lastMouse = [e.clientX, e.clientY];
    });
    window.addEventListener('pointerup', () => { this.draggingOrbit = false; });

    const bindTouch = (id, prop) => {
      const el = document.getElementById(id);
      if (!el) return;
      const set = (v) => (e) => { e.preventDefault(); this.touchInput[prop] = v; };
      el.addEventListener('pointerdown', set(true));
      el.addEventListener('pointerup', set(false));
      el.addEventListener('pointerleave', set(false));
      el.addEventListener('pointercancel', set(false));
    };
    bindTouch('tc-left', 'left');
    bindTouch('tc-right', 'right');
    bindTouch('tc-gas', 'up');
    bindTouch('tc-brake', 'down');
    bindTouch('tc-drift', 'drift');
  }

  populateUI() {
    const splashPicker = document.getElementById('splash-car-picker');
    splashPicker.innerHTML = VEHICLE_SPECS.map(
      (v, i) => `
      <button class="splash-car-btn ${i === 0 ? 'active' : ''}" data-car="${i}">
        <span class="splash-car-swatch" style="background:${v.swatch}"></span>
        <span class="splash-car-name">${v.name}</span>
        <span class="splash-car-meta">${v.year} • ${v.plate}</span>
      </button>`
    ).join('');
    splashPicker.querySelectorAll('.splash-car-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.car);
        this.selectVehicle(idx, true);
        splashPicker.querySelectorAll('.splash-car-btn').forEach((b, i) => b.classList.toggle('active', i === idx));
      });
    });

    const quickStrip = document.getElementById('car-quick-strip');
    quickStrip.innerHTML = VEHICLE_SPECS.map(
      (v, i) => `<button class="car-pill ${i === 0 ? 'active' : ''}" data-car="${i}">${i + 1}. ${v.shortName}</button>`
    ).join('');
    quickStrip.querySelectorAll('.car-pill').forEach((btn) => {
      btn.addEventListener('click', () => this.selectVehicle(Number(btn.dataset.car)));
    });

    const tpList = document.getElementById('teleport-list');
    tpList.innerHTML = REAL_TELEPORTS.map(
      (tp, i) => `<button class="tp-btn" data-tp="${i}"><span class="tp-name">${tp.name}</span><span class="tp-sub">${tp.sub}</span></button>`
    ).join('');
    tpList.querySelectorAll('.tp-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tp = REAL_TELEPORTS[Number(btn.dataset.tp)];
        this.teleportTo(tp.x, tp.z, tp.yaw, tp.name);
        this.toggleDrawer(null);
      });
    });

    this.fullmapCanvas.addEventListener('click', (e) => {
      const rect = this.fullmapCanvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      const wx = -1900 + nx * 3000;
      const wz = -1400 + ny * 2800;
      this.teleportTo(wx, wz, this.playerCar.yaw, 'Vybrané miesto v Rimavskej Sobote');
      this.toggleDrawer(null);
    });

    // Layer Switches
    document.querySelectorAll('.apple-switch[data-layer]').forEach((sw) => {
      sw.addEventListener('click', () => {
        const key = sw.dataset.layer;
        const next = sw.getAttribute('aria-checked') !== 'true';
        sw.setAttribute('aria-checked', String(next));
        if (this.city && this.city.layers[key]) {
          if (key === 'satellite' && next && this.city.layers.satellite.userData.ensureLoaded) {
            this.city.layers.satellite.userData.ensureLoaded();
          }
          this.city.layers[key].visible = next;
          if (key === 'satellite') {
            this.city.layers.terrain.visible = !next;
          }
        }
        this.showToast(`${sw.dataset.label}: ${next ? 'Zapnuté' : 'Vypnuté'}`);
      });
    });

    document.querySelectorAll('[data-mood]').forEach((b) => b.addEventListener('click', () => this.setMood(b.dataset.mood)));
    document.querySelectorAll('[data-cam]').forEach((b) => b.addEventListener('click', () => {
      this.camMode = Number(b.dataset.cam);
      this.syncSegmentedUI();
      this.showToast(`Kamera: ${this.camLabels[this.camMode]}`);
    }));

    document.getElementById('geojson-file-input').addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => this.importProjectFile(f.name, String(r.result || ''));
      r.readAsText(f);
    });

    document.getElementById('btn-sv-embed').addEventListener('click', () => this.updateStreetViewEmbed());
    document.getElementById('btn-play-gta').addEventListener('click', () => this.startGame());
    document.getElementById('tb-map').addEventListener('click', () => this.toggleDrawer('map'));
    document.getElementById('tb-sv').addEventListener('click', () => this.toggleDrawer('streetview'));
    document.getElementById('tb-layers').addEventListener('click', () => this.toggleDrawer('layers'));
    document.getElementById('tb-cam').addEventListener('click', () => this.cycleCamera());
    document.getElementById('tb-mood').addEventListener('click', () => this.cycleMood());
    document.getElementById('tb-audio').addEventListener('click', () => {
      const on = this.audio.toggle();
      document.getElementById('tb-audio').classList.toggle('active', on);
      document.getElementById('tb-audio-label').textContent = on ? 'Zvuk: Zap' : 'Zvuk: Vyp';
    });
    document.getElementById('stat-radio').addEventListener('click', () => {
      const st = this.audio.cycleRadio();
      document.getElementById('stat-radio').textContent = '♫ ' + st;
      this.showToast('Rádio: ' + st);
    });
    document.getElementById('minimap-frame').addEventListener('click', () => this.toggleDrawer('map'));
    document.querySelectorAll('.drawer-close').forEach((b) => b.addEventListener('click', () => this.toggleDrawer(null)));

    this.syncVehicleUI();
    this.syncSegmentedUI();
  }

  startGame() {
    if (!this.ready) return;
    this.started = true;
    const sp = document.getElementById('splash-overlay');
    sp.classList.add('hidden');
    sp.style.display = 'none';
    document.getElementById('hud-root').classList.remove('hidden');
    this.snapCamera();
    this.audio.init();
    document.getElementById('tb-audio').classList.add('active');
    document.getElementById('tb-audio-label').textContent = 'Zvuk: Zap';
    this.showStreetBanner('Hlavné námestie', 'Kostol sv. Jána Krstiteľa • Rimavská Sobota');
    this.showToast('WASD jazda • Medzerník drift • 1-4 autá • F chôdza • L Ortofoto/Vrstvy • V Street View');
  }

  selectVehicle(idx, silent = false) {
    this.selectedCarIdx = idx;
    this.playerCar.spec = VEHICLE_SPECS[idx];
    this.playerCar.health = 100;
    this.inCar = true;
    this.runner.group.visible = false;
    this.playerCarMeshes.forEach((m, i) => { m.root.visible = i === idx; });
    this.syncVehicleUI();
    if (!silent) {
      this.showToast(`${this.playerCar.spec.name} • ŠPZ ${this.playerCar.spec.plate}`);
      this.audio.honk(this.playerCar.spec);
    }
  }

  syncVehicleUI() {
    const sp = this.playerCar.spec;
    document.getElementById('car-badge-name').textContent = this.inCar ? sp.name : 'Pešo po meste';
    document.getElementById('car-badge-plate').innerHTML = this.inCar
      ? `<span class="plate-tag">${sp.plate}</span> ${sp.year}`
      : 'Stlač F pri aute';
    document.querySelectorAll('.car-pill').forEach((p, i) => p.classList.toggle('active', this.inCar && i === this.selectedCarIdx));
  }

  syncSegmentedUI() {
    document.querySelectorAll('[data-mood]').forEach((b) => b.classList.toggle('active', b.dataset.mood === this.mood));
    document.querySelectorAll('[data-cam]').forEach((b) => b.classList.toggle('active', Number(b.dataset.cam) === this.camMode));
  }

  setMood(mood) {
    this.mood = mood;
    this.skyMat.map = this.skyTextures[mood];
    this.skyMat.needsUpdate = true;
    const isNight = mood === 'night';
    const isSunset = mood === 'sunset';

    if (mood === 'noon') {
      this.scene.fog.color.set('#c8dcf0');
      this.scene.fog.density = 0.00055;
      this.hemiLight.color.set('#c4e0ff');
      this.hemiLight.groundColor.set('#6a7852');
      this.hemiLight.intensity = 0.88;
      this.sunLight.color.set('#fff6e5');
      this.sunLight.intensity = 2.45;
      this.renderer.toneMappingExposure = 1.12;
    } else if (isSunset) {
      this.scene.fog.color.set('#d98d68');
      this.scene.fog.density = 0.00072;
      this.hemiLight.color.set('#ffbb8c');
      this.hemiLight.groundColor.set('#3d3038');
      this.hemiLight.intensity = 0.65;
      this.sunLight.color.set('#ff9d5c');
      this.sunLight.intensity = 2.1;
      this.renderer.toneMappingExposure = 1.05;
    } else {
      this.scene.fog.color.set('#0b1121');
      this.scene.fog.density = 0.00095;
      this.hemiLight.color.set('#385282');
      this.hemiLight.groundColor.set('#141824');
      this.hemiLight.intensity = 0.42;
      this.sunLight.color.set('#6e93d6');
      this.sunLight.intensity = 0.55;
      this.renderer.toneMappingExposure = 1.0;
    }

    const emi = isNight ? 1.15 : isSunset ? 0.35 : 0.0;
    this.mats.allFacades.forEach((m) => { m.emissiveIntensity = emi; });
    this.playerCarMeshes.forEach((m) => { m.headLight.intensity = isNight ? 18 : isSunset ? 6 : 0; });

    this.syncSegmentedUI();
    this.showToast(`Počasie / Čas: ${this.moodLabels[mood]}`);
  }

  cycleMood() {
    this.setMood(this.moods[(this.moods.indexOf(this.mood) + 1) % this.moods.length]);
  }

  cycleCamera() {
    this.camMode = (this.camMode + 1) % this.camLabels.length;
    this.syncSegmentedUI();
    this.showToast(`Kamera: ${this.camLabels[this.camMode]}`);
  }

  toggleOnFoot() {
    if (this.inCar) {
      this.inCar = false;
      this.playerCar.speed *= 0.2;
      this.ped.x = this.playerCar.x + Math.cos(this.playerCar.yaw) * 2.2;
      this.ped.z = this.playerCar.z - Math.sin(this.playerCar.yaw) * 2.2;
      this.ped.yaw = this.playerCar.yaw;
      this.runner.group.visible = true;
      this.showToast('Peší režim — beh po uliciach Rimavskej Soboty (Shift = šprint, F = nastúpiť)');
    } else {
      this.inCar = true;
      this.runner.group.visible = false;
      if (Math.hypot(this.ped.x - this.playerCar.x, this.ped.z - this.playerCar.z) > 8) {
        this.playerCar.x = this.ped.x;
        this.playerCar.z = this.ped.z;
      }
      this.showToast(`Nastúpil si do ${this.playerCar.spec.name}`);
    }
    this.syncVehicleUI();
  }

  snapToNearestRoad(x, z) {
    if (!this.osmData || !this.osmData.roads) return { x, z, yaw: null };
    let bestD = Infinity, bestX = x, bestZ = z, bestYaw = null;
    for (const r of this.osmData.roads) {
      if (r.t === 'service' || r.t === 'pedestrian') continue;
      for (let i = 0; i < r.p.length - 1; i++) {
        const [x1, z1] = r.p[i], [x2, z2] = r.p[i + 1];
        const dx = x2 - x1, dz = z2 - z1;
        const l2 = dx * dx + dz * dz;
        if (l2 < 1) continue;
        const t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / l2));
        const px = x1 + t * dx, pz = z1 + t * dz;
        const d = Math.hypot(x - px, z - pz);
        if (d < bestD) {
          bestD = d;
          bestX = px;
          bestZ = pz;
          bestYaw = Math.atan2(dx, dz);
        }
      }
    }
    return bestD < 140 ? { x: bestX, z: bestZ, yaw: bestYaw } : { x, z, yaw: null };
  }

  teleportTo(x, z, yaw, label, silent = false) {
    const snapped = this.snapToNearestRoad(x, z);
    this.inCar = true;
    this.runner.group.visible = false;
    this.playerCar.x = snapped.x;
    this.playerCar.z = snapped.z;
    this.playerCar.yaw = snapped.yaw !== null ? snapped.yaw : yaw;
    this.playerCar.speed = 0;
    this.playerCar.vx = 0;
    this.playerCar.vz = 0;
    this.syncPlayerMeshTransform();
    this.snapCamera();
    this.syncVehicleUI();
    if (!silent) this.showToast(`Presun na: ${label}`);
  }

  snapCamera() {
    const focus = this.inCar ? this.playerCar : this.ped;
    const yaw = focus.yaw;
    const dist = this.inCar ? 8.8 : 4.8;
    const height = this.inCar ? 3.5 : 2.4;
    this.camera.position.set(focus.x - Math.sin(yaw) * dist, height, focus.z - Math.cos(yaw) * dist);
    this.camera.lookAt(focus.x + Math.sin(yaw) * 10, 1.4, focus.z + Math.cos(yaw) * 10);
  }

  clearWantedAndRepair() {
    this.wantedLevel = 0;
    this.vbCar.active = false;
    this.vbMesh.root.visible = false;
    this.playerCar.health = 100;
    this.showToast('Auto opravené (100 %) a VB hliadka odvolaná');
  }

  toggleDrawer(name) {
    this.openDrawer = this.openDrawer === name ? null : name;
    ['layers', 'streetview', 'map'].forEach((id) => {
      const p = document.getElementById('drawer-' + id);
      if (p) p.classList.toggle('open', this.openDrawer === id);
    });
    document.getElementById('tb-layers').classList.toggle('active', this.openDrawer === 'layers');
    document.getElementById('tb-sv').classList.toggle('active', this.openDrawer === 'streetview');
    document.getElementById('tb-map').classList.toggle('active', this.openDrawer === 'map');
    if (this.openDrawer === 'map') this.drawFullMap();
    if (this.openDrawer === 'streetview') this.updateStreetViewPanel();
  }

  showToast(msg) {
    const el = document.getElementById('toast-bar');
    el.textContent = msg;
    el.classList.add('show');
    this.toastTimer = 3.2;
  }

  showStreetBanner(title, sub) {
    document.getElementById('district-banner-title').textContent = title;
    document.getElementById('district-banner-sub').textContent = sub;
    document.getElementById('district-banner').classList.add('show');
    this.bannerTimer = 3.0;
  }

  getNearestRealStreet(x, z) {
    if (!this.osmData) return 'Rimavská Sobota';
    let best = 'Rimavská Sobota', bestD = 90;
    for (const r of this.osmData.roads) {
      if (!r.n) continue;
      for (let i = 0; i < r.p.length; i++) {
        const d = Math.hypot(x - r.p[i][0], z - r.p[i][1]);
        if (d < bestD) { bestD = d; best = r.n; }
      }
    }
    return best;
  }

  getPlayerGeoPose() {
    const x = this.inCar ? this.playerCar.x : this.ped.x;
    const z = this.inCar ? this.playerCar.z : this.ped.z;
    const yaw = this.inCar ? this.playerCar.yaw : this.ped.yaw;
    const { lat, lon } = worldToLatLon(x, z);
    let hdg = (Math.atan2(Math.sin(yaw), -Math.cos(yaw)) * 180) / Math.PI;
    hdg = (hdg + 360) % 360;
    return { lat, lon, heading: Math.round(hdg), elev: 208, x, z };
  }

  updateStreetViewPanel() {
    const p = this.getPlayerGeoPose();
    document.getElementById('sv-lat').textContent = p.lat.toFixed(5) + '° N';
    document.getElementById('sv-lon').textContent = p.lon.toFixed(5) + '° E';
    document.getElementById('sv-hdg').textContent = `${p.heading}° • ${p.elev} m`;
    document.getElementById('sv-place').textContent = this.getNearestRealStreet(p.x, p.z);
    document.getElementById('link-gsv').href = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${p.lat.toFixed(6)},${p.lon.toFixed(6)}&heading=${p.heading}&pitch=0`;
    document.getElementById('link-zbgis').href = `https://zbgis.skgeodesy.sk/mapka/sk/zakladna-mapa?pos=${p.lat.toFixed(6)},${p.lon.toFixed(6)},17`;
    document.getElementById('link-osm').href = `https://www.openstreetmap.org/#map=17/${p.lat.toFixed(6)}/${p.lon.toFixed(6)}`;
  }

  updateStreetViewEmbed() {
    const key = document.getElementById('sv-api-key').value.trim();
    const box = document.getElementById('sv-iframe-box');
    const iframe = document.getElementById('sv-iframe');
    if (!key) { box.classList.remove('active'); return; }
    const p = this.getPlayerGeoPose();
    iframe.src = `https://www.google.com/maps/embed/v1/streetview?key=${encodeURIComponent(key)}&location=${p.lat.toFixed(6)},${p.lon.toFixed(6)}&heading=${p.heading}&pitch=0&fov=85`;
    box.classList.add('active');
  }

  importProjectFile(filename, text) {
    const st = document.getElementById('import-status');
    try {
      const mat = new THREE.MeshStandardMaterial({ color: '#14b8a6', emissive: '#0d9488', emissiveIntensity: 0.4 });
      let count = 0;
      const addLine = (coords) => {
        for (let i = 0; i < coords.length - 1; i++) {
          const [x1, z1] = coords[i], [x2, z2] = coords[i + 1];
          const len = Math.hypot(x2 - x1, z2 - z1);
          if (len < 0.2) continue;
          const m = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.25, len), mat);
          m.position.set((x1 + x2) * 0.5, 0.3, (z1 + z2) * 0.5);
          m.rotation.y = Math.atan2(x2 - x1, z2 - z1);
          this.customOverlayGroup.add(m);
        }
        count++;
      };
      if (filename.toLowerCase().endsWith('.gpx') || text.trim().startsWith('<')) {
        const pts = [...text.matchAll(/lat="([0-9.\-]+)"[^>]*lon="([0-9.\-]+)"/g)].map((m) => {
          const w = latLonToWorld(parseFloat(m[1]), parseFloat(m[2]));
          return [w.x, w.z];
        });
        if (pts.length > 1) addLine(pts);
      } else {
        const json = JSON.parse(text);
        const feats = json.type === 'FeatureCollection' ? json.features : [json];
        for (const f of feats) {
          const g = f.geometry || f;
          if (g && g.type === 'LineString') {
            addLine(g.coordinates.map(([lo, la]) => { const w = latLonToWorld(la, lo); return [w.x, w.z]; }));
          }
        }
      }
      st.textContent = `Importované z ${filename}: ${count} projektových vrstiev priamo v 3D Rimavskej Sobote!`;
      this.showToast(`Importované: ${count} vrstiev (${filename})`);
    } catch {
      st.textContent = 'Nepodarilo sa načítať súbor — podporovaný je platný GeoJSON alebo GPX.';
    }
  }

  // ---- PHYSICS & COLLISION AGAINST ALL 5,664 REAL OSM BUILDINGS ----
  resolveBuildingCollisions(entity, radius = 1.2) {
    if (!this.city) return false;
    const cs = this.city.cellSize;
    const cx = Math.floor(entity.x / cs), cz = Math.floor(entity.z / cs);
    const list = this.city.colliderGrid.get(cx + ',' + cz);
    if (!list) return false;
    let hit = false;
    for (const col of list) {
      if (entity.x > col.minX - radius && entity.x < col.maxX + radius && entity.z > col.minZ - radius && entity.z < col.maxZ + radius) {
        const dx = entity.x - col.cx, dz = entity.z - col.cz;
        const ox = col.hw + radius - Math.abs(dx);
        const oz = col.hd + radius - Math.abs(dz);
        if (ox < oz) {
          entity.x += dx > 0 ? ox : -ox;
          if (entity.vx !== undefined) entity.vx *= -0.22;
        } else {
          entity.z += dz > 0 ? oz : -oz;
          if (entity.vz !== undefined) entity.vz *= -0.22;
        }
        hit = true;
      }
    }
    return hit;
  }

  syncPlayerMeshTransform() {
    const c = this.playerCar;
    const m = this.playerCarMeshes[this.selectedCarIdx];
    m.root.position.set(c.x, c.y, c.z);
    m.root.rotation.y = c.yaw;
    m.body.rotation.x = c.pitch;
    m.body.rotation.z = c.roll;
    for (const w of m.wheels) {
      w.pivot.rotation.y = w.front ? c.steerAngle * 0.55 : 0;
      w.spin.rotation.x = c.wheelSpin;
    }
  }

  step(dt) {
    this.time += dt;
    if (!this.ready) return;

    const up = this.started && (this.keys['w'] || this.keys['arrowup'] || this.touchInput.up);
    const down = this.started && (this.keys['s'] || this.keys['arrowdown'] || this.touchInput.down);
    const left = this.started && (this.keys['a'] || this.keys['arrowleft'] || this.touchInput.left);
    const right = this.started && (this.keys['d'] || this.keys['arrowright'] || this.touchInput.right);
    const drift = this.started && (this.keys[' '] || this.touchInput.drift);

    if (this.started && this.inCar) {
      const c = this.playerCar, sp = c.spec;
      const fwdX = Math.sin(c.yaw), fwdZ = Math.cos(c.yaw);
      let fwdVel = c.vx * fwdX + c.vz * fwdZ;
      let rightVel = c.vx * fwdZ - c.vz * fwdX;

      let targetPitch = 0;
      if (up) { fwdVel += sp.accel * dt; targetPitch = -0.025; }
      else if (down) {
        if (fwdVel > 1.5) { fwdVel -= sp.brake * dt; targetPitch = 0.032; }
        else { fwdVel -= sp.accel * 0.5 * dt; targetPitch = 0.012; }
      } else {
        fwdVel *= Math.pow(0.42, dt);
      }
      if (drift) fwdVel *= Math.pow(0.68, dt);
      fwdVel = Math.max(-sp.maxSpeed * 0.35, Math.min(sp.maxSpeed, fwdVel));

      const steerInput = (left ? 1 : 0) - (right ? 1 : 0);
      c.steerAngle += (steerInput - c.steerAngle) * Math.min(1, dt * 11);
      const speedFactor = Math.min(1, Math.abs(fwdVel) / 6.5);
      const dirSign = fwdVel >= -0.2 ? 1 : -1;
      c.yaw += c.steerAngle * sp.turnSpeed * speedFactor * (drift ? 1.38 : 1.0) * dirSign * dt;

      const latDamp = drift ? sp.driftGrip : 0.72;
      rightVel *= Math.pow(latDamp, dt * 60);

      const nFX = Math.sin(c.yaw), nFZ = Math.cos(c.yaw);
      c.vx = nFX * fwdVel + nFZ * rightVel;
      c.vz = nFZ * fwdVel - nFX * rightVel;
      c.speed = Math.hypot(c.vx, c.vz);

      c.x = Math.max(-1880, Math.min(1150, c.x + c.vx * dt));
      c.z = Math.max(-1350, Math.min(1520, c.z + c.vz * dt));

      if (this.resolveBuildingCollisions(c, 1.0) && c.speed > 10) {
        this.shake = Math.min(0.45, c.speed * 0.012);
        c.health = Math.max(15, c.health - c.speed * 0.3);
        this.audio.playCrash();
      }

      c.wheelSpin += fwdVel * dt * 2.8;
      c.pitch += (targetPitch - c.pitch) * Math.min(1, dt * 8);
      const tRoll = -c.steerAngle * Math.min(1, c.speed / 24) * (sp.id === 'taz1203' ? 0.075 : 0.042);
      c.roll += (tRoll - c.roll) * Math.min(1, dt * 8);

      const isDrifting = (drift || Math.abs(rightVel) > 4.5) && c.speed > 7;
      this.audio.updateEngine(sp, c.speed, up, isDrifting, true);
    } else if (this.started && !this.inCar) {
      const p = this.ped;
      p.yaw += ((left ? 1 : 0) - (right ? 1 : 0)) * 3.1 * dt;
      const mv = (up ? 1 : 0) - (down ? 0.6 : 0);
      p.moving = Math.abs(mv) > 0.1;
      const spd = this.keys['shift'] ? 9.2 : 5.0;
      p.x += Math.sin(p.yaw) * mv * spd * dt;
      p.z += Math.cos(p.yaw) * mv * spd * dt;
      this.resolveBuildingCollisions(p, 0.45);

      // Realistic running leg & arm swing animation (matches reference 15.49.58!)
      const swing = p.moving ? Math.sin(this.time * (this.keys['shift'] ? 14 : 9)) * 0.72 : 0;
      this.runner.group.position.set(p.x, 0.14 + Math.abs(swing) * 0.08, p.z);
      this.runner.group.rotation.y = p.yaw;
      this.runner.legL.rotation.x = swing;
      this.runner.legR.rotation.x = -swing;
      this.runner.armL.rotation.x = -swing * 0.85;
      this.runner.armR.rotation.x = swing * 0.85;
      this.audio.updateEngine(this.playerCar.spec, 0, false, false, false);
    }

    this.syncPlayerMeshTransform();

    // Step real road-graph AI traffic
    const pc = this.playerCar;
    for (const tc of this.traffic) {
      const pts = tc.road.p;
      const [x1, z1] = pts[tc.seg], [x2, z2] = pts[tc.seg + 1];
      const segLen = Math.hypot(x2 - x1, z2 - z1) || 1;
      tc.t += ((tc.speed * dt) / segLen) * tc.dir;
      if (tc.t > 1) {
        if (tc.seg < pts.length - 2) { tc.seg++; tc.t = 0; }
        else { tc.dir = -1; tc.t = 1; }
      } else if (tc.t < 0) {
        if (tc.seg > 0) { tc.seg--; tc.t = 1; }
        else { tc.dir = 1; tc.t = 0; }
      }
      const [ax, az] = pts[tc.seg], [bx, bz] = pts[tc.seg + 1];
      const dx = (bx - ax) * tc.dir, dz = (bz - az) * tc.dir;
      const l = Math.hypot(dx, dz) || 1;
      tc.x = ax + (bx - ax) * tc.t + (-dz / l) * 2.1;
      tc.z = az + (bz - az) * tc.t + (dx / l) * 2.1;
      tc.yaw = Math.atan2(dx, dz);
      tc.wheelSpin += tc.speed * dt * 2.6;
      tc.meshObj.root.position.set(tc.x, 0.15, tc.z);
      tc.meshObj.root.rotation.y = tc.yaw;
      for (const w of tc.meshObj.wheels) w.spin.rotation.x = tc.wheelSpin;

      if (this.inCar && this.started) {
        const dist = Math.hypot(pc.x - tc.x, pc.z - tc.z);
        if (dist < 3.1) {
          const nx = (pc.x - tc.x) / (dist || 1), nz = (pc.z - tc.z) / (dist || 1);
          pc.x += nx * (3.1 - dist);
          pc.z += nz * (3.1 - dist);
          pc.vx = pc.vx * 0.4 + nx * 6;
          pc.vz = pc.vz * 0.4 + nz * 6;
          if (pc.speed > 9) {
            this.shake = 0.4;
            this.audio.playCrash();
            if (this.wantedLevel < 3) {
              this.wantedLevel++;
              this.wantedTimer = 26;
              if (!this.vbCar.active) {
                this.vbCar.active = true;
                this.vbCar.x = pc.x - Math.sin(pc.yaw) * 65;
                this.vbCar.z = pc.z - Math.cos(pc.yaw) * 65;
                this.vbMesh.root.visible = true;
                this.showToast('Hliadka VB po tebe ide! (R = opraviť a odvolať)');
              }
            }
          }
        }
      }
    }

    // VB patrol chase
    if (this.vbCar.active) {
      this.wantedTimer -= dt;
      if (this.wantedTimer <= 0) {
        this.wantedLevel = 0;
        this.vbCar.active = false;
        this.vbMesh.root.visible = false;
      } else {
        const tx = this.inCar ? pc.x : this.ped.x, tz = this.inCar ? pc.z : this.ped.z;
        const dx = tx - this.vbCar.x, dz = tz - this.vbCar.z;
        const d = Math.hypot(dx, dz) || 1;
        this.vbCar.yaw = Math.atan2(dx, dz);
        const spd = d > 12 ? 25 : 13;
        this.vbCar.x += Math.sin(this.vbCar.yaw) * spd * dt;
        this.vbCar.z += Math.cos(this.vbCar.yaw) * spd * dt;
        this.vbCar.wheelSpin += spd * dt * 2.6;
        this.vbMesh.root.position.set(this.vbCar.x, 0.15, this.vbCar.z);
        this.vbMesh.root.rotation.y = this.vbCar.yaw;
        if (this.vbMesh.beaconMesh) {
          this.vbMesh.beaconMesh.material.emissiveIntensity = Math.sin(this.time * 18) > 0 ? 3.5 : 0.3;
        }
      }
    }

    // Move Follow-Car Directional Shadow Map & Sky Dome centered around player!
    const fx = this.inCar ? pc.x : this.ped.x;
    const fz = this.inCar ? pc.z : this.ped.z;
    this.skyDome.position.set(fx, 0, fz);
    const sunOff = this.mood === 'sunset' ? [-95, 42, 65] : [65, 115, 55];
    this.sunLight.position.set(fx + sunOff[0], sunOff[1], fz + sunOff[2]);
    this.sunLight.target.position.set(fx, 0, fz);

    this.updateCamera(dt);
    this.updateHUD(dt);
  }

  updateCamera(dt) {
    if (!this.started) {
      // Slow sweeping daylight panorama over REAL Hlavné námestie & Kostol sv. Jána Krstiteľa!
      const ang = this.time * 0.14;
      const cx = -327, cz = -85;
      this.camera.position.set(cx + Math.sin(ang) * 145, 54, cz + Math.cos(ang) * 145);
      this.camera.lookAt(cx, 10, cz);
      return;
    }

    const focus = this.inCar ? this.playerCar : this.ped;
    const yaw = focus.yaw;
    let desPos, desTgt;

    if (this.camMode === 0) {
      const pull = this.inCar ? Math.min(3.2, this.playerCar.speed * 0.075) : 0;
      const dist = (this.inCar ? 8.6 : 4.6) + pull;
      const height = (this.inCar ? 3.4 : 2.3) + pull * 0.2;
      desPos = new THREE.Vector3(focus.x - Math.sin(yaw) * dist, height, focus.z - Math.cos(yaw) * dist);
      desTgt = new THREE.Vector3(focus.x + Math.sin(yaw) * 10, 1.35, focus.z + Math.cos(yaw) * 10);
    } else if (this.camMode === 1) {
      desPos = new THREE.Vector3(focus.x + Math.sin(yaw) * 0.5, this.inCar ? 1.55 : 1.7, focus.z + Math.cos(yaw) * 0.5);
      desTgt = new THREE.Vector3(focus.x + Math.sin(yaw) * 30, 1.35, focus.z + Math.cos(yaw) * 30);
    } else if (this.camMode === 2) {
      const r = 11.5;
      desPos = new THREE.Vector3(
        focus.x + Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * r,
        1.2 + Math.sin(this.orbitPitch) * r,
        focus.z + Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * r
      );
      desTgt = new THREE.Vector3(focus.x, 1.1, focus.z);
    } else {
      desPos = new THREE.Vector3(focus.x - Math.sin(yaw) * 28, 65, focus.z - Math.cos(yaw) * 28);
      desTgt = new THREE.Vector3(focus.x + Math.sin(yaw) * 8, 0, focus.z + Math.cos(yaw) * 8);
    }

    const sm = this.camMode === 1 ? 1.0 : Math.min(1, dt * 8.0);
    this.camera.position.lerp(desPos, sm);
    if (this.shake > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
      this.shake *= Math.pow(0.05, dt);
    }
    this.camera.lookAt(desTgt);
    const fovTarget = 58 + (this.inCar ? Math.min(10, this.playerCar.speed * 0.24) : 0);
    if (Math.abs(this.camera.fov - fovTarget) > 0.1) {
      this.camera.fov += (fovTarget - this.camera.fov) * Math.min(1, dt * 6);
      this.camera.updateProjectionMatrix();
    }
  }

  updateHUD(dt) {
    if (!this.started) return;

    const kmh = this.inCar ? Math.round(this.playerCar.speed * 3.6) : (this.ped.moving ? 11 : 0);
    document.getElementById('speed-num').textContent = String(kmh);
    // Sweep analog speedometer needle (0 km/h = -130deg, 240 km/h = +130deg)
    const needle = document.getElementById('speedo-needle');
    if (needle) {
      const deg = -130 + Math.min(240, kmh) * (260 / 240);
      needle.style.transform = `rotate(${deg}deg)`;
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) document.getElementById('district-banner').classList.remove('show');
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) document.getElementById('toast-bar').classList.remove('show');
    }

    const ws = document.getElementById('wanted-stars');
    ws.classList.toggle('visible', this.wantedLevel > 0);
    ws.querySelectorAll('.wanted-star').forEach((el, i) => el.classList.toggle('lit', i < this.wantedLevel));

    this._hudTick = (this._hudTick || 0) + dt;
    if (this._hudTick >= 0.12) {
      this._hudTick = 0;
      const pose = this.getPlayerGeoPose();
      const street = this.getNearestRealStreet(pose.x, pose.z);
      document.getElementById('street-name').textContent = street;
      document.getElementById('minimap-gps').textContent = `${pose.lat.toFixed(4)}°N ${pose.lon.toFixed(4)}°E`;
      if (street !== this.lastStreetName && street !== 'Rimavská Sobota') {
        this.lastStreetName = street;
        this.showStreetBanner(street, 'Rimavská Sobota • Reálna OSM mapa');
      }
      if (this.openDrawer === 'streetview') this.updateStreetViewPanel();
      this.drawCircularRadar();
    }
  }

  // Crisp Circular OSM Radar Minimap (matching Dominik Kopec's Humenné Simulator 15.49.11 & 15.50.36!)
  drawCircularRadar() {
    if (!this.osmData) return;
    const ctx = this.minimapCtx;
    const W = this.minimapCanvas.width, H = this.minimapCanvas.height;
    const cx = W * 0.5, cy = H * 0.5, r = Math.min(W, H) * 0.5;
    const px = this.inCar ? this.playerCar.x : this.ped.x;
    const pz = this.inCar ? this.playerCar.z : this.ped.z;
    const pyaw = this.inCar ? this.playerCar.yaw : this.ped.yaw;
    const scale = 0.42;

    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r - 2, 0, Math.PI * 2);
    ctx.clip();

    // Olive-slate simulator map base (exact Humenné Simulator radar palette!)
    ctx.fillStyle = '#4c5749';
    ctx.fillRect(0, 0, W, H);

    ctx.translate(cx, cy);
    ctx.rotate(pyaw - Math.PI);

    // River Rimava
    ctx.strokeStyle = '#2d7fa8';
    ctx.lineWidth = 6;
    for (const w of this.osmData.waterways || []) {
      ctx.beginPath();
      w.p.forEach(([x, z], i) => {
        const mx = (x - px) * scale, mz = (z - pz) * scale;
        if (i === 0) ctx.moveTo(mx, mz); else ctx.lineTo(mx, mz);
      });
      ctx.stroke();
    }

    // Real OSM Buildings in crisp outlined footprints!
    ctx.fillStyle = 'rgba(72, 82, 74, 0.9)';
    ctx.strokeStyle = 'rgba(240, 245, 240, 0.78)';
    ctx.lineWidth = 1.1;
    for (const b of this.osmData.buildings) {
      const p0 = b.p[0];
      if (Math.abs(p0[0] - px) > 260 || Math.abs(p0[1] - pz) > 260) continue;
      ctx.beginPath();
      b.p.forEach(([x, z], i) => {
        const mx = (x - px) * scale, mz = (z - pz) * scale;
        if (i === 0) ctx.moveTo(mx, mz); else ctx.lineTo(mx, mz);
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Real OSM Roads (crisp white/yellow hierarchy!)
    for (const rd of this.osmData.roads) {
      const p0 = rd.p[0];
      if (Math.abs(p0[0] - px) > 360 && Math.abs(rd.p[rd.p.length - 1][0] - px) > 360) continue;
      const isMain = rd.t === 'primary' || rd.t === 'secondary';
      ctx.strokeStyle = isMain ? '#f2e088' : '#e8ece8';
      ctx.lineWidth = isMain ? 4.2 : 2.2;
      ctx.beginPath();
      rd.p.forEach(([x, z], i) => {
        const mx = (x - px) * scale, mz = (z - pz) * scale;
        if (i === 0) ctx.moveTo(mx, mz); else ctx.lineTo(mx, mz);
      });
      ctx.stroke();
    }

    ctx.restore();

    // Red Player Arrow pointing UP (matching reference 15.49.11!)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#e63946';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6, 7);
    ctx.lineTo(0, 3.5);
    ctx.lineTo(-6, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawFullMap() {
    if (!this.osmData) return;
    const ctx = this.fullmapCtx;
    const W = this.fullmapCanvas.width, H = this.fullmapCanvas.height;
    ctx.fillStyle = '#18221b';
    ctx.fillRect(0, 0, W, H);
    const sx = (x) => ((x + 1900) / 3000) * W;
    const sz = (z) => ((z + 1400) / 2800) * H;

    // Waterways
    ctx.strokeStyle = '#2c82ab';
    ctx.lineWidth = 4;
    for (const w of this.osmData.waterways || []) {
      ctx.beginPath();
      w.p.forEach(([x, z], i) => (i === 0 ? ctx.moveTo(sx(x), sz(z)) : ctx.lineTo(sx(x), sz(z))));
      ctx.stroke();
    }

    // All 5,664 real buildings
    ctx.fillStyle = 'rgba(218, 226, 220, 0.42)';
    for (const b of this.osmData.buildings) {
      ctx.beginPath();
      b.p.forEach(([x, z], i) => (i === 0 ? ctx.moveTo(sx(x), sz(z)) : ctx.lineTo(sx(x), sz(z))));
      ctx.closePath();
      ctx.fill();
    }

    // All 1,041 real roads
    for (const r of this.osmData.roads) {
      const isMain = r.t === 'primary' || r.t === 'secondary';
      ctx.strokeStyle = isMain ? '#f2d974' : 'rgba(255,255,255,0.45)';
      ctx.lineWidth = isMain ? 2.2 : 1.0;
      ctx.beginPath();
      r.p.forEach(([x, z], i) => (i === 0 ? ctx.moveTo(sx(x), sz(z)) : ctx.lineTo(sx(x), sz(z))));
      ctx.stroke();
    }

    // Landmark pins
    ctx.font = '700 10px -apple-system, sans-serif';
    ctx.textAlign = 'center';
    for (const tp of REAL_TELEPORTS.slice(0, 7)) {
      ctx.fillStyle = 'rgba(12,16,22,0.78)';
      const tw = ctx.measureText(tp.name).width + 8;
      ctx.fillRect(sx(tp.x) - tw * 0.5, sz(tp.z) - 8, tw, 14);
      ctx.fillStyle = '#fff';
      ctx.fillText(tp.name, sx(tp.x), sz(tp.z) + 2);
    }

    // Player dot
    const px = this.inCar ? this.playerCar.x : this.ped.x;
    const pz = this.inCar ? this.playerCar.z : this.ped.z;
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(sx(px), sz(pz), 6, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
  }

  loop(now) {
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;
    this.step(dt);
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame((t) => this.loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.gtaRS = new GTARimavskaSobotaReal3D();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
  let deferredPrompt = null;
  const installBtn = document.getElementById('btn-install-pwa');
  if (installBtn && (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone)) {
    installBtn.style.display = 'none';
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (installBtn) installBtn.style.display = 'inline-flex';
  });
  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      if (deferredPrompt) {
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        deferredPrompt = null;
      } else {
        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
        const msg = isIOS
          ? 'Na iPhone ťukni na Zdieľať → Pridať na plochu'
          : 'V menu prehliadača zvoľ „Inštalovať aplikáciu“';
        if (window.gtaRS) window.gtaRS.showToast(msg);
      }
    });
  }
});

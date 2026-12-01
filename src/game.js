// ==================== GTA: RIMAVSKÁ SOBOTA EDITION — CORE GAMEPLAY & OPEN-DATA ENGINE ====================

class GTARimavskaSobotaGame {
  constructor() {
    this.canvas = document.getElementById('gl-canvas');
    this.renderer = new GTAWebGLRenderer(this.canvas);
    this.audio = new RetroAudioEngine();

    this.buildings = buildCityBuildings();
    this.trees = buildCityTrees();
    this.cityMeshes = compileRimavskaSobotaMeshes(this.renderer.gl, this.buildings, this.trees);
    this.vehicleMeshes = buildVehicleMeshes(this.renderer.gl);

    // Build fast collision list (buildings excluding drive-through Benzinol canopy!)
    this.colliders = this.buildings
      .filter((b) => b.type !== 'gas_station')
      .map((b) => ({
        minX: b.x - b.w * 0.5 - 1.1,
        maxX: b.x + b.w * 0.5 + 1.1,
        minZ: b.z - b.d * 0.5 - 1.1,
        maxZ: b.z + b.d * 0.5 + 1.1,
        cx: b.x,
        cz: b.z,
        hw: b.w * 0.5 + 1.1,
        hd: b.d * 0.5 + 1.1,
      }));

    // Game state
    this.started = false;
    this.time = 0;
    this.moods = ['sunset', 'noon', 'night', 'rain'];
    this.moodLabels = { sunset: 'Zlatá hodinka', noon: 'Poludnie', night: 'Neónová noc', rain: 'Dážď' };
    this.mood = 'sunset';
    this.camMode = 0; // 0: GTA 3D Chase, 1: Kapota/Bumper, 2: Orbit, 3: Letecká 3D
    this.camLabels = ['GTA 3D Chase', 'Kapota', 'Kruhová (Orbit)', 'Letecká 3D'];
    this.orbitYaw = 0.55;
    this.orbitPitch = 0.28;
    this.draggingOrbit = false;
    this.lastMouse = [0, 0];

    // Open-Data Layers state
    this.layers = {
      osm: true,
      zbgis: true,
      cycleways: true,
      kataster: false,
      streetViewSync: true,
    };
    this.customOverlayRoutes = [];
    this.osmLiveLoaded = false;

    // Player & Vehicle state — spawn right on Hlavné námestie facing fountain, Kostol sv. Jána Krstiteľa & Čierny orol!
    this.selectedCarIdx = 0;
    this.inCar = true;
    this.playerCar = {
      spec: VEHICLE_SPECS[0],
      x: -14,
      z: 52,
      y: getTerrainY(-14, 52) + 0.25,
      yaw: Math.PI + 0.2, // Facing NNE toward fountain, Kostol sv. Jána Krstiteľa & Čierny orol!
      speed: 0,
      vx: 0,
      vz: 0,
      steerAngle: 0,
      wheelSpin: 0,
      pitch: 0,
      roll: 0,
      health: 100,
      paintTint: [1, 1, 1],
    };
    this.ped = {
      x: -10,
      z: 52,
      y: getTerrainY(-10, 52) + 0.25,
      yaw: Math.PI,
      health: 100,
    };
    this.pedMoving = false;
    this.wantedLevel = 0;
    this.wantedTimer = 0;

    // Smooth camera state
    this.camPos = [-16, 8, 64];
    this.camTarget = [-6, 4, 30];
    this.shake = 0;

    // Traffic, Pedestrians, VB Patrol & Particles
    this.traffic = this.spawnTraffic();
    this.peds = this.spawnPedestrians();
    this.vbCar = {
      active: false,
      isVB: true,
      spec: VEHICLE_SPECS[3],
      x: -240,
      z: 0,
      y: getTerrainY(-240, 0) + 0.25,
      yaw: 0,
      speed: 0,
      steerAngle: 0,
      wheelSpin: 0,
    };
    this.particles = [];

    // Plug-and-play Mission Registry (ready for future missions!)
    this.missions = [];
    this.activeMission = null;
    this.activeBeacon = null;

    // Input state
    this.keys = {};
    this.touchInput = { left: false, right: false, up: false, down: false, drift: false };

    // District tracking
    this.lastDistrictId = '';
    this.bannerTimer = 0;
    this.toastTimer = 0;
    this.openDrawer = null;

    this.minimapCanvas = document.getElementById('minimap-canvas');
    this.minimapCtx = this.minimapCanvas.getContext('2d');
    this.fullmapCanvas = document.getElementById('fullmap-canvas');
    this.fullmapCtx = this.fullmapCanvas.getContext('2d');

    this.bindEvents();
    this.populateUI();

    this.lastFrame = performance.now();
    requestAnimationFrame((t) => this.loop(t));
  }

  // ---- SPAWN LIVING CITY TRAFFIC ALONG REAL RIMAVSKÁ SOBOTA STREETS ----
  spawnTraffic() {
    const cars = [];
    const rand = seededRand(2026);
    const drivableRoads = RS_ROADS.filter((r) => r.pts.length >= 2 && r.width >= 11);
    const paintChoices = [
      [1.0, 1.0, 1.0],
      [0.85, 0.96, 1.0],
      [1.0, 0.85, 0.85],
      [0.88, 1.0, 0.88],
      [0.95, 0.92, 0.78],
    ];
    for (let i = 0; i < 24; i++) {
      const road = drivableRoads[i % drivableRoads.length];
      const seg = Math.floor(rand() * (road.pts.length - 1));
      const t = rand();
      const [x1, z1] = road.pts[seg];
      const [x2, z2] = road.pts[seg + 1];
      const dir = rand() > 0.5 ? 1 : -1;
      const dx = (x2 - x1) * dir;
      const dz = (z2 - z1) * dir;
      const len = Math.hypot(dx, dz) || 1;
      const laneOff = 2.4;
      const lx = (-dz / len) * laneOff;
      const lz = (dx / len) * laneOff;
      const x = x1 + (x2 - x1) * t + lx;
      const z = z1 + (z2 - z1) * t + lz;
      const spec = VEHICLE_SPECS[Math.floor(rand() * VEHICLE_SPECS.length)];
      cars.push({
        spec,
        road,
        seg,
        t,
        dir,
        x,
        z,
        y: getTerrainY(x, z) + 0.25,
        yaw: Math.atan2(dx, dz),
        speed: 9 + rand() * 8,
        steerAngle: 0,
        wheelSpin: 0,
        paintTint: paintChoices[i % paintChoices.length],
      });
    }
    return cars;
  }

  spawnPedestrians() {
    const peds = [];
    const rand = seededRand(8811);
    const zones = [
      { cx: 0, cz: 0, r: 85, n: 12 },      // Hlavné námestie
      { cx: -320, cz: -70, r: 75, n: 8 },  // Mestská záhrada
      { cx: -690, cz: 45, r: 160, n: 10 }, // Sídlisko Západ
      { cx: 60, cz: 1110, r: 95, n: 8 },   // Kurinec pláž
    ];
    for (const z of zones) {
      for (let i = 0; i < z.n; i++) {
        const ang = rand() * Math.PI * 2;
        const dist = 12 + rand() * z.r;
        const px = z.cx + Math.cos(ang) * dist;
        const pz = z.cz + Math.sin(ang) * dist;
        peds.push({
          x: px,
          z: pz,
          y: getTerrainY(px, pz) + 0.22,
          yaw: rand() * Math.PI * 2,
          speed: 1.2 + rand() * 0.9,
          turnTimer: 2 + rand() * 5,
          phase: rand() * 6.28,
          tint: [0.75 + rand() * 0.45, 0.75 + rand() * 0.45, 0.75 + rand() * 0.45],
        });
      }
    }
    return peds;
  }

  // ---- EVENTS & CONTROLS ----
  bindEvents() {
    window.addEventListener('keydown', (e) => {
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const k = e.key.toLowerCase();
      this.keys[k] = true;
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      if (!this.started) {
        if (k === 'enter' || k === ' ') this.startGame();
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

    // Mouse drag for Orbit camera mode
    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.camMode === 2) {
        this.draggingOrbit = true;
        this.lastMouse = [e.clientX, e.clientY];
      }
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.draggingOrbit) return;
      const dx = e.clientX - this.lastMouse[0];
      const dy = e.clientY - this.lastMouse[1];
      this.lastMouse = [e.clientX, e.clientY];
      this.orbitYaw -= dx * 0.008;
      this.orbitPitch = Math.max(0.08, Math.min(1.15, this.orbitPitch + dy * 0.006));
    });
    window.addEventListener('pointerup', () => {
      this.draggingOrbit = false;
    });

    // Mobile Touch Buttons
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
    // Splash car picker
    const splashPicker = document.getElementById('splash-car-picker');
    splashPicker.innerHTML = VEHICLE_SPECS.map(
      (v, idx) => `
      <button class="splash-car-btn ${idx === 0 ? 'active' : ''}" data-car="${idx}">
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

    // In-game quick vehicle strip
    const quickStrip = document.getElementById('car-quick-strip');
    quickStrip.innerHTML = VEHICLE_SPECS.map(
      (v, idx) => `<button class="car-pill ${idx === 0 ? 'active' : ''}" data-car="${idx}">${idx + 1}. ${v.shortName}</button>`
    ).join('');
    quickStrip.querySelectorAll('.car-pill').forEach((btn) => {
      btn.addEventListener('click', () => this.selectVehicle(Number(btn.dataset.car)));
    });

    // Teleport list in Full Map Drawer
    const tpList = document.getElementById('teleport-list');
    tpList.innerHTML = RS_TELEPORTS.map(
      (tp, i) => `
      <button class="tp-btn" data-tp="${i}">
        <span class="tp-name">${tp.name}</span>
        <span class="tp-sub">${tp.sub}</span>
      </button>`
    ).join('');
    tpList.querySelectorAll('.tp-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tp = RS_TELEPORTS[Number(btn.dataset.tp)];
        this.teleportTo(tp.x, tp.z, tp.heading, tp.name);
        this.toggleDrawer(null);
      });
    });

    // Click anywhere on full map canvas to teleport!
    this.fullmapCanvas.addEventListener('click', (e) => {
      const rect = this.fullmapCanvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      const wx = -1350 + nx * 2650;
      const wz = -1150 + ny * 2800;
      this.teleportTo(wx, wz, this.playerCar.yaw, 'Vybrané miesto na mape');
      this.toggleDrawer(null);
    });

    // Layer Switches
    document.querySelectorAll('.apple-switch[data-layer]').forEach((sw) => {
      sw.addEventListener('click', () => {
        const key = sw.dataset.layer;
        this.layers[key] = !this.layers[key];
        sw.setAttribute('aria-checked', String(this.layers[key]));
        this.showToast(`Vrstva ${sw.dataset.label}: ${this.layers[key] ? 'Zapnutá' : 'Vypnutá'}`);
      });
    });

    // Mood Segmented Buttons
    document.querySelectorAll('[data-mood]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.setMood(btn.dataset.mood);
      });
    });

    // Camera Segmented Buttons
    document.querySelectorAll('[data-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.camMode = Number(btn.dataset.cam);
        this.syncSegmentedUI();
        this.showToast(`Kamera: ${this.camLabels[this.camMode]}`);
      });
    });

    // GeoJSON / GPX File Import (Project Documentation Overlays!)
    const fileInput = document.getElementById('geojson-file-input');
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => this.importProjectFile(file.name, String(reader.result || ''));
      reader.readAsText(file);
    });

    // Live OSM Overpass Fetch button
    document.getElementById('btn-fetch-osm').addEventListener('click', () => this.fetchLiveOverpassOSM());

    // Street View Embed API key apply
    document.getElementById('btn-sv-embed').addEventListener('click', () => this.updateStreetViewEmbed());

    // Toolbar buttons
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
      this.showToast(on ? 'Zvuk motora a mesta zapnutý' : 'Zvuk stíšený');
    });
    document.getElementById('stat-radio').addEventListener('click', () => {
      const st = this.audio.cycleRadio();
      document.getElementById('stat-radio').textContent = '♫ ' + st;
      this.showToast('Rádio: ' + st);
    });
    document.getElementById('minimap-frame').addEventListener('click', () => this.toggleDrawer('map'));

    document.querySelectorAll('.drawer-close').forEach((b) => {
      b.addEventListener('click', () => this.toggleDrawer(null));
    });

    this.syncVehicleUI();
    this.syncSegmentedUI();
  }

  startGame() {
    this.started = true;
    const sp = document.getElementById('splash-overlay');
    sp.classList.add('hidden');
    sp.style.display = 'none';
    document.getElementById('hud-root').classList.remove('hidden');
    this.snapCamera();
    this.audio.init();
    document.getElementById('tb-audio').classList.add('active');
    document.getElementById('tb-audio-label').textContent = 'Zvuk: Zap';
    this.showDistrictBanner(RS_DISTRICTS[0]);
    this.showToast('WASD jazda • Medzerník drift • 1-4 autá • F chôdza • V Street View');
  }

  snapCamera() {
    const focus = this.inCar ? this.playerCar : this.ped;
    const yaw = focus.yaw;
    const dist = this.inCar ? 9.8 : 5.4;
    const height = this.inCar ? 4.2 : 2.8;
    this.camPos = [focus.x - Math.sin(yaw) * dist, focus.y + height, focus.z - Math.cos(yaw) * dist];
    this.camTarget = [focus.x + Math.sin(yaw) * 8.5, focus.y + 1.65, focus.z + Math.cos(yaw) * 8.5];
  }

  selectVehicle(idx, silent = false) {
    this.selectedCarIdx = idx;
    const spec = VEHICLE_SPECS[idx];
    this.playerCar.spec = spec;
    this.playerCar.health = 100;
    this.inCar = true;
    this.syncVehicleUI();
    if (!silent) {
      this.showToast(`Vozidlo: ${spec.name} (${spec.engine}) • ŠPZ ${spec.plate}`);
      this.audio.honk(spec);
    }
  }

  syncVehicleUI() {
    const spec = this.playerCar.spec;
    document.getElementById('car-badge-name').textContent = this.inCar ? spec.name : 'Pešo po meste';
    document.getElementById('car-badge-plate').innerHTML = this.inCar
      ? `<span class="plate-tag">${spec.plate}</span> ${spec.year}`
      : 'Stlač F pri aute';
    document.querySelectorAll('.car-pill').forEach((p, i) => {
      p.classList.toggle('active', this.inCar && i === this.selectedCarIdx);
    });
  }

  syncSegmentedUI() {
    document.querySelectorAll('[data-mood]').forEach((b) => b.classList.toggle('active', b.dataset.mood === this.mood));
    document.querySelectorAll('[data-cam]').forEach((b) => b.classList.toggle('active', Number(b.dataset.cam) === this.camMode));
  }

  cycleCamera() {
    this.camMode = (this.camMode + 1) % this.camLabels.length;
    this.syncSegmentedUI();
    this.showToast(`Kamera: ${this.camLabels[this.camMode]}`);
  }

  setMood(mood) {
    this.mood = mood;
    this.syncSegmentedUI();
    this.showToast(`Počasie / Čas: ${this.moodLabels[mood]}`);
  }

  cycleMood() {
    const next = (this.moods.indexOf(this.mood) + 1) % this.moods.length;
    this.setMood(this.moods[next]);
  }

  toggleOnFoot() {
    if (this.inCar) {
      this.inCar = false;
      this.playerCar.speed *= 0.25;
      this.ped.x = this.playerCar.x + Math.cos(this.playerCar.yaw) * 2.2;
      this.ped.z = this.playerCar.z - Math.sin(this.playerCar.yaw) * 2.2;
      this.ped.y = getTerrainY(this.ped.x, this.ped.z) + 0.24;
      this.ped.yaw = this.playerCar.yaw;
      this.showToast('Vystúpil si z auta — prechádzaj sa po Rimavskej Sobote (F = nastúpiť)');
    } else {
      // Check nearest car (player car or any traffic car to GTA-hijack!)
      const dPlayer = Math.hypot(this.ped.x - this.playerCar.x, this.ped.z - this.playerCar.z);
      let entered = false;
      if (dPlayer < 6.5) {
        this.inCar = true;
        entered = true;
      } else {
        for (const tc of this.traffic) {
          if (Math.hypot(this.ped.x - tc.x, this.ped.z - tc.z) < 6.5) {
            this.playerCar.x = tc.x;
            this.playerCar.z = tc.z;
            this.playerCar.y = tc.y;
            this.playerCar.yaw = tc.yaw;
            this.playerCar.spec = tc.spec;
            this.selectedCarIdx = VEHICLE_SPECS.findIndex((v) => v.id === tc.spec.id);
            this.inCar = true;
            entered = true;
            this.showToast(`Zobral si ${tc.spec.name}!`);
            break;
          }
        }
      }
      if (!entered) {
        this.inCar = true;
        this.playerCar.x = this.ped.x;
        this.playerCar.z = this.ped.z;
        this.playerCar.y = getTerrainY(this.ped.x, this.ped.z) + 0.25;
      }
    }
    this.syncVehicleUI();
  }

  teleportTo(x, z, yaw, label) {
    this.inCar = true;
    this.playerCar.x = x;
    this.playerCar.z = z;
    this.playerCar.y = getTerrainY(x, z) + 0.25;
    this.playerCar.yaw = yaw;
    this.playerCar.speed = 0;
    this.playerCar.vx = 0;
    this.playerCar.vz = 0;
    this.snapCamera();
    this.syncVehicleUI();
    this.showToast(`Presun na: ${label}`);
  }

  clearWantedAndRepair() {
    this.wantedLevel = 0;
    this.vbCar.active = false;
    this.playerCar.health = 100;
    this.showToast('Auto opravené (100 %) a VB hliadka odvolaná');
  }

  toggleDrawer(name) {
    this.openDrawer = this.openDrawer === name ? null : name;
    ['layers', 'streetview', 'map'].forEach((id) => {
      const panel = document.getElementById('drawer-' + id);
      if (panel) panel.classList.toggle('open', this.openDrawer === id);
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

  showDistrictBanner(dist) {
    document.getElementById('district-banner-title').textContent = dist.name;
    document.getElementById('district-banner-sub').textContent = dist.sub;
    document.getElementById('district-banner').classList.add('show');
    this.bannerTimer = 3.4;
  }

  // ---- OPEN DATA: LIVE OSM OVERPASS 3D BUILDING LOADER ----
  async fetchLiveOverpassOSM() {
    const status = document.getElementById('osm-status');
    status.textContent = 'Pripájam sa na OpenStreetMap Overpass API (Rimavská Sobota)...';
    try {
      const query = `[out:json][timeout:15];(way["building"](48.378,20.015,48.387,20.029););out body;>;out skel qt;`;
      const res = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        body: 'data=' + encodeURIComponent(query),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const nodes = {};
      for (const el of data.elements) {
        if (el.type === 'node') nodes[el.id] = [el.lat, el.lon];
      }
      const mb = new MeshBuilder();
      let count = 0;
      for (const el of data.elements) {
        if (el.type !== 'way' || !el.nodes || el.nodes.length < 4) continue;
        const pts = el.nodes.map((id) => nodes[id]).filter(Boolean).map(([la, lo]) => latLonToWorld(la, lo));
        if (pts.length < 4) continue;
        const levels = Number((el.tags && el.tags['building:levels']) || 3);
        const h = Math.max(6, Math.min(32, levels * 3.3));
        // Extrude real OSM footprint polygon in 3D!
        let cx = 0, cz = 0;
        for (const p of pts) { cx += p.x; cz += p.z; }
        cx /= pts.length; cz /= pts.length;
        const y0 = getTerrainY(cx, cz) - 0.3;
        const tile = levels >= 6 ? 2 : 0;
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1];
          const dx = b.x - a.x, dz = b.z - a.z;
          const l = Math.hypot(dx, dz) || 1;
          mb.quad(
            [a.x, y0, a.z], [b.x, y0, b.z], [b.x, y0 + h, b.z], [a.x, y0 + h, a.z],
            [-dz / l, 0, dx / l], tile, 0.96, 0.94, 0.9, 0.72, 1.0, 0.08
          );
          mb.tri([cx, y0 + h, cz], [a.x, y0 + h, a.z], [b.x, y0 + h, b.z], 8, 0.95, 0.92, 0.88);
        }
        count++;
      }
      this.renderer.osmLiveBuildingsMesh = mb.upload(this.renderer.gl);
      this.osmLiveLoaded = true;
      status.textContent = `Načítaných ${count} reálnych 3D budov priamo z OpenStreetMap Overpass!`;
      this.showToast(`OSM Live: +${count} reálnych 3D pôdorysov`);
    } catch (err) {
      status.textContent =
        'Režim offline/sandbox blokuje priamy Overpass fetch — používa sa vstavaný 3D model Rimavskej Soboty (300+ budov). Pri otvorení na webe/Verceli sa OSM načíta naživo.';
    }
  }

  // ---- OPEN DATA: GEOJSON / GPX PROJECT DOCUMENTATION IMPORTER ----
  importProjectFile(filename, text) {
    const status = document.getElementById('import-status');
    try {
      const mb = new MeshBuilder();
      let importedCount = 0;
      const newRoutes = [];

      if (filename.toLowerCase().endsWith('.gpx') || text.trim().startsWith('<')) {
        const matches = [...text.matchAll(/lat="([0-9.\-]+)"[^>]*lon="([0-9.\-]+)"/g)];
        const pts = matches.map((m) => {
          const w = latLonToWorld(parseFloat(m[1]), parseFloat(m[2]));
          return [w.x, w.z];
        });
        if (pts.length > 1) {
          mb.ribbon(pts, 4.5, 0.42, 14, 1.0, 0.92, 0.35, 16, 0.2);
          newRoutes.push(pts);
          importedCount = 1;
        }
      } else {
        const json = JSON.parse(text);
        const features = json.type === 'FeatureCollection' ? json.features : [json];
        for (const f of features) {
          const geom = f.geometry || f;
          if (!geom) continue;
          if (geom.type === 'LineString' && geom.coordinates) {
            const pts = geom.coordinates.map(([lo, la]) => {
              const w = latLonToWorld(la, lo);
              return [w.x, w.z];
            });
            mb.ribbon(pts, 4.5, 0.42, 14, 1.0, 0.85, 0.25, 16, 0.2);
            newRoutes.push(pts);
            importedCount++;
          } else if (geom.type === 'Polygon' && geom.coordinates && geom.coordinates[0]) {
            const pts = geom.coordinates[0].map(([lo, la]) => latLonToWorld(la, lo));
            const h = Number((f.properties && (f.properties.height || f.properties.vyska)) || 12);
            let cx = 0, cz = 0;
            for (const p of pts) { cx += p.x; cz += p.z; }
            cx /= pts.length; cz /= pts.length;
            const y0 = getTerrainY(cx, cz) - 0.3;
            for (let i = 0; i < pts.length - 1; i++) {
              const a = pts[i], b = pts[i + 1];
              const dx = b.x - a.x, dz = b.z - a.z;
              const l = Math.hypot(dx, dz) || 1;
              mb.quad([a.x, y0, a.z], [b.x, y0, b.z], [b.x, y0 + h, b.z], [a.x, y0 + h, a.z], [-dz / l, 0, dx / l], 5, 0.9, 1.0, 0.95);
              mb.tri([cx, y0 + h, cz], [a.x, y0 + h, a.z], [b.x, y0 + h, b.z], 10, 0.9, 0.95, 1.0);
            }
            importedCount++;
          }
        }
      }
      this.renderer.customOverlayMesh = mb.upload(this.renderer.gl);
      this.customOverlayRoutes = newRoutes;
      status.textContent = `Importované z ${filename}: ${importedCount} projektových objektov v 3D!`;
      this.showToast(`Projektová dokumentácia: +${importedCount} vrstiev v 3D`);
    } catch (e) {
      status.textContent = 'Nepodarilo sa načítať súbor — podporovaný je platný GeoJSON (WGS-84) alebo GPX.';
    }
  }

  // ---- GOOGLE STREET VIEW LIVE SYNC ----
  getPlayerGeoPose() {
    const x = this.inCar ? this.playerCar.x : this.ped.x;
    const z = this.inCar ? this.playerCar.z : this.ped.z;
    const yaw = this.inCar ? this.playerCar.yaw : this.ped.yaw;
    const { lat, lon } = worldToLatLon(x, z);
    // Compass azimuth: 0° = North (-Z), 90° = East (+X), 180° = South (+Z), 270° = West (-X)
    const dirX = Math.sin(yaw), dirZ = Math.cos(yaw);
    let heading = (Math.atan2(dirX, -dirZ) * 180) / Math.PI;
    heading = (heading + 360) % 360;
    const elev = getElevationMeters(x, z);
    return { lat, lon, heading: Math.round(heading), elev, x, z };
  }

  updateStreetViewPanel() {
    const pose = this.getPlayerGeoPose();
    document.getElementById('sv-lat').textContent = pose.lat.toFixed(5) + '° N';
    document.getElementById('sv-lon').textContent = pose.lon.toFixed(5) + '° E';
    document.getElementById('sv-hdg').textContent = `${pose.heading}° • ${pose.elev} m`;
    const street = getNearestStreetName(pose.x, pose.z);
    const dist = getDistrictAt(pose.x, pose.z);
    document.getElementById('sv-place').textContent = `${street} (${dist.name})`;

    const gsvUrl = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${pose.lat.toFixed(6)},${pose.lon.toFixed(6)}&heading=${pose.heading}&pitch=0`;
    const zbgisUrl = `https://zbgis.skgeodesy.sk/mapka/sk/zakladna-mapa?pos=${pose.lat.toFixed(6)},${pose.lon.toFixed(6)},17`;
    const osmUrl = `https://www.openstreetmap.org/#map=17/${pose.lat.toFixed(6)}/${pose.lon.toFixed(6)}`;

    document.getElementById('link-gsv').href = gsvUrl;
    document.getElementById('link-zbgis').href = zbgisUrl;
    document.getElementById('link-osm').href = osmUrl;
  }

  updateStreetViewEmbed() {
    const key = document.getElementById('sv-api-key').value.trim();
    const box = document.getElementById('sv-iframe-box');
    const iframe = document.getElementById('sv-iframe');
    if (!key) {
      box.classList.remove('active');
      return;
    }
    const pose = this.getPlayerGeoPose();
    iframe.src = `https://www.google.com/maps/embed/v1/streetview?key=${encodeURIComponent(key)}&location=${pose.lat.toFixed(6)},${pose.lon.toFixed(6)}&heading=${pose.heading}&pitch=0&fov=85`;
    box.classList.add('active');
    this.showToast('Street View Embed aktualizovaný na aktuálnu pozíciu');
  }

  // ---- PHYSICS & SIMULATION TICK ----
  step(dt) {
    this.time += dt;

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.life -= dt;
      p.sx += p.grow * dt;
      p.sy += p.grow * dt;
      p.sz += p.grow * dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    // Rain streaks in rain mood
    if (this.mood === 'rain' && this.particles.length < 85) {
      const cx = this.inCar ? this.playerCar.x : this.ped.x;
      const cz = this.inCar ? this.playerCar.z : this.ped.z;
      for (let i = 0; i < 6; i++) {
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 48,
          y: getTerrainY(cx, cz) + 18 + Math.random() * 10,
          z: cz + (Math.random() - 0.5) * 48,
          vx: -2,
          vy: -38,
          vz: 1,
          sx: 0.06,
          sy: 1.4,
          sz: 0.06,
          grow: 0,
          life: 0.55,
          color: [0.75, 0.86, 1.0],
        });
      }
    }

    // Read controls
    const up = this.started && (this.keys['w'] || this.keys['arrowup'] || this.touchInput.up);
    const down = this.started && (this.keys['s'] || this.keys['arrowdown'] || this.touchInput.down);
    const left = this.started && (this.keys['a'] || this.keys['arrowleft'] || this.touchInput.left);
    const right = this.started && (this.keys['d'] || this.keys['arrowright'] || this.touchInput.right);
    const drift = this.started && (this.keys[' '] || this.touchInput.drift);

    if (this.started && this.inCar) {
      this.stepPlayerCar(dt, up, down, left, right, drift);
    } else if (this.started && !this.inCar) {
      this.stepOnFoot(dt, up, down, left, right);
      this.audio.updateEngine(this.playerCar.spec, 0, false, false, false);
    }

    this.stepTraffic(dt);
    this.stepPedestrians(dt);
    this.stepVBPatrol(dt);
    this.updateCamera(dt);
    this.updateHUD(dt);
  }

  stepPlayerCar(dt, up, down, left, right, drift) {
    const c = this.playerCar;
    const spec = c.spec;

    const fwdX = Math.sin(c.yaw), fwdZ = Math.cos(c.yaw);
    let forwardVel = c.vx * fwdX + c.vz * fwdZ;
    let rightVel = c.vx * fwdZ - c.vz * fwdX;

    // Acceleration & Braking
    let targetPitch = 0;
    if (up) {
      forwardVel += spec.accel * dt;
      targetPitch = -0.028;
    } else if (down) {
      if (forwardVel > 1.5) {
        forwardVel -= spec.brake * dt;
        targetPitch = 0.036;
      } else {
        forwardVel -= spec.accel * 0.52 * dt;
        targetPitch = 0.015;
      }
    } else {
      forwardVel *= Math.pow(0.45, dt);
    }

    if (drift) {
      forwardVel *= Math.pow(0.7, dt);
    }

    forwardVel = Math.max(-spec.maxSpeed * 0.36, Math.min(spec.maxSpeed, forwardVel));

    // Steering
    const steerInput = (left ? 1 : 0) - (right ? 1 : 0);
    c.steerAngle += (steerInput - c.steerAngle) * Math.min(1, dt * 11);
    const speedFactor = Math.min(1, Math.abs(forwardVel) / 7.5);
    const dirSign = forwardVel >= -0.2 ? 1 : -1;
    const driftTurnBoost = drift ? 1.38 : 1.0;
    c.yaw += c.steerAngle * spec.turnSpeed * speedFactor * driftTurnBoost * dirSign * dt;

    // Lateral grip vs Handbrake drift physics!
    const lateralDamp = drift ? spec.driftGrip : 0.72;
    rightVel *= Math.pow(lateralDamp, dt * 60);

    const nFwdX = Math.sin(c.yaw), nFwdZ = Math.cos(c.yaw);
    c.vx = nFwdX * forwardVel + nFwdZ * rightVel;
    c.vz = nFwdZ * forwardVel - nFwdX * rightVel;
    c.speed = Math.hypot(c.vx, c.vz);

    // Move & resolve collisions against 3D buildings & world boundaries
    const prevX = c.x, prevZ = c.z;
    c.x = Math.max(-1350, Math.min(1260, c.x + c.vx * dt));
    c.z = Math.max(-1140, Math.min(1560, c.z + c.vz * dt));

    // Keep out of deep Kurinec lake water
    const lx = (c.x - KURINEC_LAKE.cx) / (KURINEC_LAKE.rx - 14);
    const lz = (c.z - KURINEC_LAKE.cz) / (KURINEC_LAKE.rz - 14);
    if (lx * lx + lz * lz < 1.0) {
      c.x = prevX;
      c.z = prevZ;
      c.vx *= -0.3;
      c.vz *= -0.3;
      this.showToast('Kurinec — ďalej je už hlboká voda!');
    }

    // Solid building collisions
    for (const col of this.colliders) {
      if (c.x > col.minX && c.x < col.maxX && c.z > col.minZ && c.z < col.maxZ) {
        const dx = c.x - col.cx, dz = c.z - col.cz;
        const ox = col.hw - Math.abs(dx);
        const oz = col.hd - Math.abs(dz);
        if (ox < oz) {
          c.x += dx > 0 ? ox : -ox;
          c.vx *= -0.25;
        } else {
          c.z += dz > 0 ? oz : -oz;
          c.vz *= -0.25;
        }
        if (c.speed > 10) {
          this.shake = Math.min(0.6, c.speed * 0.015);
          c.health = Math.max(15, c.health - c.speed * 0.35);
          this.audio.playCrash();
        }
      }
    }

    // Drive-through Benzinol & Autoservis Sobôtka repair!
    if (Math.hypot(c.x - -855, c.z - -620) < 18 && (c.health < 99 || this.wantedLevel > 0)) {
      this.clearWantedAndRepair();
    }

    // Smooth elevation & suspension roll/pitch
    const groundY = getTerrainY(c.x, c.z) + 0.25;
    c.y += (groundY - c.y) * Math.min(1, dt * 16);
    c.wheelSpin += forwardVel * dt * 2.6;
    c.pitch += (targetPitch - c.pitch) * Math.min(1, dt * 8);
    const targetRoll = -c.steerAngle * Math.min(1, c.speed / 25) * (spec.id === 'taz1203' ? 0.085 : 0.048);
    c.roll += (targetRoll - c.roll) * Math.min(1, dt * 8);

    // Drift tire smoke & rear exhaust particles
    const isDrifting = (drift || Math.abs(rightVel) > 4.5) && c.speed > 7;
    if (isDrifting && Math.random() < 0.75) {
      this.particles.push({
        x: c.x - nFwdX * 1.6 + (Math.random() - 0.5) * 1.1,
        y: c.y + 0.28,
        z: c.z - nFwdZ * 1.6 + (Math.random() - 0.5) * 1.1,
        vx: (Math.random() - 0.5) * 1.8,
        vy: 1.4 + Math.random() * 1.1,
        vz: (Math.random() - 0.5) * 1.8,
        sx: 0.45,
        sy: 0.45,
        sz: 0.45,
        grow: 1.5,
        life: 0.65,
        color: [0.85, 0.86, 0.9],
      });
    } else if (up && Math.random() < 0.22) {
      this.particles.push({
        x: c.x - nFwdX * (spec.length * 0.52),
        y: c.y + 0.38,
        z: c.z - nFwdZ * (spec.length * 0.52),
        vx: -nFwdX * 2,
        vy: 0.65,
        vz: -nFwdZ * 2,
        sx: 0.22,
        sy: 0.22,
        sz: 0.22,
        grow: 0.65,
        life: 0.45,
        color: [0.65, 0.68, 0.74],
      });
    }

    this.audio.updateEngine(spec, c.speed, up, isDrifting, true);
  }

  stepOnFoot(dt, up, down, left, right) {
    const p = this.ped;
    const turn = (left ? 1 : 0) - (right ? 1 : 0);
    p.yaw += turn * 3.1 * dt;
    const move = (up ? 1 : 0) - (down ? 0.6 : 0);
    this.pedMoving = Math.abs(move) > 0.1;
    const spd = this.keys['shift'] ? 9.5 : 5.2;
    p.x += Math.sin(p.yaw) * move * spd * dt;
    p.z += Math.cos(p.yaw) * move * spd * dt;
    p.y = getTerrainY(p.x, p.z) + 0.24;
  }

  stepTraffic(dt) {
    const pc = this.playerCar;
    for (const tc of this.traffic) {
      const pts = tc.road.pts;
      const [x1, z1] = pts[tc.seg];
      const [x2, z2] = pts[tc.seg + 1];
      const segLen = Math.hypot(x2 - x1, z2 - z1) || 1;
      tc.t += ((tc.speed * dt) / segLen) * tc.dir;

      if (tc.t > 1) {
        if (tc.seg < pts.length - 2) {
          tc.seg++;
          tc.t = 0;
        } else {
          tc.dir = -1;
          tc.t = 1;
        }
      } else if (tc.t < 0) {
        if (tc.seg > 0) {
          tc.seg--;
          tc.t = 1;
        } else {
          tc.dir = 1;
          tc.t = 0;
        }
      }

      const [ax, az] = pts[tc.seg], [bx, bz] = pts[tc.seg + 1];
      const dx = (bx - ax) * tc.dir, dz = (bz - az) * tc.dir;
      const l = Math.hypot(dx, dz) || 1;
      const laneOff = 2.6;
      tc.x = ax + (bx - ax) * tc.t + (-dz / l) * laneOff;
      tc.z = az + (bz - az) * tc.t + (dx / l) * laneOff;
      tc.y = getTerrainY(tc.x, tc.z) + 0.25;
      tc.yaw = Math.atan2(dx, dz);
      tc.wheelSpin += tc.speed * dt * 2.5;

      // Player car vs Traffic collision!
      if (this.inCar) {
        const dist = Math.hypot(pc.x - tc.x, pc.z - tc.z);
        if (dist < 3.2) {
          const nx = (pc.x - tc.x) / (dist || 1);
          const nz = (pc.z - tc.z) / (dist || 1);
          pc.x += nx * (3.2 - dist);
          pc.z += nz * (3.2 - dist);
          pc.vx = pc.vx * 0.4 + nx * 7;
          pc.vz = pc.vz * 0.4 + nz * 7;
          if (pc.speed > 9) {
            this.shake = 0.45;
            this.audio.playCrash();
            if (this.wantedLevel < 3) {
              this.wantedLevel++;
              this.wantedTimer = 28;
              this.activateVBPatrol();
            }
          }
        }
      }
    }
  }

  stepPedestrians(dt) {
    for (const p of this.peds) {
      p.turnTimer -= dt;
      if (p.turnTimer <= 0) {
        p.yaw += (Math.random() - 0.5) * 2.2;
        p.turnTimer = 2.5 + Math.random() * 4.5;
      }
      // Dodge fast car!
      const dCar = Math.hypot(p.x - this.playerCar.x, p.z - this.playerCar.z);
      let spd = p.speed;
      if (dCar < 10 && this.playerCar.speed > 5) {
        p.yaw = Math.atan2(p.x - this.playerCar.x, p.z - this.playerCar.z);
        spd = 5.5;
      }
      p.x += Math.sin(p.yaw) * spd * dt;
      p.z += Math.cos(p.yaw) * spd * dt;
      p.y = getTerrainY(p.x, p.z) + 0.22;
    }
  }

  activateVBPatrol() {
    if (!this.vbCar.active) {
      const ang = this.playerCar.yaw + Math.PI;
      this.vbCar.x = this.playerCar.x + Math.sin(ang) * 75;
      this.vbCar.z = this.playerCar.z + Math.cos(ang) * 75;
      this.vbCar.y = getTerrainY(this.vbCar.x, this.vbCar.z) + 0.25;
      this.vbCar.active = true;
      this.showToast('Pozor! Hliadka VB (Verejná bezpečnosť) po tebe ide — unikni alebo zájdi na Benzinol!');
    }
  }

  stepVBPatrol(dt) {
    if (this.wantedLevel <= 0) return;
    this.wantedTimer -= dt;
    if (this.wantedTimer <= 0) {
      this.wantedLevel = 0;
      this.vbCar.active = false;
      this.showToast('Hliadka VB stratila stopu!');
      return;
    }
    if (!this.vbCar.active) return;
    const vb = this.vbCar;
    const tx = this.inCar ? this.playerCar.x : this.ped.x;
    const tz = this.inCar ? this.playerCar.z : this.ped.z;
    const dx = tx - vb.x, dz = tz - vb.z;
    const dist = Math.hypot(dx, dz) || 1;
    const desiredYaw = Math.atan2(dx, dz);
    let diff = desiredYaw - vb.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    vb.yaw += diff * Math.min(1, dt * 3.2);
    const spd = dist > 14 ? 26 : 15;
    vb.x += Math.sin(vb.yaw) * spd * dt;
    vb.z += Math.cos(vb.yaw) * spd * dt;
    vb.y = getTerrainY(vb.x, vb.z) + 0.25;
    vb.wheelSpin += spd * dt * 2.5;
  }

  // ---- CINEMATIC GTA 3D CAMERA ----
  updateCamera(dt) {
    if (!this.started) {
      // Live GTA Cinematic Orbit over Hlavné námestie & Kostol sv. Jána Krstiteľa at Golden Hour!
      const ang = this.time * 0.16;
      const r = 135;
      this.camPos = [Math.sin(ang) * r, 52 + Math.sin(ang * 0.5) * 10, Math.cos(ang) * r + 15];
      this.camTarget = [0, 12, 8];
      return;
    }

    const focus = this.inCar ? this.playerCar : this.ped;
    const yaw = focus.yaw;
    let desPos, desTgt;

    if (this.camMode === 0) {
      // Classic GTA V / Vice City dynamic 3D chase camera!
      const speedPull = this.inCar ? Math.min(3.5, this.playerCar.speed * 0.08) : 0;
      const dist = (this.inCar ? 9.8 : 5.4) + speedPull;
      const height = (this.inCar ? 4.3 : 2.8) + speedPull * 0.25;
      desPos = [focus.x - Math.sin(yaw) * dist, focus.y + height, focus.z - Math.cos(yaw) * dist];
      desTgt = [focus.x + Math.sin(yaw) * 7.5, focus.y + 1.65, focus.z + Math.cos(yaw) * 7.5];
    } else if (this.camMode === 1) {
      // Hood / Street-Level Immersive Cam
      desPos = [focus.x + Math.sin(yaw) * 0.6, focus.y + (this.inCar ? 1.55 : 1.7), focus.z + Math.cos(yaw) * 0.6];
      desTgt = [focus.x + Math.sin(yaw) * 28, focus.y + 1.35, focus.z + Math.cos(yaw) * 28];
    } else if (this.camMode === 2) {
      // Free 360° Orbit Showcase Cam
      const r = 12.5;
      desPos = [
        focus.x + Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * r,
        focus.y + 1.4 + Math.sin(this.orbitPitch) * r,
        focus.z + Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * r,
      ];
      desTgt = [focus.x, focus.y + 1.1, focus.z];
    } else {
      // GTA Aerial 3D Overview Cam
      desPos = [focus.x - Math.sin(yaw) * 24, focus.y + 44, focus.z - Math.cos(yaw) * 24];
      desTgt = [focus.x + Math.sin(yaw) * 8, focus.y + 1.0, focus.z + Math.cos(yaw) * 8];
    }

    const smooth = this.camMode === 1 ? 1.0 : Math.min(1, dt * 7.5);
    for (let i = 0; i < 3; i++) {
      this.camPos[i] += (desPos[i] - this.camPos[i]) * smooth;
      this.camTarget[i] += (desTgt[i] - this.camTarget[i]) * smooth;
    }

    // Ensure camera stays above terrain
    const minCamY = getTerrainY(this.camPos[0], this.camPos[2]) + 1.2;
    if (this.camPos[1] < minCamY) this.camPos[1] = minCamY;

    // Impact micro-shake
    if (this.shake > 0.01) {
      this.camPos[0] += (Math.random() - 0.5) * this.shake;
      this.camPos[1] += (Math.random() - 0.5) * this.shake;
      this.shake *= Math.pow(0.05, dt);
    }
  }

  // ---- HUD & MINIMAP RENDER ----
  updateHUD(dt) {
    if (!this.started) return;

    const kmh = this.inCar ? Math.round(this.playerCar.speed * 3.6) : (this.pedMoving ? 6 : 0);
    document.getElementById('speed-num').textContent = String(kmh);

    const pose = this.getPlayerGeoPose();
    document.getElementById('stat-elev').textContent = `${pose.elev} m n. m.`;
    document.getElementById('minimap-gps').textContent = `${pose.lat.toFixed(4)}°N ${pose.lon.toFixed(4)}°E`;

    const clockMap = { sunset: '19:42', noon: '13:15', night: '23:18', rain: '17:50' };
    document.getElementById('stat-clock').textContent = clockMap[this.mood] || '19:42';

    const dist = getDistrictAt(pose.x, pose.z);
    document.getElementById('street-name').textContent = getNearestStreetName(pose.x, pose.z);
    document.getElementById('district-label').textContent = dist.name;

    if (dist.id !== this.lastDistrictId) {
      this.lastDistrictId = dist.id;
      this.showDistrictBanner(dist);
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) document.getElementById('district-banner').classList.remove('show');
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) document.getElementById('toast-bar').classList.remove('show');
    }

    // Bars & Wanted Stars
    document.getElementById('bar-health').style.width = `${this.ped.health}%`;
    document.getElementById('bar-car').style.width = `${Math.round(this.playerCar.health)}%`;
    const ws = document.getElementById('wanted-stars');
    ws.classList.toggle('visible', this.wantedLevel > 0);
    ws.querySelectorAll('.wanted-star').forEach((el, i) => el.classList.toggle('lit', i < this.wantedLevel));

    if (this.openDrawer === 'streetview') this.updateStreetViewPanel();
    this.drawMinimap();
  }

  drawMinimap() {
    const ctx = this.minimapCtx;
    const W = this.minimapCanvas.width, H = this.minimapCanvas.height;
    const px = this.inCar ? this.playerCar.x : this.ped.x;
    const pz = this.inCar ? this.playerCar.z : this.ped.z;
    const pyaw = this.inCar ? this.playerCar.yaw : this.ped.yaw;
    const scale = 0.24; // pixels per meter

    ctx.fillStyle = '#0d1420';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(W * 0.5, H * 0.54);
    // Rotate minimap so driving direction is UP (classic GTA GPS!)
    ctx.rotate(pyaw - Math.PI);

    const toM = (x, z) => [(x - px) * scale, (z - pz) * scale];

    // Kurinec Lake
    ctx.fillStyle = '#145573';
    const [klx, klz] = toM(KURINEC_LAKE.cx, KURINEC_LAKE.cz);
    ctx.beginPath();
    ctx.ellipse(klx, klz, KURINEC_LAKE.rx * scale, KURINEC_LAKE.rz * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // River Rimava
    ctx.strokeStyle = '#1b6d91';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    RIMAVA_PATH.forEach(([rx, rz], i) => {
      const [mx, mz] = toM(rx, rz);
      if (i === 0) ctx.moveTo(mx, mz); else ctx.lineTo(mx, mz);
    });
    ctx.stroke();

    // 3D Buildings footprints
    if (this.layers.zbgis) {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      for (const b of this.buildings) {
        const [bx, bz] = toM(b.x, b.z);
        if (Math.abs(bx) > W && Math.abs(bz) > H) continue;
        ctx.fillRect(bx - (b.w * scale) * 0.5, bz - (b.d * scale) * 0.5, Math.max(2, b.w * scale), Math.max(2, b.d * scale));
      }
    }

    // Roads
    if (this.layers.osm) {
      ctx.strokeStyle = '#64748b';
      for (const r of RS_ROADS) {
        ctx.lineWidth = Math.max(2, r.width * scale);
        ctx.beginPath();
        r.pts.forEach(([rx, rz], i) => {
          const [mx, mz] = toM(rx, rz);
          if (i === 0) ctx.moveTo(mx, mz); else ctx.lineTo(mx, mz);
        });
        ctx.stroke();
      }
    }

    // New Cycleways (Projektové dokumentácie)
    if (this.layers.cycleways) {
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 2.2;
      for (const cw of RS_CYCLEWAYS) {
        ctx.beginPath();
        cw.pts.forEach(([rx, rz], i) => {
          const [mx, mz] = toM(rx, rz);
          if (i === 0) ctx.moveTo(mx, mz); else ctx.lineTo(mx, mz);
        });
        ctx.stroke();
      }
    }

    // Traffic dots & VB Patrol
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (const tc of this.traffic) {
      const [tx, tz] = toM(tc.x, tc.z);
      ctx.fillRect(tx - 1.5, tz - 1.5, 3, 3);
    }
    if (this.vbCar.active) {
      const [vx, vz] = toM(this.vbCar.x, this.vbCar.z);
      ctx.fillStyle = Math.sin(this.time * 16) > 0 ? '#3b82f6' : '#ef4444';
      ctx.beginPath(); ctx.arc(vx, vz, 4.5, 0, Math.PI * 2); ctx.fill();
    }

    ctx.restore();

    // Player GTA Arrow (pointing UP)
    ctx.save();
    ctx.translate(W * 0.5, H * 0.54);
    ctx.fillStyle = '#f5b942';
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawFullMap() {
    const ctx = this.fullmapCtx;
    const W = this.fullmapCanvas.width, H = this.fullmapCanvas.height;
    ctx.fillStyle = '#0c1320';
    ctx.fillRect(0, 0, W, H);

    const sx = (x) => ((x + 1350) / 2650) * W;
    const sz = (z) => ((z + 1150) / 2800) * H;

    // Kurinec Lake
    ctx.fillStyle = '#135775';
    ctx.beginPath();
    ctx.ellipse(sx(KURINEC_LAKE.cx), sz(KURINEC_LAKE.cz), (KURINEC_LAKE.rx / 2650) * W, (KURINEC_LAKE.rz / 2800) * H, 0, 0, Math.PI * 2);
    ctx.fill();

    // River Rimava
    ctx.strokeStyle = '#1f7ba3';
    ctx.lineWidth = 6;
    ctx.beginPath();
    RIMAVA_PATH.forEach(([rx, rz], i) => {
      if (i === 0) ctx.moveTo(sx(rx), sz(rz)); else ctx.lineTo(sx(rx), sz(rz));
    });
    ctx.stroke();

    // Buildings
    ctx.fillStyle = 'rgba(203, 213, 225, 0.35)';
    for (const b of this.buildings) {
      const bw = Math.max(2, (b.w / 2650) * W);
      const bd = Math.max(2, (b.d / 2800) * H);
      ctx.fillRect(sx(b.x) - bw * 0.5, sz(b.z) - bd * 0.5, bw, bd);
    }

    // Roads
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2.5;
    for (const r of RS_ROADS) {
      ctx.beginPath();
      r.pts.forEach(([rx, rz], i) => {
        if (i === 0) ctx.moveTo(sx(rx), sz(rz)); else ctx.lineTo(sx(rx), sz(rz));
      });
      ctx.stroke();
    }

    // Cycleways
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 2.5;
    for (const cw of RS_CYCLEWAYS) {
      ctx.beginPath();
      cw.pts.forEach(([rx, rz], i) => {
        if (i === 0) ctx.moveTo(sx(rx), sz(rz)); else ctx.lineTo(sx(rx), sz(rz));
      });
      ctx.stroke();
    }

    // District labels
    ctx.font = '700 11px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    for (const d of RS_DISTRICTS) {
      ctx.fillStyle = 'rgba(10, 14, 22, 0.78)';
      const w = ctx.measureText(d.name).width + 10;
      ctx.fillRect(sx(d.x) - w * 0.5, sz(d.z) - 8, w, 16);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(d.name, sx(d.x), sz(d.z) + 4);
    }

    // Player marker
    const px = this.inCar ? this.playerCar.x : this.ped.x;
    const pz = this.inCar ? this.playerCar.z : this.ped.z;
    ctx.fillStyle = '#f5b942';
    ctx.beginPath();
    ctx.arc(sx(px), sz(pz), 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // ---- PLUG-AND-PLAY MISSION SYSTEM HOOK (for next phase!) ----
  registerMission(missionDef) {
    this.missions.push(missionDef);
  }

  // ---- MAIN 60 FPS RENDER LOOP ----
  loop(now) {
    const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
    this.lastFrame = now;

    this.step(dt);

    const speedFovBoost = this.started && this.inCar ? Math.min(10, this.playerCar.speed * 0.25) : 0;
    this.renderer.render(
      {
        time: this.time,
        mood: this.mood,
        fov: 58 + speedFovBoost,
        camPos: this.camPos,
        camTarget: this.camTarget,
        inCar: this.inCar,
        playerCar: this.playerCar,
        ped: this.ped,
        pedMoving: this.pedMoving,
        traffic: this.traffic,
        peds: this.peds,
        vbCar: this.vbCar,
        particles: this.particles,
        layers: this.layers,
        activeBeacon: this.activeBeacon,
      },
      this.cityMeshes,
      this.vehicleMeshes
    );

    requestAnimationFrame((t) => this.loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.gtaRS = new GTARimavskaSobotaGame();

  // Register offline-first PWA Service Worker (works over HTTPS / localhost)
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }

  // PWA Install Prompt (Chrome / Android / Desktop + iOS Safari fallback)
  let deferredInstallPrompt = null;
  const installBtn = document.getElementById('btn-install-pwa');
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

  if (installBtn && isStandalone) {
    installBtn.style.display = 'none';
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (installBtn) installBtn.style.display = 'inline-flex';
  });

  if (installBtn) {
    installBtn.addEventListener('click', async () => {
      if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice.outcome === 'accepted') {
          installBtn.style.display = 'none';
        }
        deferredInstallPrompt = null;
      } else {
        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
        const msg = isIOS
          ? 'Na iPhone ťukni na Zdieľať (ikonka šípky dole) → Pridať na plochu'
          : 'V menu prehliadača zvoľ „Inštalovať aplikáciu“ alebo „Pridať na plochu“';
        if (window.gtaRS) {
          window.gtaRS.showToast(msg);
          const toast = document.getElementById('toast-bar');
          if (toast) {
            toast.style.zIndex = '90';
            toast.textContent = msg;
            toast.classList.add('show');
          }
        }
      }
    });
  }
});


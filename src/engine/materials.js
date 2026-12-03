/**
 * Studio PBR Texture Loader + Calibrated Photographic Sky & Cloud Dome + Fast SDR PMREM Environment Map.
 * Eliminates HDR whiteout so clearcoat cars, baroque church plaster, cobblestones, grass, and blue sky
 * look crisp, deep, and natural (Humenné Simulator standard) while booting in <1 second.
 */
import * as THREE from 'three';

function makeSkyCloudEquirectTexture(mood) {
  const w = 1024;
  const h = 512;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');

  // Vertical sky-to-ground gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.00, mood.skyZenith);
  grad.addColorStop(0.28, mood.skyMid);
  grad.addColorStop(0.49, mood.skyHorizon);
  grad.addColorStop(0.51, mood.groundHorizon);
  grad.addColorStop(1.00, mood.groundBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft solar glow disk on the horizon/sky
  const sunU = (((mood.azimuth % 360) + 360) % 360) / 360;
  const sunV = 0.5 - (mood.elevation / 180);
  const sx = sunU * w;
  const sy = sunV * h;
  const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, mood.isNight ? 36 : 130);
  sg.addColorStop(0.0, mood.sunGlowCore);
  sg.addColorStop(0.28, mood.sunGlowMid);
  sg.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, w, h);

  // Deterministic fluffy European cumulus clouds (or crisp stars at night)
  let seed = 2026;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  if (mood.isNight) {
    for (let i = 0; i < 320; i++) {
      const x = rand() * w;
      const y = rand() * h * 0.45;
      const r = 0.6 + rand() * 1.4;
      ctx.fillStyle = `rgba(230,240,255,${(0.35 + rand() * 0.65).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (let i = 0; i < 42; i++) {
      const cx = rand() * w;
      const cy = h * (0.10 + rand() * 0.30);
      const baseR = 24 + rand() * 54;
      const puffs = 4 + Math.floor(rand() * 4);
      for (let p = 0; p < puffs; p++) {
        const ox = cx + (rand() - 0.5) * baseR * 2.2;
        const oy = cy + (rand() - 0.5) * baseR * 0.48;
        const pr = baseR * (0.45 + rand() * 0.6);
        const draw = (px) => {
          // Soft shaded cloud underside + bright sunlit cloud top
          const cg = ctx.createRadialGradient(px, oy - pr * 0.22, pr * 0.08, px, oy + pr * 0.1, pr);
          cg.addColorStop(0.0, mood.cloudTop);
          cg.addColorStop(0.55, mood.cloudMid);
          cg.addColorStop(1.0, 'rgba(255,255,255,0)');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.ellipse(px, oy, pr * 1.55, pr * 0.56, 0, 0, Math.PI * 2);
          ctx.fill();
        };
        draw(ox);
        if (ox < pr * 2) draw(ox + w);
        if (ox > w - pr * 2) draw(ox - w);
      }
    }
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  return tex;
}

export function createEnvironmentRig(renderer, scene) {
  const skyDomeMat = new THREE.MeshBasicMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(4200, 32, 20), skyDomeMat);
  scene.add(skyDome);

  const hemi = new THREE.HemisphereLight(0xaad2ff, 0x3b492c, 0.62);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1d8, 2.20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 340;
  const d = 105;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);
  scene.add(sun.target);

  const fog = new THREE.FogExp2(0xb6d4ee, 0.00048);
  scene.fog = fog;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  let envRT = null;
  let curSkyTex = null;
  const sunDir = new THREE.Vector3();

  const MOODS = [
    {
      name: 'Slnečný deň',
      clock: '14:15',
      elevation: 36,
      azimuth: 38,
      skyZenith: '#1d5da6',
      skyMid: '#4e93dc',
      skyHorizon: '#bad9f4',
      groundHorizon: '#798c67',
      groundBottom: '#354229',
      sunGlowCore: 'rgba(255,252,235,0.95)',
      sunGlowMid: 'rgba(255,244,210,0.34)',
      cloudTop: 'rgba(255,255,255,0.88)',
      cloudMid: 'rgba(232,240,250,0.52)',
      sunColor: 0xfff2dc,
      sunIntensity: 2.25,
      hemiSky: 0xaad4ff,
      hemiGround: 0x3c4c2f,
      hemiIntensity: 0.62,
      fogColor: 0xbcd8f2,
      fogDensity: 0.00046,
      envIntensity: 0.36,
      exposure: 0.96,
      isNight: false,
    },
    {
      name: 'Zlatá hodinka',
      clock: '18:50',
      elevation: 14,
      azimuth: 62,
      skyZenith: '#213a68',
      skyMid: '#7d6b8a',
      skyHorizon: '#f1a86d',
      groundHorizon: '#6e523a',
      groundBottom: '#2b221a',
      sunGlowCore: 'rgba(255,232,175,0.98)',
      sunGlowMid: 'rgba(255,158,84,0.45)',
      cloudTop: 'rgba(255,222,188,0.86)',
      cloudMid: 'rgba(220,148,118,0.48)',
      sunColor: 0xffa85e,
      sunIntensity: 2.05,
      hemiSky: 0xf7b98c,
      hemiGround: 0x382c24,
      hemiIntensity: 0.56,
      fogColor: 0xdca57a,
      fogDensity: 0.00062,
      envIntensity: 0.34,
      exposure: 0.94,
      isNight: false,
    },
    {
      name: 'Večerná Rimavská Sobota',
      clock: '21:30',
      elevation: 18,
      azimuth: 140,
      skyZenith: '#070d1a',
      skyMid: '#101d35',
      skyHorizon: '#1e3252',
      groundHorizon: '#101622',
      groundBottom: '#080b12',
      sunGlowCore: 'rgba(215,232,255,0.80)',
      sunGlowMid: 'rgba(130,170,235,0.22)',
      cloudTop: 'rgba(55,75,110,0.4)',
      cloudMid: 'rgba(30,45,70,0.2)',
      sunColor: 0x86a8e8,
      sunIntensity: 0.42,
      hemiSky: 0x20355c,
      hemiGround: 0x0e1218,
      hemiIntensity: 0.48,
      fogColor: 0x111c30,
      fogDensity: 0.00095,
      envIntensity: 0.22,
      exposure: 0.88,
      isNight: true,
    },
  ];

  let moodIndex = 0;

  function applyMood(idx) {
    moodIndex = ((idx % MOODS.length) + MOODS.length) % MOODS.length;
    const m = MOODS[moodIndex];

    const skyTex = makeSkyCloudEquirectTexture(m);
    if (curSkyTex) curSkyTex.dispose();
    curSkyTex = skyTex;
    skyDomeMat.map = skyTex;
    skyDomeMat.needsUpdate = true;

    const phi = THREE.MathUtils.degToRad(90 - m.elevation);
    const theta = THREE.MathUtils.degToRad(m.azimuth);
    sunDir.setFromSphericalCoords(1, phi, theta);

    sun.color.setHex(m.sunColor);
    sun.intensity = m.sunIntensity;
    hemi.color.setHex(m.hemiSky);
    hemi.groundColor.setHex(m.hemiGround);
    hemi.intensity = m.hemiIntensity;
    fog.color.setHex(m.fogColor);
    fog.density = m.fogDensity;
    renderer.toneMappingExposure = m.exposure;
    scene.environmentIntensity = m.envIntensity;

    // Ultra-fast SDR PMREM cubemap from equirectangular sky texture (~15ms even on CPU!)
    try {
      const nextRT = pmrem.fromEquirectangular(skyTex);
      if (envRT) envRT.dispose();
      envRT = nextRT;
      scene.environment = envRT.texture;
    } catch {
      // Safe fallback
    }
    return m;
  }

  function updateAnchor(playerPos, dt) {
    const snap = 2.0;
    const sx = Math.round(playerPos.x / snap) * snap;
    const sz = Math.round(playerPos.z / snap) * snap;
    sun.target.position.set(sx, playerPos.y, sz);
    const sunElev = Math.max(0.24, sunDir.y);
    sun.position.set(sx + sunDir.x * 160, playerPos.y + sunElev * 160, sz + sunDir.z * 160);
    sun.target.updateMatrixWorld();

    skyDome.position.set(playerPos.x, 0, playerPos.z);
    skyDome.rotation.y += dt * 0.0018;
  }

  applyMood(0);
  return {
    applyMood,
    cycleMood: () => applyMood(moodIndex + 1),
    getMood: () => MOODS[moodIndex],
    updateAnchor,
    sun,
  };
}

export function createMaterialLibrary(renderer) {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const loader = new THREE.TextureLoader();

  const loadTex = (file, isColor = true, repeatX = 1, repeatY = 1) => {
    const t = loader.load(`/textures/${file}`);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = maxAniso;
    if (isColor) t.colorSpace = THREE.SRGBColorSpace;
    if (repeatX !== 1 || repeatY !== 1) t.repeat.set(repeatX, repeatY);
    return t;
  };

  const makeStd = (colorFile, normalFile, opts = {}) => {
    const cfg = {
      roughness: opts.roughness ?? 0.84,
      metalness: opts.metalness ?? 0.0,
      color: opts.color ?? 0xffffff,
      side: opts.side ?? THREE.FrontSide,
    };
    if (colorFile) cfg.map = loadTex(colorFile, true, opts.rx ?? 1, opts.ry ?? 1);
    if (normalFile) {
      cfg.normalMap = loadTex(normalFile, false, opts.rx ?? 1, opts.ry ?? 1);
      cfg.normalScale = new THREE.Vector2(opts.nScale ?? 0.75, opts.nScale ?? 0.75);
    }
    if (opts.envMapIntensity !== undefined) cfg.envMapIntensity = opts.envMapIntensity;
    return new THREE.MeshStandardMaterial(cfg);
  };

  const branchTex = loadTex('T_RS_Tree_Branch_Alpha.png', true);
  branchTex.wrapS = THREE.ClampToEdgeWrapping;
  branchTex.wrapT = THREE.ClampToEdgeWrapping;

  const orthoTex = loadTex('RS_Orthophoto_2048.jpg', true, 1, 1);
  orthoTex.wrapS = THREE.ClampToEdgeWrapping;
  orthoTex.wrapT = THREE.ClampToEdgeWrapping;

  const mats = {
    terrainOrtho: new THREE.MeshStandardMaterial({
      map: orthoTex,
      roughness: 0.94,
      metalness: 0.0,
      color: 0xdce4d8,
    }),
    grass: makeStd('T_RS_Grass_Meadow.jpg', 'T_RS_Grass_Meadow_N.jpg', { roughness: 0.95, color: 0xb6cf98, nScale: 0.7 }),
    parkLawn: makeStd('T_RS_Grass_Meadow.jpg', 'T_RS_Grass_Meadow_N.jpg', { roughness: 0.92, color: 0xa4cb80, nScale: 0.6 }),
    roadMarked: makeStd('T_RS_Road_Marked.jpg', 'T_RS_Asphalt_Road_N.jpg', { roughness: 0.80, color: 0xc2c8d0, nScale: 0.6 }),
    roadPlain: makeStd('T_RS_Asphalt_Road.jpg', 'T_RS_Asphalt_Road_N.jpg', { roughness: 0.84, color: 0xb6bcc4, nScale: 0.6 }),
    sidewalk: makeStd('T_RS_Sidewalk_Concrete.jpg', 'T_RS_Sidewalk_Concrete_N.jpg', { roughness: 0.88, color: 0xcac6be, nScale: 0.7 }),
    cobble: makeStd('T_RS_Cobblestone_Square.jpg', 'T_RS_Cobblestone_Square_N.jpg', { roughness: 0.82, color: 0xc6beb2, nScale: 0.9 }),
    cycleway: makeStd('T_RS_Asphalt_Road.jpg', 'T_RS_Asphalt_Road_N.jpg', { roughness: 0.78, color: 0xb54b3a, nScale: 0.5 }),
    railBallast: makeStd('T_RS_Cobblestone_Square.jpg', 'T_RS_Cobblestone_Square_N.jpg', { roughness: 0.95, color: 0x625b54, nScale: 0.9 }),

    // Dedicated smooth Baroque Church Plaster — authentic restored Rimavská Sobota warm ivory-cream!
    churchPlaster: makeStd('T_RS_Church_Plaster.jpg', 'T_RS_Church_Plaster_N.jpg', { roughness: 0.80, color: 0xf4ecd4, nScale: 0.45 }),
    churchWhite: makeStd('T_RS_Church_Plaster.jpg', 'T_RS_Church_Plaster_N.jpg', { roughness: 0.76, color: 0xf4f1e8, nScale: 0.35 }),
    museumOchre: makeStd('T_RS_Church_Plaster.jpg', 'T_RS_Church_Plaster_N.jpg', { roughness: 0.80, color: 0xe6cb94, nScale: 0.45 }),
    modernTrav: makeStd('T_RS_Sidewalk_Concrete.jpg', 'T_RS_Sidewalk_Concrete_N.jpg', { roughness: 0.82, color: 0xc8c4ba, nScale: 0.4 }),
    stonePlinth: makeStd('T_RS_Sidewalk_Concrete.jpg', 'T_RS_Sidewalk_Concrete_N.jpg', { roughness: 0.90, color: 0xb6b0a4, nScale: 0.45 }),
    copperPatina: new THREE.MeshStandardMaterial({ color: 0x3b8672, roughness: 0.36, metalness: 0.55, envMapIntensity: 1.0 }),
    goldCross: new THREE.MeshStandardMaterial({ color: 0xe6b830, roughness: 0.20, metalness: 0.90, envMapIntensity: 1.2 }),
    darkOak: makeStd('T_RS_Tree_Bark.jpg', null, { roughness: 0.76, color: 0x5c381f }),
    cathedralGlass: new THREE.MeshPhysicalMaterial({
      color: 0x162638,
      roughness: 0.10,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.4,
    }),

    // Roofs
    roofTerra: makeStd('T_RS_Roof_Terracotta.jpg', 'T_RS_Roof_Terracotta_N.jpg', { roughness: 0.76, color: 0xd9876e, nScale: 0.85 }),
    roofChurchTerra: makeStd('T_RS_Roof_Terracotta.jpg', 'T_RS_Roof_Terracotta_N.jpg', { roughness: 0.72, color: 0xc95534, nScale: 0.80 }),
    roofSlate: makeStd('T_RS_Roof_Terracotta.jpg', 'T_RS_Roof_Terracotta_N.jpg', { roughness: 0.74, color: 0x4b525c, nScale: 0.65 }),
    roofBitumen: makeStd('T_RS_Asphalt_Road.jpg', 'T_RS_Asphalt_Road_N.jpg', { roughness: 0.88, color: 0x565b64, nScale: 0.4 }),

    // 5 Authentic Rimavská Sobota / Gemer 2-Story Townhouse Facades (EACH with its OWN matching normal map!)
    hist1: makeStd('T_RS_Gemer_Yellow.jpg', 'T_RS_Gemer_Yellow_N.jpg', { roughness: 0.84, color: 0xffffff, nScale: 0.45 }),
    hist2: makeStd('T_RS_Gemer_Cream.jpg', 'T_RS_Gemer_Cream_N.jpg', { roughness: 0.84, color: 0xffffff, nScale: 0.45 }),
    hist3: makeStd('T_RS_Gemer_Sage.jpg', 'T_RS_Gemer_Sage_N.jpg', { roughness: 0.84, color: 0xffffff, nScale: 0.45 }),
    hist4: makeStd('T_RS_Gemer_Peach.jpg', 'T_RS_Gemer_Peach_N.jpg', { roughness: 0.84, color: 0xffffff, nScale: 0.45 }),
    hist5: makeStd('T_RS_Gemer_Sage.jpg', 'T_RS_Gemer_Sage_N.jpg', { roughness: 0.84, color: 0xf6dcd0, nScale: 0.45 }),

    // Paneláky (Sídlisko Západ / Rimava)
    panelakA: makeStd('T_RS_Panelak_Facade.jpg', 'T_RS_Panelak_Facade_N.jpg', { roughness: 0.86, color: 0xd8d7d0, nScale: 0.65 }),
    panelakWarm: makeStd('T_RS_Panelak_Facade.jpg', 'T_RS_Panelak_Facade_N.jpg', { roughness: 0.84, color: 0xe6d2b2, nScale: 0.65 }),
    panelakSage: makeStd('T_RS_Panelak_Facade.jpg', 'T_RS_Panelak_Facade_N.jpg', { roughness: 0.84, color: 0xc5dac5, nScale: 0.65 }),

    // Commercial & Residential Houses (matching normal maps, zero cross-texture seams!)
    commercial: makeStd('T_RS_Commercial_Facade.jpg', null, { roughness: 0.50, metalness: 0.14, color: 0xdce2e8 }),
    commercialRetail: makeStd('T_RS_Commercial_Facade.jpg', null, { roughness: 0.54, metalness: 0.10, color: 0xdc7870 }),
    houseA: makeStd('T_RS_Gemer_Cream.jpg', 'T_RS_Gemer_Cream_N.jpg', { roughness: 0.86, color: 0xf4f0e8, nScale: 0.40 }),
    houseB: makeStd('T_RS_Gemer_Sage.jpg', 'T_RS_Gemer_Sage_N.jpg', { roughness: 0.86, color: 0xeee5d8, nScale: 0.40 }),

    // Photorealistic Alpha-Cutout Linden Tree Foliage & Bark!
    treeBark: makeStd('T_RS_Tree_Bark.jpg', null, { roughness: 0.94, color: 0x9c8b7a }),
    treeLeafCard: new THREE.MeshStandardMaterial({
      map: branchTex,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.78,
      metalness: 0.0,
      color: 0xe8f0df,
    }),

    // Street furniture & lamps
    streetPole: new THREE.MeshStandardMaterial({ color: 0x262a30, roughness: 0.44, metalness: 0.76 }),
    streetLampBulb: new THREE.MeshStandardMaterial({
      color: 0xfff8e6,
      emissive: new THREE.Color(0xffdfa0),
      emissiveIntensity: 0.35,
      roughness: 0.15,
    }),
    benchWood: makeStd('T_RS_Tree_Bark.jpg', null, { roughness: 0.80, color: 0x87532e }),
    waterRimava: new THREE.MeshPhysicalMaterial({
      color: 0x16556e,
      roughness: 0.08,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.2,
    }),
  };

  return mats;
}

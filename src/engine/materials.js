import { lindenTexture } from './linden.js';
import { garageDoors } from './garageDoors.js';
import { installApartmentLights } from './apartmentLights.js';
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
  const sunU = mood.sunU ?? (((mood.azimuth % 360) + 360) % 360) / 360;
  const sunV = 0.5 - (mood.elevation / 180);
  const sx = sunU * w;
  const sy = sunV * h;
  const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, mood.isNight ? 36 : 130);
  sg.addColorStop(0.0, mood.sunGlowCore);
  sg.addColorStop(0.28, mood.sunGlowMid);
  sg.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 0, w, h);

  // Deterministic fluffy European cumulus clouds
  let seed = 2026;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // The blue-hour sky is still bright. Avoid oversized stars on the low-resolution dome.
  if (!mood.isNight) {
    for (let i = 0; i < (mood.cloudCount ?? 42); i++) {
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
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(2350, 32, 20), skyDomeMat);
  skyDome.renderOrder = -10;
  scene.add(skyDome);

  const hemi = new THREE.HemisphereLight(0xb8dcff, 0x455234, 0.48);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff0d4, 2.95);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 360;
  const d = 115;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.00032;
  sun.shadow.normalBias = 0.028;
  scene.add(sun);
  scene.add(sun.target);

  const fog = new THREE.FogExp2(0xc4ddf4, 0.00038);
  scene.fog = fog;

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const skyLoader = new THREE.TextureLoader();
  let envRT = null;
  let curSkyTex = null;
  let photoSkyTex = null;
  const sunDir = new THREE.Vector3();

  const MOODS = [
    {
      name: 'Slnečný deň',
      clock: '15:30',
      elevation: 31,
      azimuth: 42,
      skyZenith: '#1d5da6',
      skyMid: '#4e93dc',
      skyHorizon: '#bad9f4',
      groundHorizon: '#798c67',
      groundBottom: '#354229',
      sunGlowCore: 'rgba(255,252,235,0.95)',
      sunGlowMid: 'rgba(255,244,210,0.34)',
      cloudTop: 'rgba(255,255,255,0.88)',
      cloudMid: 'rgba(232,240,250,0.52)',
      sunColor: 0xffe8c0,
      sunIntensity: 3.10,
      hemiSky: 0x9eceff,
      hemiGround: 0x454e36,
      hemiIntensity: 0.44,
      fogColor: 0xc2dbf2,
      fogDensity: 0.00034,
      envIntensity: 0.92,
      exposure: 0.98,
      usePhotoSky: true,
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
      sunIntensity: 2.55,
      hemiSky: 0xf7b98c,
      hemiGround: 0x382c24,
      hemiIntensity: 0.46,
      fogColor: 0xdca57a,
      fogDensity: 0.00058,
      envIntensity: 0.55,
      exposure: 0.96,
      isNight: false,
    },
    {
      name: 'Večerná Rimavská Sobota',
      clock: '21:30',
      elevation: 18,
      azimuth: 140,
      skyZenith: '#102242',
      skyMid: '#224983',
      skyHorizon: '#5984ae',
      groundHorizon: '#101622',
      groundBottom: '#080b12',
      sunGlowCore: 'rgba(215,232,255,0.80)',
      sunGlowMid: 'rgba(130,170,235,0.22)',
      cloudTop: 'rgba(55,75,110,0.4)',
      cloudMid: 'rgba(30,45,70,0.2)',
      sunColor: 0x86a8e8,
      sunIntensity: 0.74,
      hemiSky: 0x93afe5,
      hemiGround: 0x536282,
      hemiIntensity: 1.08,
      fogColor: 0x294a71,
      fogDensity: 0.00095,
      envIntensity: 0.56,
      exposure: 1.08,
      isNight: true,
    },
  ];

  let moodIndex = 0;
  let current = MOODS[0];

  function applySkyAndEnv(tex) {
    skyDomeMat.map = tex;
    skyDomeMat.needsUpdate = true;
    try {
      const nextRT = pmrem.fromEquirectangular(tex);
      if (envRT) envRT.dispose();
      envRT = nextRT;
      scene.environment = envRT.texture;
    } catch {
      // Safe fallback
    }
  }

  function applyMood(idx) {
    moodIndex = ((idx % MOODS.length) + MOODS.length) % MOODS.length;
    return applyLighting(MOODS[moodIndex]);
  }

  function applyLighting(m) {
    current=m;

    const skyTex = makeSkyCloudEquirectTexture(m);
    if (curSkyTex) curSkyTex.dispose();
    curSkyTex = skyTex;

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

    if (m.usePhotoSky) {
      if (photoSkyTex) {
        applySkyAndEnv(photoSkyTex);
      } else {
        applySkyAndEnv(skyTex);
        skyLoader.load('/textures/T_HF_Sky_May_360.jpg?v=27', (loaded) => {
          loaded.colorSpace = THREE.SRGBColorSpace;
          loaded.mapping = THREE.EquirectangularReflectionMapping;
          photoSkyTex = loaded;
          if (current.usePhotoSky) {
            applySkyAndEnv(photoSkyTex);
          }
        });
      }
    } else {
      applySkyAndEnv(skyTex);
    }
    return m;
  }

  function updateAnchor(playerPos, dt) {
    const snap = 2.0;
    const sx = Math.round(playerPos.x / snap) * snap;
    const sz = Math.round(playerPos.z / snap) * snap;
    sun.target.position.set(sx, playerPos.y, sz);
    const sunElev = Math.max(current.live ? .026 : .24, sunDir.y);
    sun.position.set(sx + sunDir.x * 160, playerPos.y + sunElev * 160, sz + sunDir.z * 160);
    sun.target.updateMatrixWorld();

    skyDome.position.set(playerPos.x, 0, playerPos.z);
    if(current.live)skyDome.rotation.y=0;
    else skyDome.rotation.y += dt * 0.0018;
  }

  applyMood(0);
  return {
    applyMood,
    cycleMood: () => applyMood(moodIndex + 1),
    applyWeather: mood => mood ? applyLighting(mood) : applyMood(moodIndex),
    getMood: () => current,
    updateAnchor,
    sun,
  };
}

export function createMaterialLibrary(renderer) {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const loader = new THREE.TextureLoader();

  const loadTex = (file, isColor = true, repeatX = 1, repeatY = 1, mirrored = false) => {
    const t = loader.load(`/textures/${file}?v=27`);
    t.wrapS = mirrored ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
    t.wrapT = mirrored ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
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
    const mir = !!opts.mirrored;
    if (colorFile) cfg.map = loadTex(colorFile, true, opts.rx ?? 1, opts.ry ?? 1, mir);
    if (normalFile) {
      cfg.normalMap = loadTex(normalFile, false, opts.rx ?? 1, opts.ry ?? 1, mir);
      cfg.normalScale = new THREE.Vector2(opts.nScale ?? 0.75, opts.nScale ?? 0.75);
    }
    if (opts.envMapIntensity !== undefined) cfg.envMapIntensity = opts.envMapIntensity;
    if (opts.polygonOffset) {
      cfg.polygonOffset = true;
      cfg.polygonOffsetFactor = opts.polygonOffsetFactor ?? -1;
      cfg.polygonOffsetUnits = opts.polygonOffsetUnits ?? -1;
    }
    return new THREE.MeshStandardMaterial(cfg);
  };

  const branchTex = lindenTexture(maxAniso);
  branchTex.wrapS = THREE.ClampToEdgeWrapping;
  branchTex.wrapT = THREE.ClampToEdgeWrapping;

  const orthoTex = loadTex('RS_Orthophoto_2048.jpg', true, 1, 1);
  orthoTex.wrapS = THREE.ClampToEdgeWrapping;
  orthoTex.wrapT = THREE.ClampToEdgeWrapping;

  // Authentic Rimavská Sobota Hlavné námestie Paving Textures (directly matched to drone photo!)
  // 1) Perimeter street: dark-grey granite cobbles with crisp light-grey transverse stone bands every ~5m
  const makeStripedGraniteRoadTex = () => {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#5e646c';
    ctx.fillRect(0, 0, 512, 512);
    // Subtle granite cobble mosaic grain
    for (let y = 0; y < 512; y += 8) {
      const off = (y % 16 === 0) ? 0 : 8;
      for (let x = -8; x < 512; x += 16) {
        const v = 82 + (((x * 37 + y * 17) & 31) - 15);
        ctx.fillStyle = `rgb(${v},${v + 3},${v + 7})`;
        ctx.fillRect(x + off, y, 14, 6);
      }
    }
    // Iconic light-grey granite transverse bands crossing the street (exact Hlavné námestie signature!)
    for (const bandY of [64, 320]) {
      ctx.fillStyle = '#c5cbd2';
      ctx.fillRect(0, bandY, 512, 46);
      ctx.fillStyle = '#aeb5be';
      for (let x = 0; x < 512; x += 32) ctx.fillRect(x, bandY, 2, 46);
      ctx.fillStyle = '#737982';
      ctx.fillRect(0, bandY, 512, 3);
      ctx.fillRect(0, bandY + 43, 512, 3);
    }
    // Clean granite curb border strips on left & right edges
    ctx.fillStyle = '#bcc2ca';
    ctx.fillRect(0, 0, 18, 512);
    ctx.fillRect(494, 0, 18, 512);
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = maxAniso;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  // 2) Interior Hlavné námestie plaza: bright light-grey granite paving with clean geometric darker-grey squares!
  const makeHlavnePlazaTex = () => {
    const cv = document.createElement('canvas');
    cv.width = 512; cv.height = 512;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#c4c9cf';
    ctx.fillRect(0, 0, 512, 512);
    // Fine granite slab tile grid
    for (let y = 0; y < 512; y += 16) {
      for (let x = 0; x < 512; x += 16) {
        const v = 190 + (((x * 19 + y * 31) & 15) - 7);
        ctx.fillStyle = `rgb(${v},${v + 2},${v + 4})`;
        ctx.fillRect(x + 1, y + 1, 14, 14);
      }
    }
    // Subtle geometric darker granite frame pattern matching Hlavné námestie's real paving grid
    ctx.strokeStyle = 'rgba(116, 124, 134, 0.55)';
    ctx.lineWidth = 22;
    ctx.strokeRect(24, 24, 464, 464);
    ctx.lineWidth = 10;
    ctx.strokeRect(128, 128, 256, 256);
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = maxAniso;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const mats = {
    terrainOrtho: (() => {
      const detailColorTex = loadTex('T_HF_Grass_Meadow.jpg', true, 1, 1);
      const detailNormalTex = loadTex('T_HF_Grass_Meadow_N.jpg', false, 300, 300);
      const m = new THREE.MeshStandardMaterial({
        map: orthoTex,
        normalMap: detailNormalTex,
        normalScale: new THREE.Vector2(0.28, 0.28),
        roughness: 0.94,
        metalness: 0.0,
        color: 0xe2e8dc,
      });
      // Use chromaticity rather than absolute brightness to identify grass.
      // Shadowed roads and grey forecourts previously defaulted to green.
      m.onBeforeCompile = (shader) => {
        shader.uniforms.uDetailMap = { value: detailColorTex };
        shader.fragmentShader = 'uniform sampler2D uDetailMap;\n' +
          shader.fragmentShader.replace('#include <map_fragment>', `
          #include <map_fragment>
          vec4 ground = texture2D(uSurvey, vSurvey);
          vec3 surveyBase = mix(diffuseColor.rgb,ground.rgb,0.84 * ground.a);
          float groundLum = dot(surveyBase, vec3(0.299,0.587,0.114));
          float leaf = (surveyBase.g - dot(surveyBase.rb,vec2(.55,.45))) / (groundLum+.03);
          float vegetation = smoothstep(.015,.18,leaf);
          vec3 meadow = texture2D(uDetailMap, vMapUv * 540.0).rgb;
          vec3 turf = mix(surveyBase, meadow * 1.65, .64);
          vec3 stone = clamp(surveyBase,vec3(.11),vec3(.57));
          diffuseColor.rgb = mix(stone, turf, vegetation);
          `);
      };
      m.customProgramCacheKey = () => 'terrainOrthoDetailV5';
      return m;
    })(),
    parkingLot: (() => {
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = 512;
      const ctx = cv.getContext('2d');
      // Crisp interlocking-paver / asphalt Slovak municipal parking lot (Photo 7 Pošta + Kaufland/Lidl!)
      ctx.fillStyle = '#6c727a';
      ctx.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 8) {
        const off = (y % 16 === 0) ? 0 : 8;
        for (let x = -8; x < 512; x += 16) {
          const v = 104 + (((x * 29 + y * 13) & 15) - 7);
          ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
          ctx.fillRect(x + off, y, 14, 6);
        }
      }
      // Subtle painted white parking bay lines (2.5m bays)
      ctx.fillStyle = 'rgba(235,238,242,0.72)';
      for (let x = 0; x < 512; x += 128) {
        ctx.fillRect(x, 12, 6, 180);
        ctx.fillRect(x, 320, 6, 180);
      }
      ctx.fillRect(0, 192, 512, 5);
      ctx.fillRect(0, 315, 512, 5);
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = maxAniso; t.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({ map: t, normalMap: loadTex('T_HF_Asphalt_Road_N.jpg', false, 2, 2), normalScale: new THREE.Vector2(0.45, 0.45), roughness: 0.88, metalness: 0.02, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    })(),
    grass: makeStd('T_HF_Grass_Meadow.jpg', 'T_HF_Grass_Meadow_N.jpg', { roughness: 0.94, color: 0xdae8ca, nScale: 0.65 }),
    parkLawn: makeStd('T_HF_Grass_Meadow.jpg', 'T_HF_Grass_Meadow_N.jpg', { roughness: 0.92, color: 0xc8e0ae, nScale: 0.55 }),
    roadMarked: makeStd('T_RS_Road_Marked.jpg', 'T_HF_Asphalt_Road_N.jpg', { roughness: 0.80, color: 0xc2c8d0, nScale: 0.65, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    roadPlain: makeStd('T_HF_Asphalt_Road.jpg', 'T_HF_Asphalt_Road_N.jpg', { roughness: 0.84, color: 0xc2c6cc, nScale: 0.65, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    hlavneRoadGranite: makeStd('T_HF_Square_Granite.jpg', 'T_HF_Square_Granite_N.jpg', {
      roughness: 0.78,
      metalness: 0.05,
      color: 0x6c747e,
      rx: 1.5,
      ry: 1.5,
      nScale: 0.92,
      mirrored: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
    hlavnePlazaGranite: makeStd('T_HF_Square_Granite.jpg', 'T_HF_Square_Granite_N.jpg', {
      roughness: 0.72,
      metalness: 0.06,
      color: 0xbebcb4,
      rx: 1.8,
      ry: 1.8,
      nScale: 1.05,
      mirrored: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    sidewalk: makeStd('T_HF_Sidewalk_Paver.jpg', 'T_HF_Sidewalk_Paver_N.jpg', { roughness: 0.84, color: 0xcfd0d2, nScale: 0.74, mirrored: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    cobble: makeStd('T_HF_Square_Granite.jpg', 'T_HF_Square_Granite_N.jpg', { roughness: 0.76, color: 0xc0c2c6, nScale: 0.84, mirrored: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    cycleway: makeStd('T_HF_Asphalt_Road.jpg', 'T_HF_Asphalt_Road_N.jpg', { roughness: 0.78, color: 0xb54b3a, nScale: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    railBallast: makeStd('T_HF_Square_Granite.jpg', 'T_HF_Square_Granite_N.jpg', { roughness: 0.95, color: 0x625b54, nScale: 0.9, mirrored: true }),

    // Dedicated smooth Baroque Church Plaster — authentic Rimavská Sobota warm peach-cream & crisp white trim!
    churchPlaster: makeStd('T_HF_Plaster_Stucco.jpg', 'T_HF_Plaster_Stucco_N.jpg', { roughness: 0.82, color: 0xf4e4cb, nScale: 0.45 }),
    churchWhite: makeStd('T_HF_Plaster_Stucco.jpg', 'T_HF_Plaster_Stucco_N.jpg', { roughness: 0.78, color: 0xf6f4ee, nScale: 0.32 }),
    museumOchre: makeStd('T_HF_Plaster_Stucco.jpg', 'T_HF_Plaster_Stucco_N.jpg', { roughness: 0.82, color: 0xe6cb94, nScale: 0.48 }),
    modernTrav: makeStd('T_HF_Plinth_Stone.jpg', 'T_HF_Plinth_Stone_N.jpg', { roughness: 0.82, color: 0xd0ccc2, nScale: 0.45, mirrored: true }),
    stonePlinth: makeStd('T_HF_Plinth_Stone.jpg', 'T_HF_Plinth_Stone_N.jpg', { roughness: 0.88, color: 0xc2bcb0, nScale: 0.55, mirrored: true }),
    copperPatina: new THREE.MeshStandardMaterial({ color: 0x3b8672, roughness: 0.36, metalness: 0.55, envMapIntensity: 1.0 }),
    darkSpireMetal: new THREE.MeshStandardMaterial({ color: 0x1d2128, roughness: 0.34, metalness: 0.62, envMapIntensity: 1.1 }),
    burgundyRoof: new THREE.MeshStandardMaterial({ color: 0x8f2d38, roughness: 0.44, metalness: 0.25, envMapIntensity: 0.9 }),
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

    // Roofs (Higgsfield Cloud 2026 Photorealistic Slovak Clay & Slate Tile PBR Suite!)
    roofTerra: makeStd('T_HF_Roof_Terracotta.jpg', 'T_HF_Roof_Terracotta_N.jpg', { roughness: 0.72, color: 0xf4ece6, nScale: 0.90, mirrored: true }),
    roofChurchTerra: makeStd('T_HF_Roof_Terracotta.jpg', 'T_HF_Roof_Terracotta_N.jpg', { roughness: 0.68, color: 0xf8dcd0, nScale: 0.88, mirrored: true }),
    roofBrownTile: makeStd('T_HF_Roof_Terracotta.jpg', 'T_HF_Roof_Terracotta_N.jpg', { roughness: 0.76, color: 0x9e786a, nScale: 0.85, mirrored: true }),
    roofSlate: makeStd('T_HF_Roof_Slate.jpg', 'T_HF_Roof_Slate_N.jpg', { roughness: 0.66, color: 0xd6dce4, nScale: 0.85, mirrored: true }),
    roofBitumen: makeStd('T_HF_Asphalt_Road.jpg', 'T_HF_Asphalt_Road_N.jpg', { roughness: 0.90, color: 0x626872, nScale: 0.45 }),
    roofFlatWhite: makeStd('T_HF_Plaster_Stucco.jpg', 'T_HF_Plaster_Stucco_N.jpg', { roughness: 0.86, color: 0xdcdedf, nScale: 0.28 }),

    // 6 Authentic Rimavská Sobota / Gemer 2-Story Townhouse Facades (EACH with its OWN matching normal map!)
    hist1: makeStd('T_RS_Gemer_Yellow.jpg', 'T_RS_Gemer_Yellow_N.jpg', { roughness: 0.84, color: 0xffffff, nScale: 0.45 }),
    hist2: makeStd('T_RS_Gemer_Cream.jpg', 'T_RS_Gemer_Cream_N.jpg', { roughness: 0.84, color: 0xffffff, nScale: 0.45 }),
    hist3: makeStd('T_RS_Gemer_Sage.jpg', 'T_RS_Gemer_Sage_N.jpg', { roughness: 0.84, color: 0xffffff, nScale: 0.45 }),
    hist4: makeStd('T_RS_Gemer_Peach.jpg', 'T_RS_Gemer_Peach_N.jpg', { roughness: 0.84, color: 0xffffff, nScale: 0.45 }),
    hist5: makeStd('T_RS_Gemer_Sage.jpg', 'T_RS_Gemer_Sage_N.jpg', { roughness: 0.84, color: 0xf6dcd0, nScale: 0.45 }),
    histWhite: makeStd('T_RS_Gemer_Cream.jpg', 'T_RS_Gemer_Cream_N.jpg', { roughness: 0.82, color: 0xf4f6f8, nScale: 0.42 }),

    // 4-to-5 Story Renovated Slovak Činžiaky / Bytovky (dedicated balcony/loggia facade!)
    cinziakWhite: makeStd('T_RS_Cinziak.jpg', 'T_RS_Cinziak_N.jpg', { roughness: 0.82, color: 0xf6f7f9, nScale: 0.50 }),
    cinziakWarm: makeStd('T_RS_Cinziak.jpg', 'T_RS_Cinziak_N.jpg', { roughness: 0.82, color: 0xf7e4c4, nScale: 0.50 }),
    cinziakBlue: makeStd('T_RS_Cinziak.jpg', 'T_RS_Cinziak_N.jpg', { roughness: 0.82, color: 0xa4c2d4, nScale: 0.50 }),
    cinziakJanosikova: makeStd('T_RS_Cinziak.jpg', 'T_RS_Cinziak_N.jpg', { roughness: 0.82, color: 0xe4be92, nScale: 0.52 }),

    // Dedicated Google Street View 4/2024 Hero Facades for Hlavné námestie & Jánošíkova!
    ciernyOrolWall: (() => {
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = 512;
      const ctx = cv.getContext('2d');
      // Cool silver-grey neoclassical plaster (exact 19-20 Hlavné námestie Street View!)
      ctx.fillStyle = '#c5c7cb';
      ctx.fillRect(0, 0, 512, 260);
      ctx.fillStyle = '#b4b7bc';
      ctx.fillRect(0, 260, 512, 252);
      // Rusticated ashlar stone grooves on ground floor
      ctx.strokeStyle = 'rgba(92,96,104,0.38)';
      ctx.lineWidth = 2;
      for (let y = 276; y < 512; y += 22) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
      }
      // Crisp white horizontal belt cornice & top entablature
      ctx.fillStyle = '#e5e7ea';
      ctx.fillRect(0, 0, 512, 26);
      ctx.fillRect(0, 250, 512, 14);
      ctx.fillStyle = '#9aa0a8';
      ctx.fillRect(0, 26, 512, 4);
      ctx.fillRect(0, 264, 512, 4);
      // 4 tall arched mahogany-brown windows per repeat on BOTH floors!
      const drawArchWin = (cx, topY, w, h, hasPediment) => {
        const r = w * 0.5;
        // White molded archivolt frame
        ctx.fillStyle = '#e6e8ec';
        ctx.beginPath();
        ctx.arc(cx, topY + r, r + 9, Math.PI, 0);
        ctx.lineTo(cx + r + 9, topY + h + 8);
        ctx.lineTo(cx - r - 9, topY + h + 8);
        ctx.closePath();
        ctx.fill();
        if (hasPediment) {
          ctx.fillStyle = '#eceef2';
          ctx.fillRect(cx - r - 12, topY - 12, w + 24, 8);
        }
        // Dark mahogany wooden arched window frame
        ctx.fillStyle = '#5c2d18';
        ctx.beginPath();
        ctx.arc(cx, topY + r, r, Math.PI, 0);
        ctx.lineTo(cx + r, topY + h);
        ctx.lineTo(cx - r, topY + h);
        ctx.closePath();
        ctx.fill();
        // Reflective dark interior glass panes
        ctx.fillStyle = '#242e38';
        ctx.beginPath();
        ctx.arc(cx, topY + r, r - 5, Math.PI, 0);
        ctx.lineTo(cx + r - 5, topY + h - 5);
        ctx.lineTo(cx - r + 5, topY + h - 5);
        ctx.closePath();
        ctx.fill();
        // Mahogany mullions
        ctx.fillStyle = '#6c361c';
        ctx.fillRect(cx - 2.5, topY + 2, 5, h - 4);
        ctx.fillRect(cx - r + 3, topY + r + 6, w - 6, 4);
        ctx.fillRect(cx - r + 3, topY + h * 0.68, w - 6, 4);
      };
      for (const cx of [64, 192, 320, 448]) {
        drawArchWin(cx, 66, 56, 148, true);
        drawArchWin(cx, 310, 56, 152, false);
      }
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = maxAniso; t.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.80, metalness: 0.02 });
    })(),

    hekschovWall: (() => {
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = 512;
      const ctx = cv.getContext('2d');
      // Upper 2nd floor: warm butter-yellow (#ebd994)
      ctx.fillStyle = '#ebd994';
      ctx.fillRect(0, 0, 512, 268);
      // Crisp white neoclassical entablature & balustrade cornice
      ctx.fillStyle = '#f6f5ef';
      ctx.fillRect(0, 0, 512, 28);
      ctx.fillRect(0, 224, 512, 44);
      // Ground floor: cream-white + dark-brown plinth + vibrant Telekom Magenta fascia!
      ctx.fillStyle = '#ecebe5';
      ctx.fillRect(0, 268, 512, 244);
      ctx.fillStyle = '#5d3e34';
      ctx.fillRect(0, 480, 512, 32);
      // Telekom Magenta fascia band with crisp white "T · ·" logo!
      ctx.fillStyle = '#d8006c';
      ctx.fillRect(18, 282, 476, 42);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('T  ·  ·', 256, 312);
      // 3 large glazed ground-floor Telekom shopfront windows
      for (const sx of [42, 196, 350]) {
        ctx.fillStyle = '#384654';
        ctx.fillRect(sx, 344, 120, 134);
        ctx.fillStyle = '#94adc4';
        ctx.fillRect(sx + 6, 350, 108, 42);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.strokeRect(sx, 344, 120, 134);
      }
      // 4 crisp white fluted Corinthian columns on 2nd floor + 3 arched-pediment windows!
      for (const colX of [16, 174, 330, 484]) {
        ctx.fillStyle = '#f8f7f2';
        ctx.fillRect(colX - 14, 34, 28, 190);
        ctx.fillStyle = '#d6d2c4';
        ctx.fillRect(colX - 4, 42, 3, 174);
        ctx.fillRect(colX + 4, 42, 3, 174);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(colX - 20, 28, 40, 14);
      }
      for (const wx of [95, 252, 408]) {
        // Arched white pediment
        ctx.fillStyle = '#faf9f5';
        ctx.beginPath(); ctx.arc(wx, 72, 36, Math.PI, 0); ctx.fill();
        ctx.fillRect(wx - 36, 72, 72, 146);
        ctx.fillStyle = '#324252';
        ctx.fillRect(wx - 28, 82, 56, 128);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(wx - 2, 82, 4, 128);
        ctx.fillRect(wx - 28, 118, 56, 4);
      }
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = maxAniso; t.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.78 });
    })(),

    laCubanaWall: makeStd('T_Hero_LaCubana.jpg', null, { roughness: 0.78, color: 0xffffff }),
    heroHekschovFront: makeStd('T_Hero_Hekschov_Front.jpg', null, { roughness: 0.78, color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    heroHekschovSide: makeStd('T_Hero_Hekschov_Side.jpg', null, { roughness: 0.80, color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    heroHatvaniho2IMM: makeStd('T_Hero_Hatvaniho2_IMM.jpg', null, { roughness: 0.78, color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    heroHatvanihoMid: makeStd('T_Hero_Hatvaniho_Mid.jpg', null, { roughness: 0.78, color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    heroCiernyOrolFront: makeStd('T_Hero_CiernyOrol_Front.jpg', null, { roughness: 0.78, color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),

    postaWall: (() => {
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = 512;
      const ctx = cv.getContext('2d');
      // Exact Photo 7 (12 Jánošíkova): 3-story warm ochre-tan 1970s modernist concrete grid!
      ctx.fillStyle = '#cbb37c';
      ctx.fillRect(0, 0, 512, 512);
      // Horizontal floor spandrel bands + continuous ribbon windows
      for (const wy of [44, 178, 312]) {
        ctx.fillStyle = '#46525e';
        ctx.fillRect(0, wy, 512, 76);
        ctx.fillStyle = '#738596';
        for (let x = 6; x < 512; x += 64) {
          ctx.fillRect(x, wy + 5, 52, 66);
        }
      }
      // Subtle vertical concrete ribs
      ctx.fillStyle = '#b9a068';
      for (let x = 0; x < 512; x += 64) {
        ctx.fillRect(x - 3, 0, 6, 512);
      }
      // Ground-floor wide glazed shop/postal entrance
      ctx.fillStyle = '#2d3742';
      ctx.fillRect(24, 412, 464, 96);
      ctx.fillStyle = '#8aa0b2';
      for (let x = 34; x < 480; x += 76) ctx.fillRect(x, 420, 64, 82);
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = maxAniso; t.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.72, metalness: 0.10 });
    })(),

    slspStone: (() => {
      const cv = document.createElement('canvas');
      cv.width = 256; cv.height = 256;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#c8a68e';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = 'rgba(110,82,66,0.34)';
      ctx.lineWidth = 2;
      for (let y = 0; y < 256; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); }
      for (let x = 0; x < 256; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke(); }
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = maxAniso; t.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.76, metalness: 0.04 });
    })(),

    businessCenterWall: (() => {
      const cv = document.createElement('canvas');
      cv.width = 256; cv.height = 256;
      const ctx = cv.getContext('2d');
      // Exact Photo 4: light-grey plaster piers + dark-taupe vertical window bays!
      ctx.fillStyle = '#c8cacd';
      ctx.fillRect(0, 0, 256, 256);
      for (let x = 18; x < 256; x += 64) {
        ctx.fillStyle = '#7e766e';
        ctx.fillRect(x, 24, 40, 148);
        ctx.fillStyle = '#2d3742';
        ctx.fillRect(x + 4, 32, 32, 34);
        ctx.fillRect(x + 4, 86, 32, 74);
      }
      ctx.fillStyle = '#333e48';
      ctx.fillRect(14, 190, 228, 66);
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = maxAniso; t.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.72, metalness: 0.08 });
    })(),

    // Renovated Colorful Rimavská Sobota 10-12 Story Tower Paneláky (Sídlisko Západ / Rimava — bright sunlit pastel colors!)
    panelakA: makeStd('T_RS_Panelak_Facade.jpg', 'T_RS_Panelak_Facade_N.jpg', { roughness: 0.80, color: 0xf7f9fb, nScale: 0.50 }),
    panelakWarm: makeStd('T_RS_Panelak_Facade.jpg', 'T_RS_Panelak_Facade_N.jpg', { roughness: 0.78, color: 0xfbe7a6, nScale: 0.50 }),
    panelakSage: makeStd('T_RS_Panelak_Facade.jpg', 'T_RS_Panelak_Facade_N.jpg', { roughness: 0.78, color: 0xcbe2ef, nScale: 0.50 }),
    panelakPink: makeStd('T_RS_Panelak_Facade.jpg', 'T_RS_Panelak_Facade_N.jpg', { roughness: 0.78, color: 0xf6c4d6, nScale: 0.50 }),
    panelakOrange: makeStd('T_RS_Panelak_Facade.jpg', 'T_RS_Panelak_Facade_N.jpg', { roughness: 0.78, color: 0xf8d2a6, nScale: 0.50 }),

    // Per-Building Real April 2024 Google Street View Colored PBR Facades (vertexColors: true, ZERO extra draw calls!)
    svHistoric: (() => {
      const m = makeStd('T_RS_Gemer_Cream.jpg', 'T_RS_Gemer_Cream_N.jpg', { roughness: 0.84, color: 0xffffff, nScale: 0.45 });
      m.vertexColors = true;
      return m;
    })(),
    svCinziak: (() => {
      // Bright sunlit high-key Slovak renovated činžiak/bytovka base (clean white plaster + PVC frames + glass loggias!)
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = 512;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#f2f3f4';
      ctx.fillRect(0, 0, 512, 512);
      // Subtle insulated facade horizontal floor bands
      ctx.fillStyle = '#e6e8eb';
      for (let y = 0; y < 512; y += 128) ctx.fillRect(0, y, 512, 16);
      // Crisp vertical thermal-panel seam accents
      ctx.fillStyle = '#dfe3e8';
      ctx.fillRect(240, 0, 32, 512);
      // 4 floors x 4 bays of realistic Slovak white PVC windows & recessed balcony loggias
      for (let row = 0; row < 4; row++) {
        const wy = row * 128 + 26;
        for (let col = 0; col < 4; col++) {
          const wx = col * 128 + 18;
          const isLoggia = (col === 1 || col === 2);
          if (isLoggia) {
            // Recessed shaded loggia with crisp white railing & glass doors
            ctx.fillStyle = '#c4cbd4';
            ctx.fillRect(wx - 4, wy - 4, 100, 96);
            ctx.fillStyle = '#334658';
            ctx.fillRect(wx + 6, wy + 2, 80, 56);
            ctx.fillStyle = '#7ea0be';
            ctx.fillRect(wx + 10, wy + 6, 32, 46);
            ctx.fillRect(wx + 48, wy + 6, 32, 46);
            // Crisp white balcony railing panel
            ctx.fillStyle = '#f6f7f8';
            ctx.fillRect(wx - 4, wy + 54, 100, 38);
            ctx.strokeStyle = '#9aa4b0';
            ctx.lineWidth = 3;
            ctx.strokeRect(wx - 4, wy + 54, 100, 38);
          } else {
            // Double white PVC apartment window with reflective blue-grey panes
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(wx, wy, 92, 62);
            ctx.fillStyle = '#394f64';
            ctx.fillRect(wx + 5, wy + 5, 38, 52);
            ctx.fillRect(wx + 49, wy + 5, 38, 52);
            ctx.fillStyle = '#7fa2bf';
            ctx.fillRect(wx + 7, wy + 7, 34, 20);
            ctx.fillRect(wx + 51, wy + 7, 34, 20);
            ctx.fillStyle = '#cfd5dc';
            ctx.fillRect(wx - 3, wy + 62, 98, 5);
          }
        }
      }
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = maxAniso; t.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.78, metalness: 0.04, color: 0xffffff });
      m.vertexColors = true;
      return m;
    })(),
    svPanelak: (() => {
      // Bright sunlit high-key 12-story Slovak Vežiak / Panelák (Sídlisko Západ / Malohontská authentic white+colored accent loggias!)
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = 512;
      const ctx = cv.getContext('2d');
      // Crisp bright white base walls + subtle vertical colored accent pilasters (tinted by real SV color!)
      ctx.fillStyle = '#f4f5f6';
      ctx.fillRect(0, 0, 512, 512);
      ctx.fillStyle = '#dfe5ea';
      ctx.fillRect(0, 0, 36, 512);
      ctx.fillRect(476, 0, 36, 512);
      for (let row = 0; row < 5; row++) {
        const wy = row * 102 + 16;
        // Concrete floor slab shadow line
        ctx.fillStyle = '#d4dae0';
        ctx.fillRect(0, row * 102, 512, 8);
        // Wide central loggia bay + flanking double PVC windows (exact bld_1205.jpg silhouette!)
        for (const wx of [48, 368]) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(wx, wy + 6, 94, 54);
          ctx.fillStyle = '#364d63';
          ctx.fillRect(wx + 5, wy + 11, 39, 44);
          ctx.fillRect(wx + 50, wy + 11, 39, 44);
          ctx.fillStyle = '#89acc8';
          ctx.fillRect(wx + 7, wy + 13, 35, 16);
          ctx.fillRect(wx + 52, wy + 13, 35, 16);
        }
        // Central continuous balcony loggia (x=156..356)
        ctx.fillStyle = '#bac3cd';
        ctx.fillRect(156, wy, 200, 82);
        ctx.fillStyle = '#314456';
        for (let bx = 166; bx < 346; bx += 46) {
          ctx.fillRect(bx, wy + 6, 38, 42);
          ctx.fillStyle = '#7fa2bf';
          ctx.fillRect(bx + 3, wy + 9, 32, 16);
          ctx.fillStyle = '#314456';
        }
        // Crisp dark-tinted glass + white balcony balustrade
        ctx.fillStyle = '#eef1f4';
        ctx.fillRect(156, wy + 46, 200, 34);
        ctx.fillStyle = '#475569';
        for (let bx = 160; bx < 352; bx += 48) ctx.fillRect(bx, wy + 50, 42, 24);
      }
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = maxAniso; t.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.78, metalness: 0.05, color: 0xffffff });
      m.vertexColors = true;
      return m;
    })(),
    svHouse: (() => {
      const m = makeStd('T_RS_FamilyHouse.jpg', 'T_RS_FamilyHouse_N.jpg', { roughness: 0.85, color: 0xffffff, nScale: 0.42 });
      m.vertexColors = true;
      return m;
    })(),
    svCommercial: (() => {
      // Clean sunlit Slovak 1-2 story modern commercial/service plaster + anthracite glazed shopfront!
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = 512;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#f3f2ee';
      ctx.fillRect(0, 0, 512, 512);
      // Top anthracite fascia trim & subtle plaster horizontal reveal
      ctx.fillStyle = '#38404a';
      ctx.fillRect(0, 0, 512, 26);
      ctx.fillStyle = '#e4e2dc';
      ctx.fillRect(0, 244, 512, 10);
      // Upper-level clean office windows (for 2-story commercial buildings)
      for (const wx of [44, 196, 352]) {
        ctx.fillStyle = '#d8d6cf';
        ctx.fillRect(wx - 4, 68, 118, 128);
        ctx.fillStyle = '#2d3744';
        ctx.fillRect(wx, 72, 110, 120);
        ctx.fillStyle = '#435366';
        ctx.fillRect(wx + 6, 78, 46, 108);
        ctx.fillRect(wx + 58, 78, 46, 108);
      }
      // Ground-level modern shopfront windows & glazed entrance door
      for (const sx of [36, 332]) {
        ctx.fillStyle = '#2b323b';
        ctx.fillRect(sx, 286, 144, 178);
        ctx.fillStyle = '#46586c';
        ctx.fillRect(sx + 7, 294, 62, 162);
        ctx.fillRect(sx + 75, 294, 62, 162);
      }
      // Central glass shop entrance door
      ctx.fillStyle = '#262d36';
      ctx.fillRect(208, 286, 96, 218);
      ctx.fillStyle = '#4d6178';
      ctx.fillRect(216, 296, 36, 198);
      ctx.fillRect(260, 296, 36, 198);
      // Stone plinth band
      ctx.fillStyle = '#8b8882';
      ctx.fillRect(0, 488, 512, 24);
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = maxAniso; t.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.76, metalness: 0.04, color: 0xffffff });
      m.vertexColors = true;
      return m;
    })(),
    // Photorealistic 3D LoD3 Architectural PBR Suite (Higgsfield Cloud Seedream 5.0 Pro + 2026 Rimavská Sobota 3D Scan!)
    plasterClean: (() => {
      const m = makeStd('T_HF_Plaster_Stucco.jpg', 'T_HF_Plaster_Stucco_N.jpg', { roughness: 0.85, color: 0xffffff, nScale: 0.52 });
      m.vertexColors = true;
      return m;
    })(),
    trimWhite: makeStd('T_HF_Plaster_Stucco.jpg', 'T_HF_Plaster_Stucco_N.jpg', { roughness: 0.76, color: 0xf7f5ee, nScale: 0.25 }),
    plinthArch: makeStd('T_HF_Plinth_Stone.jpg', 'T_HF_Plinth_Stone_N.jpg', { roughness: 0.88, color: 0xc8c3ba, nScale: 0.72, mirrored: true }),
    winFrameDark: new THREE.MeshStandardMaterial({ color: 0x2c2019, roughness: 0.50, metalness: 0.10 }),
    winGlassArch: (() => {
      const t = loadTex('T_HF_Window_Historic.jpg', true, 1, 1);
      t.wrapS = THREE.ClampToEdgeWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      return new THREE.MeshPhysicalMaterial({
        map: t,
        color: 0xffffff,
        emissive: new THREE.Color(0x282018),
        emissiveMap: t,
        emissiveIntensity: 0.18,
        roughness: 0.12,
        metalness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.45,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
    })(),
    winGlassModern: (() => {
      const t = loadTex('T_HF_Window_Modern.jpg', true, 1, 1);
      t.wrapS = THREE.ClampToEdgeWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      return new THREE.MeshPhysicalMaterial({
        map: t,
        color: 0xffffff,
        emissive: new THREE.Color(0x162230),
        emissiveMap: t,
        emissiveIntensity: 0.14,
        roughness: 0.10,
        metalness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.55,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
    })(),
    shopGlassWarm: (() => {
      const t = loadTex('T_HF_Shopfront_Interior.jpg', true, 1, 1);
      t.wrapS = THREE.ClampToEdgeWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      return new THREE.MeshPhysicalMaterial({
        map: t,
        color: 0xffffff,
        emissive: new THREE.Color(0xffe0b0),
        emissiveMap: t,
        emissiveIntensity: 0.28,
        roughness: 0.10,
        metalness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.5,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
    })(),
    shopDoorArch: (() => {
      const t = loadTex('T_HF_ShopDoor_Historic.jpg', true, 1, 1);
      t.wrapS = THREE.ClampToEdgeWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      return new THREE.MeshPhysicalMaterial({
        map: t,
        color: 0xffffff,
        emissive: new THREE.Color(0xffdda8),
        emissiveMap: t,
        emissiveIntensity: 0.22,
        roughness: 0.18,
        metalness: 0.12,
        clearcoat: 0.85,
        clearcoatRoughness: 0.10,
        envMapIntensity: 1.35,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
    })(),
    winGlassArchB: (() => {
      const t = loadTex('T_HF_Window_Historic_B.jpg', true, 1, 1);
      t.wrapS = THREE.ClampToEdgeWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      return new THREE.MeshPhysicalMaterial({
        map: t,
        color: 0xffffff,
        emissive: new THREE.Color(0x182430),
        emissiveMap: t,
        emissiveIntensity: 0.16,
        roughness: 0.10,
        metalness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        envMapIntensity: 1.55,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
    })(),
    shopGlassBoutique: (() => {
      const t = loadTex('T_HF_Shopfront_Boutique.jpg', true, 1, 1);
      t.wrapS = THREE.ClampToEdgeWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      return new THREE.MeshPhysicalMaterial({
        map: t,
        color: 0xffffff,
        emissive: new THREE.Color(0xfff0d8),
        emissiveMap: t,
        emissiveIntensity: 0.24,
        roughness: 0.09,
        metalness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.55,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
    })(),
    shopGlassBookshop: (() => {
      const t = loadTex('T_HF_Shopfront_Bookshop.jpg', true, 1, 1);
      t.wrapS = THREE.ClampToEdgeWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      return new THREE.MeshPhysicalMaterial({
        map: t,
        color: 0xffffff,
        emissive: new THREE.Color(0xffdba8),
        emissiveMap: t,
        emissiveIntensity: 0.26,
        roughness: 0.11,
        metalness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.07,
        envMapIntensity: 1.45,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
    })(),
    balconyIron: new THREE.MeshStandardMaterial({ color: 0x1e2229, roughness: 0.42, metalness: 0.72 }),
    roofSoffit: new THREE.MeshStandardMaterial({ color: 0xd9d3c7, roughness: 0.88, metalness: 0.0 }),

    // Suburban Slovak Rodinné Domy (clean dedicated 1-2 story family house facade — NEVER downtown palaces!)
    familyCream: makeStd('T_RS_FamilyHouse.jpg', 'T_RS_FamilyHouse_N.jpg', { roughness: 0.85, color: 0xffffff, nScale: 0.42 }),
    familyPeach: makeStd('T_RS_FamilyHouse.jpg', 'T_RS_FamilyHouse_N.jpg', { roughness: 0.85, color: 0xf8e2d0, nScale: 0.42 }),
    familyWarm: makeStd('T_RS_FamilyHouse.jpg', 'T_RS_FamilyHouse_N.jpg', { roughness: 0.85, color: 0xf6ecc8, nScale: 0.42 }),
    familyGrey: makeStd('T_RS_FamilyHouse.jpg', 'T_RS_FamilyHouse_N.jpg', { roughness: 0.85, color: 0xe6eaee, nScale: 0.42 }),
    houseA: makeStd('T_RS_FamilyHouse.jpg', 'T_RS_FamilyHouse_N.jpg', { roughness: 0.86, color: 0xf4f0e8, nScale: 0.40 }),
    houseB: makeStd('T_RS_FamilyHouse.jpg', 'T_RS_FamilyHouse_N.jpg', { roughness: 0.86, color: 0xeee5d8, nScale: 0.40 }),

    // Commercial, Modern Offices, Supermarkets, Garages, Fences & Industrial
    commercial: makeStd('T_RS_Gemer_Cream.jpg', 'T_RS_Gemer_Cream_N.jpg', { roughness: 0.78, metalness: 0.04, color: 0xedeae2, nScale: 0.35 }),
    commercialWhite: makeStd('T_RS_Gemer_Cream.jpg', 'T_RS_Gemer_Cream_N.jpg', { roughness: 0.76, metalness: 0.04, color: 0xf6f7f8, nScale: 0.30 }),
    concreteFence: (() => {
      // Authentic Slovak prefab grey concrete panel fence (Školská / industrial yards!)
      const cv = document.createElement('canvas');
      cv.width = 256; cv.height = 128;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#9ea3a8';
      ctx.fillRect(0, 0, 256, 128);
      for (let y = 6; y < 126; y += 30) {
        ctx.fillStyle = '#8b9096';
        ctx.fillRect(8, y, 240, 4);
        ctx.fillStyle = '#aeb3b8';
        ctx.fillRect(14, y + 6, 228, 18);
      }
      // Vertical concrete H-posts
      ctx.fillStyle = '#7e8389';
      ctx.fillRect(0, 0, 12, 128);
      ctx.fillRect(244, 0, 12, 128);
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
      t.anisotropy = maxAniso; t.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.90, side: THREE.DoubleSide });
    })(),
    houseFence: (() => {
      // Neat Slovak suburban house fence (warm rendered stone plinth + dark anthracite metal slats)
      const cv = document.createElement('canvas');
      cv.width = 256; cv.height = 128;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#dcd6ca';
      ctx.fillRect(0, 74, 256, 54);
      ctx.fillStyle = '#c8c0b2';
      ctx.fillRect(0, 70, 256, 6);
      // Brick/plaster pillars
      ctx.fillStyle = '#dfd9ce';
      ctx.fillRect(0, 6, 24, 122);
      ctx.fillRect(232, 6, 24, 122);
      // Horizontal anthracite metal fence slats
      ctx.fillStyle = '#2d333b';
      for (let y = 14; y <= 60; y += 11) {
        ctx.fillRect(24, y, 208, 7);
      }
      ctx.fillStyle = '#47505c';
      for (let y = 21; y <= 58; y += 11) {
        ctx.fillRect(24, y, 208, 4);
      }
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
      t.anisotropy = maxAniso; t.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.78, side: THREE.DoubleSide });
    })(),
    commercialRetail: makeStd('T_RS_Commercial_Facade.jpg', null, { roughness: 0.54, metalness: 0.10, color: 0xdc7870 }),
    retailKaufland: makeStd('T_RS_Commercial_Facade.jpg', null, { roughness: 0.52, metalness: 0.08, color: 0xdf5850 }),
    retailLidl: makeStd('T_RS_Commercial_Facade.jpg', null, { roughness: 0.52, metalness: 0.08, color: 0xe8ecf2 }),
    retailBilla: makeStd('T_RS_Commercial_Facade.jpg', null, { roughness: 0.52, metalness: 0.08, color: 0xf4d858 }),
    retailTesco: makeStd('T_RS_Commercial_Facade.jpg', null, { roughness: 0.52, metalness: 0.08, color: 0xdce4f0 }),
    glassOffice: makeStd('T_RS_Commercial_Facade.jpg', null, { roughness: 0.24, metalness: 0.32, color: 0xb6cad8, envMapIntensity: 1.2 }),
    glassCurtain: new THREE.MeshPhysicalMaterial({
      color: 0xa4cde2,
      roughness: 0.05,
      metalness: 0.28,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.56,
      envMapIntensity: 2.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    anthraciteMetal: new THREE.MeshStandardMaterial({ color: 0x2a2f38, roughness: 0.36, metalness: 0.68, envMapIntensity: 1.2 }),
    pavilionRoof: new THREE.MeshStandardMaterial({ color: 0xe8edf2, roughness: 0.38, metalness: 0.32, envMapIntensity: 1.2 }),
    telekomMagenta: new THREE.MeshStandardMaterial({ color: 0xd8006c, roughness: 0.42, metalness: 0.05 }),
    cafeGreenAwning: new THREE.MeshStandardMaterial({ color: 0x266b46, roughness: 0.72, metalness: 0.04 }),
    warmInteriorGlow: new THREE.MeshStandardMaterial({
      color: 0xfaf0d8,
      emissive: new THREE.Color(0xffdfa6),
      emissiveIntensity: 0.62,
      roughness: 0.65,
    }),
    garageWall: (() => {
      const cv = document.createElement('canvas');
      cv.width = 256; cv.height = 256;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#d4d1c9';
      ctx.fillRect(0, 0, 256, 256);
      // One sectional steel gate per 3D panel. Frames and handles are geometry.
      for (let i=0;i<6;i++) {
        const y=i*256/6, g=ctx.createLinearGradient(0,y,0,y+256/6);
        for (const [at,c] of [[0,'#444a4f'],[.045,'#b3b7b9'],[.14,'#939b9f'],[.86,'#858d92'],[.95,'#6a7278'],[1,'#363e42']]) g.addColorStop(at,c);
        ctx.fillStyle=g;ctx.fillRect(0,y,256,44);
      }
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = maxAniso;
      t.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.86, metalness: 0.08 });
    })(),
    industrialWall: (() => {
      const cv = document.createElement('canvas');
      cv.width = 256; cv.height = 256;
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#bcc3ca';
      ctx.fillRect(0, 0, 256, 256);
      // Subtle vertical corrugated metal warehouse panels + high clerestory window strip
      for (let x = 0; x < 256; x += 8) {
        ctx.fillStyle = x % 16 === 0 ? '#aeb6be' : '#c6cdd4';
        ctx.fillRect(x, 0, 4, 256);
      }
      ctx.fillStyle = '#475569';
      ctx.fillRect(0, 42, 256, 36);
      ctx.fillStyle = '#94a3b8';
      for (let x = 0; x < 256; x += 32) ctx.fillRect(x, 42, 3, 36);
      const t = new THREE.CanvasTexture(cv);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = maxAniso;
      t.colorSpace = THREE.SRGBColorSpace;
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.62, metalness: 0.28 });
    })(),

    // Photorealistic Alpha-Cutout Sunlit Linden Tree Foliage & Bark!
    treeBark: makeStd('T_RS_Tree_Bark.jpg', null, { roughness: 0.94, color: 0xa4927e }),
    treeLeafCard: new THREE.MeshStandardMaterial({
      map: branchTex,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.72,
      metalness: 0.0,
      color: 0xffffff,
      emissive: new THREE.Color(0x1d2512),
      emissiveIntensity: 0.15,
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

  // The survey raster covers 4096 metres. Unobserved cells are transparent.
  const survey = loadTex('rs-ground.webp', true, 1, 1);
  const forecourt = loadTex('rs-ground-2795.webp', true, 1, 1);
  forecourt.wrapS = forecourt.wrapT = THREE.ClampToEdgeWrapping;
  survey.wrapS = survey.wrapT = THREE.ClampToEdgeWrapping;
  for (const key of ['terrainOrtho','parkingLot','roadPlain','roadMarked','hlavnePlazaGranite','hlavneRoadGranite','cobble','sidewalk']) {
    const mat = mats[key];
    if (!mat) continue;
    const compile = mat.onBeforeCompile.bind(mat);
    const program = mat.customProgramCacheKey();
    mat.customProgramCacheKey = () => program + '-survey-v2';
    mat.onBeforeCompile = (shader, renderer) => {
      compile(shader, renderer);
      shader.uniforms.uSurvey = { value: survey };
      shader.uniforms.uForecourt = { value: forecourt };
      shader.uniforms.uAsphalt = { value: mats.roadPlain.map };
      shader.uniforms.uPaver = { value: mats.sidewalk.map };
      shader.vertexShader = 'varying vec2 vSurvey;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', `#include <begin_vertex>
        vSurvey = vec2(0.5) + (modelMatrix * vec4(position,1.)).xz * vec2(1.,-1.) / 4096.;`);
      const surface = key === 'terrainOrtho' ? `
        vec3 asphalt = texture2D(uAsphalt, worldXZ * vec2(.37,-.37)).rgb;
        diffuseColor.rgb *= mix(.42 + 3.45 * asphalt,vec3(1.),vegetation);`
        : `vec4 measured = texture2D(uSurvey, vSurvey);
           float weight = measured.a * .44;
           // Preserve road markings and the local stone/asphalt detail.
           diffuseColor.rgb = mix(diffuseColor.rgb, measured.rgb, weight)
             * (1.0 - .10 * weight);`;
      shader.fragmentShader = `
        varying vec2 vSurvey;
        uniform sampler2D uSurvey, uForecourt, uAsphalt, uPaver;
        ` + shader.fragmentShader.replace('#include <color_fragment>', `
          vec2 worldXZ = (vSurvey - .5) * vec2(4096., -4096.);
          ${surface}
          // Project local markings across both the DEM and overlay meshes.
          vec2 localXZ = mat2(.87245144,-.48870081,.48870081,.87245144)
                         * (worldXZ - vec2(46.,304.3));
          vec2 foreUV = localXZ / vec2(150.,-75.) + vec2(.5,0.);
          vec4 court = texture2D(uForecourt,foreUV);
          float paving = texture2D(uPaver, localXZ * vec2(.415,-.415)).g;
          float grain = clamp(.35 + 1.43 * paving, .53, 1.24);
          diffuseColor.rgb = mix(diffuseColor.rgb,court.rgb * grain,court.a);
          #include <color_fragment>`);
    };
  }
  const panel=document.createElement('canvas');
  panel.width=512;
  panel.height=32;
  const ctx=panel.getContext('2d');
  for(let x=0;x<512;x+=16){
    const rib=ctx.createLinearGradient(x,0,x+16,0);
    for(const [a,c] of [[0,'#999896'],[.11,'#e6e3de'],[.62,'#dad8d3'],[.75,'#a4a4a0'],[1,'#a3a39d']])
      rib.addColorStop(a,c);
    ctx.fillStyle=rib;
    ctx.fillRect(x,0,16,32);
  }
  const sheet=new THREE.CanvasTexture(panel);
  sheet.colorSpace=THREE.SRGBColorSpace;
  sheet.anisotropy=maxAniso;
  mats.balconyPanel=new THREE.MeshStandardMaterial({map:sheet,roughness:.58,metalness:.18});
  mats.balconyPanelDark=new THREE.MeshStandardMaterial({map:sheet,color:0x81796f,roughness:.65,metalness:.19});
  mats.balconyLeaf=new THREE.MeshStandardMaterial({color:0x446032,roughness:.92});
  mats.balconyClay=new THREE.MeshStandardMaterial({color:0xa84b32,roughness:.84});
  garageDoors(maxAniso).forEach((mat,i)=>{mats['gateSteel'+i]=mat;});
  installApartmentLights(mats.winGlassModern);
  return mats;
}

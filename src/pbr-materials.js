import * as THREE from 'three';

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCanvasTex(w, h, drawFn, repeatX = 1, repeatY = 1, isSRGB = true) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  drawFn(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Crisp sunlit Slovak architectural facades + realistic asphalt + sky dome
export function createPBRMaterials() {
  // 1. REALISTIC SLOVAK ASPHALT (Double-white centerlines for major roads, dashed for local)
  function createRoadTex(kind) {
    return makeCanvasTex(512, 512, (ctx, W, H) => {
      const rand = seededRand(kind === 'major' ? 111 : 222);
      // Realistic sunlit medium-grey Slovak asphalt
      ctx.fillStyle = kind === 'major' ? '#565a60' : '#61656b';
      ctx.fillRect(0, 0, W, H);

      // Fine mineral aggregate noise
      for (let i = 0; i < 6500; i++) {
        const v = rand() > 0.5 ? 255 : 0;
        ctx.fillStyle = `rgba(${v},${v},${v},${0.045 * rand()})`;
        ctx.fillRect(rand() * W, rand() * H, 1 + rand() * 2.5, 1 + rand() * 2.5);
      }

      // Subtle dark tar cracks (authentic Slovak street look like Humenné Simulator!)
      ctx.strokeStyle = 'rgba(28,30,34,0.34)';
      ctx.lineWidth = 1.6;
      for (let c = 0; c < 6; c++) {
        let cx = rand() * W, cy = rand() * H;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        for (let s = 0; s < 6; s++) {
          cx += (rand() - 0.5) * 65;
          cy += (rand() - 0.2) * 55;
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }

      // Subtle darker tire-track wear in each lane
      ctx.fillStyle = 'rgba(20,22,26,0.11)';
      ctx.fillRect(W * 0.16, 0, W * 0.17, H);
      ctx.fillRect(W * 0.67, 0, W * 0.17, H);

      // Crisp white edge lines
      ctx.fillStyle = 'rgba(244,246,248,0.88)';
      ctx.fillRect(14, 0, 10, H);
      ctx.fillRect(W - 24, 0, 10, H);

      if (kind === 'major') {
        // Double solid white centerline (like Slovak 4-lane / primary avenues!)
        ctx.fillStyle = 'rgba(248,250,252,0.92)';
        ctx.fillRect(W * 0.5 - 12, 0, 8, H);
        ctx.fillRect(W * 0.5 + 4, 0, 8, H);
      } else if (kind === 'medium') {
        // Dashed crisp white centerline
        ctx.fillStyle = 'rgba(245,248,250,0.88)';
        for (let y = 24; y < H; y += 128) {
          ctx.fillRect(W * 0.5 - 5, y, 10, 68);
        }
      }
    });
  }

  const majorRoadMat = new THREE.MeshStandardMaterial({
    map: createRoadTex('major'),
    roughness: 0.78,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const localRoadMat = new THREE.MeshStandardMaterial({
    map: createRoadTex('medium'),
    roughness: 0.82,
    metalness: 0.03,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  const serviceRoadMat = new THREE.MeshStandardMaterial({
    map: createRoadTex('service'),
    roughness: 0.85,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });

  // Cycleway (Projektové dokumentácie — Nové cyklotrasy RS)
  const cycleTex = makeCanvasTex(256, 256, (ctx, W, H) => {
    ctx.fillStyle = '#2d7d6e';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(10, 0, 6, H);
    ctx.fillRect(W - 16, 0, 6, H);
    for (let y = 16; y < H; y += 64) ctx.fillRect(W * 0.5 - 3, y, 6, 30);
  });
  const cyclewayMat = new THREE.MeshStandardMaterial({
    map: cycleTex,
    roughness: 0.72,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  // Railway tracks
  const railTex = makeCanvasTex(256, 256, (ctx, W, H) => {
    ctx.fillStyle = '#7c756c';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#4c3b2c';
    for (let y = 8; y < H; y += 26) ctx.fillRect(28, y, W - 56, 10);
    ctx.fillStyle = '#b9c4cf';
    ctx.fillRect(68, 0, 10, H);
    ctx.fillRect(W - 78, 0, 10, H);
  });
  const railwayMat = new THREE.MeshStandardMaterial({ map: railTex, roughness: 0.88, polygonOffset: true, polygonOffsetFactor: -1 });

  // 2. ARCHITECTURAL FACADE MATERIALS (Crisp clean daylight plaster + sharp dark windows!)
  function createFacadeMat(style) {
    const rand = seededRand(style.seed);
    const albedo = makeCanvasTex(512, 512, (ctx, W, H) => {
      ctx.fillStyle = style.wall;
      ctx.fillRect(0, 0, W, H);

      // Subtle plaster grain
      for (let i = 0; i < 1800; i++) {
        const v = rand() > 0.5 ? 255 : 0;
        ctx.fillStyle = `rgba(${v},${v},${v},${0.025 * rand()})`;
        ctx.fillRect(rand() * W, rand() * H, 3, 3);
      }

      if (style.panelGrid) {
        ctx.strokeStyle = 'rgba(0,0,0,0.09)';
        ctx.lineWidth = 2;
        for (let y = 0; y <= H; y += 64) {
          ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
        }
        for (let x = 0; x <= W; x += 64) {
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
        }
      }

      if (style.accentBand) {
        ctx.fillStyle = style.accentBand;
        ctx.fillRect(0, 0, W, 22);
      }

      const rows = style.rows;
      const cols = style.cols;
      const rowH = H / rows;
      const colW = W / cols;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const padX = colW * style.winPadX;
          const padY = rowH * style.winPadY;
          const wx = c * colW + padX;
          const wy = r * rowH + padY;
          const ww = colW - padX * 2;
          const wh = rowH - padY * 2;

          // Subtle window reveal shadow
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);

          // Crisp dark reflective architectural glass (matches Humenné Simulator look!)
          const g = ctx.createLinearGradient(wx, wy, wx, wy + wh);
          g.addColorStop(0, '#161d28');
          g.addColorStop(0.55, '#243244');
          g.addColorStop(1, '#121822');
          ctx.fillStyle = g;
          ctx.fillRect(wx, wy, ww, wh);

          // Window frame / sill
          ctx.fillStyle = style.frame;
          ctx.fillRect(wx - 3, wy + wh, ww + 6, 4);
          if (style.mullion) {
            ctx.fillRect(wx + ww * 0.5 - 1, wy, 2, wh);
          }
        }
      }
    });

    const emissive = makeCanvasTex(512, 512, (ctx, W, H) => {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, W, H);
      const r2 = seededRand(style.seed + 77);
      const rowH = H / style.rows;
      const colW = W / style.cols;
      for (let r = 0; r < style.rows; r++) {
        for (let c = 0; c < style.cols; c++) {
          if (r2() > 0.48) continue;
          const padX = colW * style.winPadX;
          const padY = rowH * style.winPadY;
          ctx.fillStyle = r2() > 0.25 ? '#ffcf86' : '#cbe8ff';
          ctx.fillRect(c * colW + padX + 2, r * rowH + padY + 2, colW - padX * 2 - 4, rowH - padY * 2 - 4);
        }
      }
    });

    return new THREE.MeshStandardMaterial({
      map: albedo,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: emissive,
      emissiveIntensity: 0.0, // Cranked up automatically at sunset/night!
      roughness: 0.82,
      metalness: 0.04,
    });
  }

  const facadePanelak = createFacadeMat({
    seed: 101, wall: '#e4e5e2', frame: '#d0d4da', panelGrid: true, rows: 8, cols: 8, winPadX: 0.24, winPadY: 0.22, mullion: true,
  });
  const facadeHistoric = createFacadeMat({
    seed: 202, wall: '#e9dcb8', frame: '#f6f0df', panelGrid: false, rows: 4, cols: 8, winPadX: 0.28, winPadY: 0.2, mullion: true,
  });
  const facadeHouse = createFacadeMat({
    seed: 303, wall: '#eee7d6', frame: '#6e523a', panelGrid: false, rows: 2, cols: 6, winPadX: 0.3, winPadY: 0.24, mullion: true,
  });
  const facadeCommercial = createFacadeMat({
    seed: 404, wall: '#eef0f2', frame: '#384350', accentBand: '#d45a46', panelGrid: false, rows: 2, cols: 4, winPadX: 0.08, winPadY: 0.22, mullion: false,
  });

  // Roof materials
  const roofTerracottaTex = makeCanvasTex(256, 256, (ctx, W, H) => {
    ctx.fillStyle = '#b44f36';
    ctx.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 16) {
      ctx.fillStyle = y % 32 === 0 ? 'rgba(0,0,0,0.14)' : 'rgba(255,220,180,0.08)';
      ctx.fillRect(0, y, W, 5);
    }
  });
  const roofTerracottaMat = new THREE.MeshStandardMaterial({ map: roofTerracottaTex, roughness: 0.84 });

  const roofFlatTex = makeCanvasTex(256, 256, (ctx, W, H) => {
    const r = seededRand(909);
    ctx.fillStyle = '#6c7076';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) {
      const v = r() > 0.5 ? 255 : 0;
      ctx.fillStyle = `rgba(${v},${v},${v},${0.06 * r()})`;
      ctx.fillRect(r() * W, r() * H, 3, 3);
    }
  });
  const roofFlatMat = new THREE.MeshStandardMaterial({ map: roofFlatTex, roughness: 0.9 });

  const copperSpireMat = new THREE.MeshStandardMaterial({ color: '#4d9686', roughness: 0.48, metalness: 0.3 });

  // Natural Meadow Terrain (matches Humenné Simulator clean vibrant Slovak green!)
  const grassTex = makeCanvasTex(512, 512, (ctx, W, H) => {
    const r = seededRand(505);
    ctx.fillStyle = '#6c8d45';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle = r() > 0.5 ? 'rgba(130,164,84,0.22)' : 'rgba(72,102,46,0.22)';
      ctx.fillRect(r() * W, r() * H, 4 + r() * 8, 4 + r() * 8);
    }
  }, 60, 60);
  const terrainMat = new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.94, metalness: 0.0 });

  const parkMat = new THREE.MeshStandardMaterial({ color: '#58823c', roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: '#256c8e',
    roughness: 0.16,
    metalness: 0.35,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });

  // Realistic Fine Leafy Tree Texture
  const leafTex = makeCanvasTex(256, 256, (ctx, W, H) => {
    const r = seededRand(777);
    ctx.fillStyle = '#2d4c23';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 3600; i++) {
      ctx.fillStyle = r() > 0.45 ? 'rgba(72,118,50,0.65)' : 'rgba(26,48,20,0.65)';
      ctx.beginPath();
      ctx.arc(r() * W, r() * H, 1.5 + r() * 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  const treeCanopyMat = new THREE.MeshStandardMaterial({ map: leafTex, roughness: 0.86 });
  const treeTrunkMat = new THREE.MeshStandardMaterial({ color: '#4d3a2a', roughness: 0.95 });

  return {
    majorRoadMat,
    localRoadMat,
    serviceRoadMat,
    cyclewayMat,
    railwayMat,
    facadePanelak,
    facadeHistoric,
    facadeHouse,
    facadeCommercial,
    roofTerracottaMat,
    roofFlatMat,
    copperSpireMat,
    terrainMat,
    parkMat,
    waterMat,
    treeCanopyMat,
    treeTrunkMat,
    allFacades: [facadePanelak, facadeHistoric, facadeHouse, facadeCommercial],
  };
}

// High-resolution Sky Dome Canvas Texture (Sunny clouds, Sunset, Starry Night)
export function createSkyTexture(mood) {
  return makeCanvasTex(1024, 512, (ctx, W, H) => {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    if (mood === 'noon') {
      // Crisp bright Slovak blue sky with soft sunlit horizon (exact Humenné Simulator feel!)
      g.addColorStop(0.0, '#1e5ba8');
      g.addColorStop(0.32, '#4a8fd6');
      g.addColorStop(0.52, '#9ec9f0');
      g.addColorStop(0.62, '#d8e8f5');
      g.addColorStop(1.0, '#9fb696');
    } else if (mood === 'sunset') {
      g.addColorStop(0.0, '#1b244e');
      g.addColorStop(0.3, '#6c3b64');
      g.addColorStop(0.49, '#e97a49');
      g.addColorStop(0.58, '#f7c572');
      g.addColorStop(1.0, '#3a2d33');
    } else {
      g.addColorStop(0.0, '#050816');
      g.addColorStop(0.42, '#0d1633');
      g.addColorStop(0.56, '#182447');
      g.addColorStop(1.0, '#0a0d16');
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const rand = seededRand(mood === 'noon' ? 42 : mood === 'sunset' ? 84 : 126);
    if (mood === 'night') {
      for (let i = 0; i < 650; i++) {
        const alpha = 0.35 + rand() * 0.65;
        ctx.fillStyle = `rgba(225,238,255,${alpha})`;
        const sz = rand() > 0.85 ? 2 : 1.2;
        ctx.fillRect(rand() * W, rand() * (H * 0.48), sz, sz);
      }
    } else {
      // Fluffy realistic painted cumulus clouds across the sky!
      for (let i = 0; i < 42; i++) {
        const cx = rand() * W;
        const cy = H * (0.14 + rand() * 0.33);
        const rx = 38 + rand() * 88;
        const ry = 12 + rand() * 24;
        const cg = ctx.createRadialGradient(cx, cy - ry * 0.2, rx * 0.1, cx, cy, rx);
        if (mood === 'noon') {
          cg.addColorStop(0, 'rgba(255,255,255,0.88)');
          cg.addColorStop(0.6, 'rgba(245,250,255,0.52)');
          cg.addColorStop(1, 'rgba(245,250,255,0)');
        } else {
          cg.addColorStop(0, 'rgba(255,220,178,0.78)');
          cg.addColorStop(0.6, 'rgba(235,142,102,0.42)');
          cg.addColorStop(1, 'rgba(235,142,102,0)');
        }
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, 1, 1, true);
}

// Crisp Storefront Brand Sign (JYSK, Kaufland, Tesco, Lidl, Čierny orol, Dom Kultúry...)
export function createSignMaterial(text, bgColor = '#1c4da1', textColor = '#ffffff') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = textColor;
  ctx.font = '900 66px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const maxW = 460;
  ctx.fillText(text, 256, 84, maxW);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.35,
    metalness: 0.08,
    emissive: new THREE.Color(bgColor),
    emissiveMap: tex,
    emissiveIntensity: 0.18,
  });
}

// License plate texture (RS-120GL, RS-603V8, RS-1203A, RS-2101L)
export function createPlateMaterial(plateText) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f5f6f8';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1246a6'; // EU / SK blue strip
  ctx.fillRect(0, 0, 32, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SK', 16, 48);
  ctx.fillStyle = '#121418';
  ctx.font = '900 36px ui-monospace, Menlo, monospace';
  ctx.textBaseline = 'middle';
  ctx.fillText(plateText, 144, 34);
  ctx.strokeStyle = '#1a1d22';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 });
}

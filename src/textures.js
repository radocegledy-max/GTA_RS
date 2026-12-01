// Procedural High-Resolution 2048x1024 Albedo + Emissive Texture Atlas for Rimavská Sobota 3D
// 8x4 grid of 256x256 tiles:
// Row 0 (v: 0..0.25): [0] Historic Center Ochre, [1] Historic Cream/Terracotta, [2] Panelák Západ Warm, [3] Panelák Rimava Concrete,
//                     [4] Church Baroque Stone, [5] Civic Glass/Concrete, [6] Family House Stucco, [7] Retail/Industrial
// Row 1 (v: 0.25..0.5): [8] Terracotta Clay Roof, [9] Slate/Copper Roof, [10] Panelák Gravel/Tar Roof, [11] Asphalt Road 2-Lane,
//                       [12] Cobblestone Hlavné námestie, [13] Sidewalk Paving, [14] Cycleway Emerald/Red, [15] Grass / Park Meadow
// Row 2 (v: 0.5..0.75): [16] Railway Gravel & Sleepers, [17] Sand / Kurinec Beach, [18] Football Pitch, [19] Parking Lot Markings,
//                       [20] Neon/Signage Facade, [21] Tree Foliage Bark/Canopy, [22] Bridge Concrete/Steel, [23] White/Metal Trim

const ATLAS_COLS = 8;
const ATLAS_ROWS = 4;
const TILE = 256;

function tileUV(tileIndex) {
  const col = tileIndex % ATLAS_COLS;
  const row = Math.floor(tileIndex / ATLAS_COLS);
  const pad = 2 / (ATLAS_COLS * TILE);
  const padV = 2 / (ATLAS_ROWS * TILE);
  const u0 = col / ATLAS_COLS + pad;
  const u1 = (col + 1) / ATLAS_COLS - pad;
  const v0 = row / ATLAS_ROWS + padV;
  const v1 = (row + 1) / ATLAS_ROWS - padV;
  return { u0, v0, u1, v1 };
}

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createProceduralAtlas() {
  const W = ATLAS_COLS * TILE;
  const H = ATLAS_ROWS * TILE;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = W;
  albedoCanvas.height = H;
  const ctx = albedoCanvas.getContext('2d');

  const emissiveCanvas = document.createElement('canvas');
  emissiveCanvas.width = W;
  emissiveCanvas.height = H;
  const ectx = emissiveCanvas.getContext('2d');

  // Clear emissive to black
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, H);

  function tileOrigin(idx) {
    return [(idx % ATLAS_COLS) * TILE, Math.floor(idx / ATLAS_COLS) * TILE];
  }

  function addNoise(c, x, y, w, h, alpha, seed) {
    const r = seededRand(seed);
    for (let i = 0; i < 650; i++) {
      const px = x + r() * w;
      const py = y + r() * h;
      const sz = 1 + r() * 3;
      const light = r() > 0.5 ? 255 : 0;
      c.fillStyle = `rgba(${light},${light},${light},${alpha * r()})`;
      c.fillRect(px, py, sz, sz);
    }
  }

  // --- TILE 0 & 1: Historic Hlavné námestie Facades ---
  function drawHistoricFacade(idx, baseColor, trimColor, accentColor, seed) {
    const [ox, oy] = tileOrigin(idx);
    const rand = seededRand(seed);
    ctx.fillStyle = baseColor;
    ctx.fillRect(ox, oy, TILE, TILE);
    addNoise(ctx, ox, oy, TILE, TILE, 0.06, seed + 1);

    // Ground floor stone plinth + arcade shopfronts
    ctx.fillStyle = trimColor;
    ctx.fillRect(ox, oy + 190, TILE, 66);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(ox, oy + 186, TILE, 5);

    // Horizontal cornices
    ctx.fillStyle = trimColor;
    ctx.fillRect(ox, oy, TILE, 14);
    ctx.fillRect(ox, oy + 96, TILE, 7);

    // Upper floor neoclassical windows (2 rows x 4 cols)
    for (let row = 0; row < 2; row++) {
      const wy = oy + 26 + row * 82;
      for (let col = 0; col < 4; col++) {
        const wx = ox + 16 + col * 60;
        // Trim frame
        ctx.fillStyle = trimColor;
        ctx.fillRect(wx - 4, wy - 6, 40, 58);
        // Pediment
        ctx.fillStyle = accentColor;
        ctx.fillRect(wx - 6, wy - 10, 44, 5);
        // Glass pane
        const lit = rand() > 0.42;
        ctx.fillStyle = lit ? '#4f5d72' : '#232c3b';
        ctx.fillRect(wx, wy, 32, 48);
        // Mullions
        ctx.fillStyle = trimColor;
        ctx.fillRect(wx + 15, wy, 2, 48);
        ctx.fillRect(wx, wy + 18, 32, 2);
        // Night emissive glow
        if (lit) {
          const warm = rand() > 0.25 ? '#ffca7a' : '#ffe6b8';
          ectx.fillStyle = warm;
          ectx.fillRect(wx + 1, wy + 1, 30, 46);
          ectx.fillStyle = '#000';
          ectx.fillRect(wx + 15, wy, 2, 48);
          ectx.fillRect(wx, wy + 18, 32, 2);
        }
      }
    }

    // Ground floor arched shopfronts
    for (let col = 0; col < 3; col++) {
      const sx = ox + 16 + col * 80;
      ctx.fillStyle = '#1e2736';
      ctx.fillRect(sx, oy + 202, 62, 48);
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 3;
      ctx.strokeRect(sx, oy + 202, 62, 48);
      // Warm shop display glow
      ectx.fillStyle = col === 1 ? '#ffd08a' : '#ffc168';
      ectx.fillRect(sx + 3, oy + 206, 56, 40);
    }
  }

  drawHistoricFacade(0, '#e3be7d', '#f5e8cc', '#b88b4a', 101);
  drawHistoricFacade(1, '#d99a7e', '#f5e7dc', '#9e5c45', 202);

  // --- TILE 2 & 3: Czechoslovak Paneláky (Sídlisko Západ & Sídlisko Rimava) ---
  function drawPanelak(idx, baseColor, stripeColor, balconyColor, seed) {
    const [ox, oy] = tileOrigin(idx);
    const rand = seededRand(seed);
    ctx.fillStyle = baseColor;
    ctx.fillRect(ox, oy, TILE, TILE);
    addNoise(ctx, ox, oy, TILE, TILE, 0.05, seed + 2);

    // Concrete panel joints (prefab grid)
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.lineWidth = 2;
    for (let y = 0; y <= TILE; y += 32) {
      ctx.beginPath(); ctx.moveTo(ox, oy + y); ctx.lineTo(ox + TILE, oy + y); ctx.stroke();
    }
    for (let x = 0; x <= TILE; x += 64) {
      ctx.beginPath(); ctx.moveTo(ox + x, oy); ctx.lineTo(ox + x, oy + TILE); ctx.stroke();
    }

    // Color accent band
    ctx.fillStyle = stripeColor;
    ctx.fillRect(ox, oy, TILE, 12);
    ctx.fillRect(ox + 114, oy, 28, TILE); // staircase strip

    // Staircase frosted glass
    for (let r = 0; r < 8; r++) {
      const sy = oy + 6 + r * 32;
      ctx.fillStyle = '#8fa9bf';
      ctx.fillRect(ox + 119, sy, 18, 22);
      ectx.fillStyle = '#c2e4ff';
      ectx.fillRect(ox + 120, sy + 1, 16, 20);
    }

    // 8 floors of windows + loggias
    for (let fl = 0; fl < 8; fl++) {
      const wy = oy + 8 + fl * 32;
      const cols = [10, 62, 152, 204];
      for (let c = 0; c < cols.length; c++) {
        const wx = ox + cols[c];
        const isBalcony = c === 1 || c === 2;
        if (isBalcony) {
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.fillRect(wx - 2, wy - 2, 44, 24);
          ctx.fillStyle = balconyColor;
          ctx.fillRect(wx - 2, wy + 12, 44, 11);
        }
        const lit = rand() > 0.48;
        ctx.fillStyle = lit ? '#596b80' : '#1e2733';
        ctx.fillRect(wx + 2, wy, 36, isBalcony ? 13 : 16);
        ctx.fillStyle = '#dce3ea';
        ctx.fillRect(wx + 19, wy, 2, isBalcony ? 13 : 16);
        if (lit) {
          const glow = rand() > 0.72 ? '#9fd5ff' : (rand() > 0.3 ? '#ffd285' : '#ffba66');
          ectx.fillStyle = glow;
          ectx.fillRect(wx + 3, wy + 1, 34, isBalcony ? 11 : 14);
        }
      }
    }
  }

  drawPanelak(2, '#e4d5b7', '#c97b53', '#b86843', 303); // Renovated Sídlisko Západ warm
  drawPanelak(3, '#c9cfd6', '#5e7a96', '#7c8d9e', 404); // Classic Rimava / Rožňavská

  // --- TILE 4: Church Baroque Stone (Kostol sv. Jána Krstiteľa) ---
  {
    const [ox, oy] = tileOrigin(4);
    ctx.fillStyle = '#ebe2cf';
    ctx.fillRect(ox, oy, TILE, TILE);
    addNoise(ctx, ox, oy, TILE, TILE, 0.06, 505);
    // Pilasters
    ctx.fillStyle = '#d7cab0';
    for (let x = 0; x < TILE; x += 64) {
      ctx.fillRect(ox + x, oy, 12, TILE);
    }
    ctx.fillStyle = '#cfc0a1';
    ctx.fillRect(ox, oy + 120, TILE, 10);
    // Tall arched stained-glass windows
    for (let i = 0; i < 3; i++) {
      const wx = ox + 28 + i * 80;
      const wy = oy + 36;
      ctx.fillStyle = '#332e42';
      ctx.beginPath();
      ctx.arc(wx + 16, wy + 16, 16, Math.PI, 0);
      ctx.lineTo(wx + 32, wy + 72);
      ctx.lineTo(wx, wy + 72);
      ctx.closePath();
      ctx.fill();
      ectx.fillStyle = '#ffbf69';
      ectx.beginPath();
      ectx.arc(wx + 16, wy + 16, 13, Math.PI, 0);
      ectx.lineTo(wx + 29, wy + 69);
      ectx.lineTo(wx + 3, wy + 69);
      ectx.closePath();
      ectx.fill();
    }
    // Lower arched windows + clock dial
    ctx.fillStyle = '#232836';
    ctx.beginPath(); ctx.arc(ox + 128, oy + 185, 30, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d9b560'; ctx.lineWidth = 4; ctx.stroke();
    ectx.fillStyle = '#ffe7a6';
    ectx.beginPath(); ectx.arc(ox + 128, oy + 185, 25, 0, Math.PI * 2); ectx.fill();
    ectx.fillStyle = '#181818';
    ectx.fillRect(ox + 126, oy + 166, 4, 21);
    ectx.fillRect(ox + 128, oy + 183, 15, 4);
  }

  // --- TILE 5: Civic / Dom kultúry / Nemocnica / Modern Glass ---
  {
    const [ox, oy] = tileOrigin(5);
    const rand = seededRand(606);
    ctx.fillStyle = '#d8dee6';
    ctx.fillRect(ox, oy, TILE, TILE);
    for (let fl = 0; fl < 5; fl++) {
      const y = oy + 14 + fl * 48;
      ctx.fillStyle = '#2c4257';
      ctx.fillRect(ox + 8, y, TILE - 16, 30);
      for (let c = 0; c < 6; c++) {
        const x = ox + 12 + c * 39;
        ctx.fillStyle = '#8cb4d4';
        ctx.fillRect(x, y + 2, 34, 26);
        if (rand() > 0.35) {
          ectx.fillStyle = rand() > 0.4 ? '#d9f2ff' : '#ffe2a8';
          ectx.fillRect(x + 2, y + 4, 30, 22);
        }
      }
    }
  }

  // --- TILE 6: Family House Stucco (Tomašová / Chrenovisko / Kurinec) ---
  {
    const [ox, oy] = tileOrigin(6);
    const rand = seededRand(707);
    ctx.fillStyle = '#f0e6d2';
    ctx.fillRect(ox, oy, TILE, TILE);
    addNoise(ctx, ox, oy, TILE, TILE, 0.04, 708);
    ctx.fillStyle = '#8b7b6b';
    ctx.fillRect(ox, oy + 224, TILE, 32);
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 3; c++) {
        const wx = ox + 22 + c * 80;
        const wy = oy + 32 + r * 98;
        ctx.fillStyle = '#5c4028';
        ctx.fillRect(wx - 4, wy - 4, 52, 54);
        const lit = rand() > 0.35;
        ctx.fillStyle = lit ? '#6e7e91' : '#26303d';
        ctx.fillRect(wx, wy, 44, 46);
        ctx.fillStyle = '#fff';
        ctx.fillRect(wx + 21, wy, 2, 46);
        ctx.fillRect(wx, wy + 22, 44, 2);
        if (lit) {
          ectx.fillStyle = '#ffd58c';
          ectx.fillRect(wx + 2, wy + 2, 40, 42);
        }
      }
    }
  }

  // --- TILE 7: Retail / Industrial / Station ---
  {
    const [ox, oy] = tileOrigin(7);
    ctx.fillStyle = '#d3d8de';
    ctx.fillRect(ox, oy, TILE, TILE);
    for (let x = 0; x < TILE; x += 16) {
      ctx.fillStyle = x % 32 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.06)';
      ctx.fillRect(ox + x, oy, 8, TILE);
    }
    // Red/blue retail accent stripe
    ctx.fillStyle = '#c83e3b';
    ctx.fillRect(ox, oy + 14, TILE, 26);
    // Wide glass storefront
    ctx.fillStyle = '#25394d';
    ctx.fillRect(ox + 16, oy + 140, TILE - 32, 108);
    ectx.fillStyle = '#e8f6ff';
    ectx.fillRect(ox + 20, oy + 148, TILE - 40, 92);
  }

  // --- TILE 8: Terracotta Clay Roof ---
  {
    const [ox, oy] = tileOrigin(8);
    ctx.fillStyle = '#a84732';
    ctx.fillRect(ox, oy, TILE, TILE);
    for (let y = 0; y < TILE; y += 16) {
      ctx.fillStyle = y % 32 === 0 ? 'rgba(0,0,0,0.14)' : 'rgba(255,210,160,0.08)';
      ctx.fillRect(ox, oy + y, TILE, 5);
    }
    for (let x = 0; x < TILE; x += 24) {
      ctx.fillStyle = 'rgba(0,0,0,0.09)';
      ctx.fillRect(ox + x, oy, 2, TILE);
    }
    addNoise(ctx, ox, oy, TILE, TILE, 0.08, 808);
  }

  // --- TILE 9: Copper / Slate Dark Roof ---
  {
    const [ox, oy] = tileOrigin(9);
    ctx.fillStyle = '#3f5a57';
    ctx.fillRect(ox, oy, TILE, TILE);
    for (let x = 0; x < TILE; x += 22) {
      ctx.fillStyle = 'rgba(255,255,255,0.09)';
      ctx.fillRect(ox + x, oy, 3, TILE);
    }
    addNoise(ctx, ox, oy, TILE, TILE, 0.08, 909);
  }

  // --- TILE 10: Panelák Tar/Gravel Flat Roof ---
  {
    const [ox, oy] = tileOrigin(10);
    ctx.fillStyle = '#5c6068';
    ctx.fillRect(ox, oy, TILE, TILE);
    addNoise(ctx, ox, oy, TILE, TILE, 0.14, 1010);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 6;
    ctx.strokeRect(ox + 6, oy + 6, TILE - 12, TILE - 12);
    for (let y = 32; y < TILE; y += 32) {
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.fillRect(ox + 8, oy + y, TILE - 16, 2);
    }
  }

  // --- TILE 11: Asphalt Road (UV u across width, v along length) ---
  {
    const [ox, oy] = tileOrigin(11);
    ctx.fillStyle = '#30343c';
    ctx.fillRect(ox, oy, TILE, TILE);
    addNoise(ctx, ox, oy, TILE, TILE, 0.12, 1111);
    // Subtle wheel tracks
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(ox + 48, oy, 36, TILE);
    ctx.fillRect(ox + 172, oy, 36, TILE);
    // Crisp white edge lines
    ctx.fillStyle = 'rgba(240,244,248,0.78)';
    ctx.fillRect(ox + 12, oy, 6, TILE);
    ctx.fillRect(ox + TILE - 18, oy, 6, TILE);
    // Dashed centerline
    ctx.fillStyle = 'rgba(248,250,252,0.88)';
    for (let y = 16; y < TILE; y += 64) {
      ctx.fillRect(ox + TILE / 2 - 4, oy + y, 8, 34);
    }
  }

  // --- TILE 12: Cobblestone (Hlavné námestie) ---
  {
    const [ox, oy] = tileOrigin(12);
    const rand = seededRand(1212);
    ctx.fillStyle = '#8b8378';
    ctx.fillRect(ox, oy, TILE, TILE);
    for (let r = 0; r < 16; r++) {
      for (let c = 0; c < 16; c++) {
        const shift = (r % 2) * 8;
        const shade = 118 + Math.floor(rand() * 34);
        ctx.fillStyle = `rgb(${shade + 8},${shade + 2},${shade - 6})`;
        ctx.fillRect(ox + ((c * 16 + shift) % TILE) + 1, oy + r * 16 + 1, 14, 14);
      }
    }
  }

  // --- TILE 13: Sidewalk Paving ---
  {
    const [ox, oy] = tileOrigin(13);
    ctx.fillStyle = '#a3a7ae';
    ctx.fillRect(ox, oy, TILE, TILE);
    addNoise(ctx, ox, oy, TILE, TILE, 0.08, 1313);
    ctx.strokeStyle = 'rgba(0,0,0,0.16)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= TILE; i += 32) {
      ctx.beginPath(); ctx.moveTo(ox + i, oy); ctx.lineTo(ox + i, oy + TILE); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ox, oy + i); ctx.lineTo(ox + TILE, oy + i); ctx.stroke();
    }
  }

  // --- TILE 14: New Cycleway (Projektové dokumentácie — Cyklotrasa RS) ---
  {
    const [ox, oy] = tileOrigin(14);
    ctx.fillStyle = '#1e7e74';
    ctx.fillRect(ox, oy, TILE, TILE);
    addNoise(ctx, ox, oy, TILE, TILE, 0.08, 1414);
    ctx.fillStyle = '#e2fff9';
    ctx.fillRect(ox + 14, oy, 8, TILE);
    ctx.fillRect(ox + TILE - 22, oy, 8, TILE);
    // Dashed center bike lane
    for (let y = 12; y < TILE; y += 64) {
      ctx.fillRect(ox + TILE / 2 - 4, oy + y, 8, 30);
    }
    // Subtle luminous border at night for cycleway visibility
    ectx.fillStyle = '#158278';
    ectx.fillRect(ox + 14, oy, 8, TILE);
    ectx.fillRect(ox + TILE - 22, oy, 8, TILE);
  }

  // --- TILE 15: Grass / Gemer Meadow (rich, natural, seamless) ---
  {
    const [ox, oy] = tileOrigin(15);
    ctx.fillStyle = '#3a5733';
    ctx.fillRect(ox, oy, TILE, TILE);
    const rand = seededRand(1515);
    for (let i = 0; i < 1400; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(72,102,54,0.28)' : 'rgba(30,48,26,0.28)';
      ctx.fillRect(ox + rand() * TILE, oy + rand() * TILE, 2 + rand() * 5, 2 + rand() * 5);
    }
  }

  // --- TILE 16: Railway Track (Železničná stanica RS) ---
  {
    const [ox, oy] = tileOrigin(16);
    ctx.fillStyle = '#6f675e';
    ctx.fillRect(ox, oy, TILE, TILE);
    addNoise(ctx, ox, oy, TILE, TILE, 0.18, 1616);
    // Wooden sleepers
    ctx.fillStyle = '#473629';
    for (let y = 8; y < TILE; y += 24) {
      ctx.fillRect(ox + 28, oy + y, TILE - 56, 10);
    }
    // Steel rails
    ctx.fillStyle = '#c8d2dc';
    ctx.fillRect(ox + 68, oy, 10, TILE);
    ctx.fillRect(ox + TILE - 78, oy, 10, TILE);
  }

  // --- TILE 17: Sand / Kurinec Beach ---
  {
    const [ox, oy] = tileOrigin(17);
    ctx.fillStyle = '#d9c48d';
    ctx.fillRect(ox, oy, TILE, TILE);
    addNoise(ctx, ox, oy, TILE, TILE, 0.1, 1717);
  }

  // --- TILE 18: Football Pitch (Futbalový štadión RS) ---
  {
    const [ox, oy] = tileOrigin(18);
    ctx.fillStyle = '#3b8240';
    ctx.fillRect(ox, oy, TILE, TILE);
    for (let y = 0; y < TILE; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(ox, oy + y, TILE, 32);
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.strokeRect(ox + 14, oy + 14, TILE - 28, TILE - 28);
    ctx.beginPath(); ctx.moveTo(ox + 14, oy + TILE / 2); ctx.lineTo(ox + TILE - 14, oy + TILE / 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(ox + TILE / 2, oy + TILE / 2, 26, 0, Math.PI * 2); ctx.stroke();
  }

  // --- TILE 19: Parking Lot ---
  {
    const [ox, oy] = tileOrigin(19);
    ctx.fillStyle = '#393e47';
    ctx.fillRect(ox, oy, TILE, TILE);
    addNoise(ctx, ox, oy, TILE, TILE, 0.1, 1919);
    ctx.fillStyle = 'rgba(240,245,255,0.75)';
    for (let x = 32; x < TILE; x += 32) {
      ctx.fillRect(ox + x, oy + 12, 3, 72);
      ctx.fillRect(ox + x, oy + TILE - 84, 3, 72);
    }
    ctx.fillRect(ox + 8, oy + 84, TILE - 16, 3);
    ctx.fillRect(ox + 8, oy + TILE - 87, TILE - 16, 3);
  }

  // --- TILE 20: Neon & Emissive Solid Glow (Headlights, Signs, Beacons) ---
  {
    const [ox, oy] = tileOrigin(20);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox, oy, TILE, TILE);
    ectx.fillStyle = '#ffffff';
    ectx.fillRect(ox, oy, TILE, TILE);
  }

  // --- TILE 21: Tree Canopy ---
  {
    const [ox, oy] = tileOrigin(21);
    ctx.fillStyle = '#386332';
    ctx.fillRect(ox, oy, TILE, TILE);
    const rand = seededRand(2121);
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = rand() > 0.45 ? 'rgba(92,148,70,0.42)' : 'rgba(26,52,24,0.42)';
      ctx.beginPath();
      ctx.arc(ox + rand() * TILE, oy + rand() * TILE, 5 + rand() * 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // --- TILE 22: Bridge Concrete / Steel ---
  {
    const [ox, oy] = tileOrigin(22);
    ctx.fillStyle = '#9aa1aa';
    ctx.fillRect(ox, oy, TILE, TILE);
    addNoise(ctx, ox, oy, TILE, TILE, 0.12, 2222);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let x = 0; x < TILE; x += 32) ctx.fillRect(ox + x, oy, 3, TILE);
  }

  // --- TILE 23: Solid Clean Matte/Metallic (for Cars, Trim, Curbs) ---
  {
    const [ox, oy] = tileOrigin(23);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox, oy, TILE, TILE);
  }

  return { albedoCanvas, emissiveCanvas };
}

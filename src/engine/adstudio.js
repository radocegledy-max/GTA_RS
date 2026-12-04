/**
 * GTA: Rimavská Sobota — Virtual Advertising & Building Signage Studio (AdStudio)
 * Turns playable 3D Rimavská Sobota into an editable virtual advertising & signage platform:
 *  - Edit signs/banners on 10 iconic Rimavská Sobota buildings with 1-click teleport
 *  - Click ANY of the 5,664 building walls in 3D (Raycaster wall-snap) to mount a new 3D billboard
 *  - Supports live text signboards (custom headline, subtitle, colors, presets, night LED glow)
 *    AND custom uploaded graphic banners (PNG/JPG/WebP) or external image URLs
 *  - Clickable sponsored banners with client URL during gameplay
 *  - Auto-persists in localStorage + 1-click Export/Import JSON + optional public /data/rs-ads.json
 */
import * as THREE from 'three';

const STORAGE_KEY = 'gta_rs_adstudio_v1';

const COLOR_PRESETS = [
  { name: 'Zlatá / Čierna', bg: '#111827', fg: '#facc15' },
  { name: 'Telekom', bg: '#d8006c', fg: '#ffffff' },
  { name: 'Lekáreň Zelená', bg: '#15803d', fg: '#ffffff' },
  { name: 'RSNET Modrá', bg: '#1d4ed8', fg: '#ffffff' },
  { name: 'Akcia Červená', bg: '#dc2626', fg: '#ffffff' },
  { name: 'Biela Minimal', bg: '#f8fafc', fg: '#0f172a' },
];

// 10 Prime Real Rimavská Sobota Building Slots (verified exact world XZ +0.25m outside facade, elevation Y, outward rotY)
const DEFAULT_SLOTS = [
  {
    id: 'hekschov',
    label: 'Hekschov roh (Hlavné nám. 1)',
    builtin: true,
    enabled: false,
    x: -398.78, z: -110.50, yOff: 3.7, rotY: 0.619, w: 8.6, h: 1.35,
    viewX: -386, viewZ: -95,
    mode: 'text',
    title: 'RSNET • OPTICKÝ INTERNET',
    subtitle: 'Hlavné námestie 1 • Rimavská Sobota • rsnet.sk',
    bg: '#1d4ed8', fg: '#ffffff', glow: true,
    imageData: '', url: 'https://rsnet.sk',
  },
  {
    id: 'cierny_orol',
    label: 'Čierny orol (Hlavné nám. 19)',
    builtin: true,
    enabled: false,
    x: -395.59, z: -82.55, yOff: 4.55, rotY: 2.2617, w: 10.6, h: 1.55,
    viewX: -378, viewZ: -92,
    mode: 'text',
    title: 'ČIERNY OROL • DENNÉ MENU',
    subtitle: 'Hlavné námestie 19 • Rezervácie & Eventy',
    bg: '#111827', fg: '#facc15', glow: true,
    imageData: '', url: '',
  },
  {
    id: 'lacubana',
    label: 'La Cubana (Hlavné námestie)',
    builtin: true,
    enabled: false,
    x: -390.6, z: -116.1, yOff: 4.2, rotY: 0.641, w: 7.2, h: 1.35,
    viewX: -378, viewZ: -102,
    mode: 'text',
    title: 'LA CUBANA • COCKTAIL BAR',
    subtitle: 'Letná terasa • Hlavné námestie RS',
    bg: '#b45309', fg: '#fef3c7', glow: true,
    imageData: '', url: '',
  },
  {
    id: 'slsp',
    label: 'SLSP / Jánošíkova roh',
    builtin: true,
    enabled: false,
    x: -422.66, z: -103.91, yOff: 4.2, rotY: 0.6909, w: 7.8, h: 1.4,
    viewX: -414, viewZ: -94,
    mode: 'text',
    title: 'LEKÁREŇ MARGARÉTKA',
    subtitle: 'Váš partner pre zdravie • Rimavská Sobota',
    bg: '#15803d', fg: '#ffffff', glow: true,
    imageData: '', url: '',
  },
  {
    id: 'radnica',
    label: 'Mestský úrad / Radnica',
    builtin: true,
    enabled: false,
    x: -291.19, z: -130.82, yOff: 4.1, rotY: -0.851, w: 7.4, h: 1.35,
    viewX: -306, viewZ: -116,
    mode: 'text',
    title: 'MESTO RIMAVSKÁ SOBOTA',
    subtitle: 'Kultúrne leto na Hlavnom námestí',
    bg: '#172030', fg: '#f8fafc', glow: true,
    imageData: '', url: '',
  },
  {
    id: 'tatra',
    label: 'Hotel Tatra (Hlavné nám. SE)',
    builtin: true,
    enabled: false,
    x: -252.19, z: -86.57, yOff: 4.1, rotY: -0.853, w: 7.4, h: 1.35,
    viewX: -272, viewZ: -74,
    mode: 'text',
    title: 'HOTEL TATRA • UBYTOVANIE',
    subtitle: 'Centrum Rimavskej Soboty',
    bg: '#111827', fg: '#facc15', glow: true,
    imageData: '', url: '',
  },
  {
    id: 'dom_kultury',
    label: 'Dom Kultúry — Hlavný billboard',
    builtin: true,
    enabled: false,
    x: -180.34, z: 83.88, yOff: 8.2, rotY: 3.8346, w: 12.0, h: 3.0,
    viewX: -195, viewZ: 68,
    mode: 'text',
    title: 'DOM KULTÚRY • PROGRAM',
    subtitle: 'Koncerty • Divadlo • Kino • Rimavská Sobota',
    bg: '#0f172a', fg: '#38bdf8', glow: true,
    imageData: '', url: '',
  },
  {
    id: 'posta',
    label: 'Slovenská pošta 1 (Jánošíkova)',
    builtin: true,
    enabled: false,
    x: -451.16, z: -11.43, yOff: 9.8, rotY: 0.69, w: 10.0, h: 1.65,
    viewX: -442, viewZ: -38,
    mode: 'text',
    title: 'VAŠA REKLAMA TU',
    subtitle: 'Centrálne parkovisko pri Pošte • Kontaktujte nás',
    bg: '#facc15', fg: '#1e3a8a', glow: true,
    imageData: '', url: '',
  },
  {
    id: 'kaufland',
    label: 'Kaufland — Obchodná zóna',
    builtin: true,
    enabled: false,
    x: -101.37, z: -6.86, yOff: 6.4, rotY: -0.90, w: 12.5, h: 2.3,
    viewX: -116, viewZ: -32,
    mode: 'text',
    title: 'KAUFLAND • TÝŽDEŇ AKCIÍ',
    subtitle: 'Obchodná zóna Rimavská Sobota',
    bg: '#dc2626', fg: '#ffffff', glow: true,
    imageData: '', url: '',
  },
  {
    id: 'muzeum',
    label: 'Gemersko-malohontské múzeum',
    builtin: true,
    enabled: false,
    x: -47.11, z: -159.93, yOff: 10.9, rotY: -0.8712, w: 12.6, h: 1.55,
    viewX: -66, viewZ: -140,
    mode: 'text',
    title: 'GEMERSKO-MALOHONTSKÉ MÚZEUM',
    subtitle: 'Aktuálne výstavy • Námestie M. Tompu',
    bg: '#1e293b', fg: '#f8fafc', glow: true,
    imageData: '', url: '',
  },
];

function makeTextBannerTexture(title, subtitle, bg, fg) {
  const cv = document.createElement('canvas');
  cv.width = 1024;
  cv.height = 256;
  const ctx = cv.getContext('2d');

  // Rich subtle gradient background + crisp frame
  const grad = ctx.createLinearGradient(0, 0, 1024, 256);
  grad.addColorStop(0, bg || '#111827');
  grad.addColorStop(1, bg || '#111827');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 256);

  // Subtle metallic highlight bar at top
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(0, 0, 1024, 18);

  // Crisp border frame
  ctx.strokeStyle = fg || '#ffffff';
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 1004, 236);
  ctx.globalAlpha = 1.0;

  ctx.fillStyle = fg || '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const mainText = (title || 'VAŠA REKLAMA').trim();
  const subText = (subtitle || '').trim();
  let fontSize = mainText.length > 26 ? 56 : mainText.length > 18 ? 70 : 84;
  ctx.font = `800 ${fontSize}px -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif`;
  while (ctx.measureText(mainText).width > 940 && fontSize > 32) {
    fontSize -= 4;
    ctx.font = `800 ${fontSize}px -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif`;
  }
  ctx.fillText(mainText, 512, subText ? 104 : 130);

  if (subText) {
    let subSize = 34;
    ctx.font = `600 ${subSize}px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif`;
    while (ctx.measureText(subText).width > 920 && subSize > 20) {
      subSize -= 2;
      ctx.font = `600 ${subSize}px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif`;
    }
    ctx.globalAlpha = 0.90;
    ctx.fillText(subText, 512, 184);
    ctx.globalAlpha = 1.0;
  }

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function createAdStudio({ scene, camera, canvas, dem, raycastRoots, onTeleport, onToast }) {
  const adGroup = new THREE.Group();
  adGroup.name = 'AdStudioRoot';
  scene.add(adGroup);

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e242d, roughness: 0.35, metalness: 0.72 });
  const backingMat = new THREE.MeshStandardMaterial({ color: 0x11151c, roughness: 0.65, metalness: 0.3 });

  let slots = DEFAULT_SLOTS.map((s) => ({ ...s }));
  const meshMap = new Map(); // id -> { group, faceMesh, frameMesh, slot }
  let selectedId = slots[0].id;
  let panelOpen = false;
  let placingMode = false;
  let isNightMode = false;

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  // DOM refs
  const panelEl = document.getElementById('ad-studio-panel');
  const placeBannerEl = document.getElementById('ad-place-banner');
  const slotListEl = document.getElementById('ad-slot-list');
  const offerCardEl = document.getElementById('ad-offer-card');
  const offerTitleEl = document.getElementById('ad-offer-title');
  const offerSubEl = document.getElementById('ad-offer-sub');
  const offerLinkEl = document.getElementById('ad-offer-link');

  const inpEnabled = document.getElementById('ad-enabled');
  const inpLabel = document.getElementById('ad-label');
  const inpMode = document.getElementById('ad-mode');
  const grpText = document.getElementById('ad-group-text');
  const grpImage = document.getElementById('ad-group-image');
  const inpTitle = document.getElementById('ad-title');
  const inpSub = document.getElementById('ad-subtitle');
  const inpBg = document.getElementById('ad-bg');
  const inpFg = document.getElementById('ad-fg');
  const inpGlow = document.getElementById('ad-glow');
  const inpImgUrl = document.getElementById('ad-img-url');
  const inpImgFile = document.getElementById('ad-img-file');
  const inpUrl = document.getElementById('ad-link-url');
  const inpW = document.getElementById('ad-w');
  const inpH = document.getElementById('ad-h');
  const inpY = document.getElementById('ad-y');
  const valW = document.getElementById('ad-w-val');
  const valH = document.getElementById('ad-h-val');
  const valY = document.getElementById('ad-y-val');
  const btnDelete = document.getElementById('ad-btn-delete');
  const presetsWrap = document.getElementById('ad-color-presets');

  function getSelected() {
    return slots.find((s) => s.id === selectedId) || slots[0];
  }

  function saveLocal() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, slots }));
    } catch {
      // Ignore quota exceeded gracefully
    }
  }

  function mergeLoadedSlots(loadedSlots) {
    if (!Array.isArray(loadedSlots)) return;
    const byId = new Map(DEFAULT_SLOTS.map((s) => [s.id, { ...s }]));
    for (const item of loadedSlots) {
      if (!item || !item.id) continue;
      if (byId.has(item.id)) {
        byId.set(item.id, { ...byId.get(item.id), ...item });
      } else {
        byId.set(item.id, { ...item, builtin: false });
      }
    }
    slots = Array.from(byId.values());
  }

  function rebuildSlotMesh(slot) {
    const old = meshMap.get(slot.id);
    if (old) {
      adGroup.remove(old.group);
      old.group.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material && obj.material !== frameMat && obj.material !== backingMat) {
          if (obj.material.map) obj.material.map.dispose();
          obj.material.dispose();
        }
      });
      meshMap.delete(slot.id);
    }

    if (!slot.enabled) return;

    const grp = new THREE.Group();
    const baseY = dem.heightAt(slot.x, slot.z);
    grp.position.set(slot.x, baseY + (Number(slot.yOff) || 4.0), slot.z);
    grp.rotation.y = Number(slot.rotY) || 0;

    const w = Math.max(1.2, Math.min(28, Number(slot.w) || 8.0));
    const h = Math.max(0.6, Math.min(14, Number(slot.h) || 2.0));

    // Sleek dark anodized-aluminum billboard housing & border bezel
    const housing = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, h + 0.24, 0.16), frameMat);
    housing.position.z = -0.06;
    housing.castShadow = true;
    grp.add(housing);

    const back = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.18, h + 0.18), backingMat);
    back.position.z = -0.15;
    back.rotation.y = Math.PI;
    grp.add(back);

    const faceMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.38,
      metalness: 0.04,
      emissive: new THREE.Color(slot.glow ? 0xffffff : 0x000000),
      emissiveIntensity: slot.glow ? (isNightMode ? 0.92 : 0.22) : 0.0,
    });

    const applyTex = (tex) => {
      if (!tex) return;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      faceMat.map = tex;
      if (slot.glow) faceMat.emissiveMap = tex;
      faceMat.needsUpdate = true;
    };

    if (slot.mode === 'image' && slot.imageData) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const tex = new THREE.Texture(img);
        tex.needsUpdate = true;
        applyTex(tex);
      };
      img.onerror = () => {
        applyTex(makeTextBannerTexture(slot.title || slot.label, 'Nepodarilo sa načítať obrázok', slot.bg, slot.fg));
      };
      img.src = slot.imageData;
    } else {
      applyTex(makeTextBannerTexture(slot.title, slot.subtitle, slot.bg, slot.fg));
    }

    const faceMesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), faceMat);
    faceMesh.position.z = 0.035;
    faceMesh.userData.adSlotId = slot.id;
    grp.add(faceMesh);

    adGroup.add(grp);
    meshMap.set(slot.id, { group: grp, faceMesh, faceMat, slot });
  }

  function rebuildAll() {
    for (const s of slots) rebuildSlotMesh(s);
    renderSlotList();
  }

  function renderSlotList() {
    if (!slotListEl) return;
    slotListEl.innerHTML = '';
    for (const s of slots) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ad-slot-item${s.id === selectedId ? ' active' : ''}${s.enabled ? ' on' : ''}`;
      const badge = s.enabled ? '<span class="ad-dot on"></span>' : '<span class="ad-dot"></span>';
      btn.innerHTML = `${badge}<span class="ad-slot-name">${s.label}</span>`;
      btn.addEventListener('click', () => {
        selectedId = s.id;
        syncFormFromSelected();
        renderSlotList();
      });
      slotListEl.appendChild(btn);
    }
  }

  function syncFormFromSelected() {
    const s = getSelected();
    if (!s || !inpLabel) return;
    inpEnabled.checked = !!s.enabled;
    inpLabel.value = s.label || '';
    inpMode.value = s.mode || 'text';
    grpText.classList.toggle('hidden', s.mode === 'image');
    grpImage.classList.toggle('hidden', s.mode !== 'image');
    inpTitle.value = s.title || '';
    inpSub.value = s.subtitle || '';
    inpBg.value = s.bg || '#111827';
    inpFg.value = s.fg || '#ffffff';
    inpGlow.checked = !!s.glow;
    inpImgUrl.value = (s.imageData && !s.imageData.startsWith('data:')) ? s.imageData : '';
    inpUrl.value = s.url || '';
    inpW.value = String(s.w ?? 8.0);
    inpH.value = String(s.h ?? 1.8);
    inpY.value = String(s.yOff ?? 4.2);
    valW.textContent = `${Number(inpW.value).toFixed(1)} m`;
    valH.textContent = `${Number(inpH.value).toFixed(1)} m`;
    valY.textContent = `${Number(inpY.value).toFixed(1)} m`;
    btnDelete.classList.toggle('hidden', !!s.builtin);
  }

  function applyFormChange(autoEnable = false) {
    const s = getSelected();
    if (!s) return;
    if (autoEnable && !s.enabled) {
      s.enabled = true;
      inpEnabled.checked = true;
    } else {
      s.enabled = inpEnabled.checked;
    }
    s.label = inpLabel.value.trim() || s.label;
    s.mode = inpMode.value;
    grpText.classList.toggle('hidden', s.mode === 'image');
    grpImage.classList.toggle('hidden', s.mode !== 'image');
    s.title = inpTitle.value;
    s.subtitle = inpSub.value;
    s.bg = inpBg.value;
    s.fg = inpFg.value;
    s.glow = inpGlow.checked;
    if (s.mode === 'image' && inpImgUrl.value.trim()) {
      s.imageData = inpImgUrl.value.trim();
    }
    s.url = inpUrl.value.trim();
    s.w = parseFloat(inpW.value) || 8.0;
    s.h = parseFloat(inpH.value) || 1.8;
    s.yOff = parseFloat(inpY.value) || 4.2;
    valW.textContent = `${s.w.toFixed(1)} m`;
    valH.textContent = `${s.h.toFixed(1)} m`;
    valY.textContent = `${s.yOff.toFixed(1)} m`;

    rebuildSlotMesh(s);
    renderSlotList();
    saveLocal();
  }

  function setPlacingMode(flag) {
    placingMode = !!flag;
    placeBannerEl?.classList.toggle('hidden', !placingMode);
    canvas.style.cursor = placingMode ? 'crosshair' : '';
    if (placingMode) {
      onToast?.('Klikni na ľubovoľnú stenu budovy v Rimavskej Sobote pre vloženie banneru (Esc = zrušiť)', 3.6);
    }
  }

  function setOpen(flag) {
    panelOpen = !!flag;
    panelEl?.classList.toggle('hidden', !panelOpen);
    document.body.classList.toggle('ad-studio-open', panelOpen);
    document.getElementById('tb-ads')?.classList.toggle('active-pill', panelOpen);
    if (!panelOpen) setPlacingMode(false);
    if (panelOpen) {
      offerCardEl?.classList.add('hidden');
      syncFormFromSelected();
      renderSlotList();
    }
  }

  // Build color preset chips
  if (presetsWrap) {
    presetsWrap.innerHTML = '';
    for (const pr of COLOR_PRESETS) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ad-preset-chip';
      b.style.background = pr.bg;
      b.style.color = pr.fg;
      b.textContent = pr.name;
      b.addEventListener('click', () => {
        inpBg.value = pr.bg;
        inpFg.value = pr.fg;
        applyFormChange(true);
      });
      presetsWrap.appendChild(b);
    }
  }

  // Bind editor form listeners
  inpEnabled?.addEventListener('change', () => applyFormChange(false));
  inpLabel?.addEventListener('input', () => applyFormChange(false));
  inpMode?.addEventListener('change', () => applyFormChange(true));
  inpTitle?.addEventListener('input', () => applyFormChange(true));
  inpSub?.addEventListener('input', () => applyFormChange(true));
  inpBg?.addEventListener('input', () => applyFormChange(true));
  inpFg?.addEventListener('input', () => applyFormChange(true));
  inpGlow?.addEventListener('change', () => applyFormChange(true));
  inpImgUrl?.addEventListener('change', () => {
    const s = getSelected();
    if (s && inpImgUrl.value.trim()) {
      s.imageData = inpImgUrl.value.trim();
      s.mode = 'image';
      inpMode.value = 'image';
      applyFormChange(true);
    }
  });
  inpUrl?.addEventListener('input', () => applyFormChange(false));
  inpW?.addEventListener('input', () => applyFormChange(true));
  inpH?.addEventListener('input', () => applyFormChange(true));
  inpY?.addEventListener('input', () => applyFormChange(true));

  // Image file upload -> crisp auto-resized JPEG dataURL saved right into campaign!
  inpImgFile?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 1024;
        const maxH = 512;
        let tw = img.width;
        let th = img.height;
        const scale = Math.min(1, maxW / tw, maxH / th);
        tw = Math.max(64, Math.round(tw * scale));
        th = Math.max(64, Math.round(th * scale));
        const c = document.createElement('canvas');
        c.width = tw; c.height = th;
        c.getContext('2d').drawImage(img, 0, 0, tw, th);
        const s = getSelected();
        if (s) {
          s.imageData = c.toDataURL('image/jpeg', 0.86);
          s.mode = 'image';
          s.enabled = true;
          // Auto-match aspect ratio cleanly
          s.h = Number(Math.max(0.8, Math.min(8.0, s.w * (th / tw))).toFixed(1));
          syncFormFromSelected();
          rebuildSlotMesh(s);
          renderSlotList();
          saveLocal();
          onToast?.(`Banner "${file.name}" nahratý na budovu!`);
        }
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
    inpImgFile.value = '';
  });

  // Action buttons
  document.getElementById('ad-btn-close')?.addEventListener('click', () => setOpen(false));
  document.getElementById('ad-btn-place')?.addEventListener('click', () => setPlacingMode(!placingMode));
  document.getElementById('ad-btn-cancel-place')?.addEventListener('click', () => setPlacingMode(false));

  document.getElementById('ad-btn-goto')?.addEventListener('click', () => {
    const s = getSelected();
    if (!s) return;
    const vx = s.viewX ?? (s.x + Math.sin(s.rotY) * 14);
    const vz = s.viewZ ?? (s.z + Math.cos(s.rotY) * 14);
    onTeleport?.(vx, vz, s.label);
  });

  btnDelete?.addEventListener('click', () => {
    const s = getSelected();
    if (!s || s.builtin) return;
    s.enabled = false;
    rebuildSlotMesh(s);
    slots = slots.filter((x) => x.id !== s.id);
    selectedId = slots[0].id;
    syncFormFromSelected();
    renderSlotList();
    saveLocal();
    onToast?.('Vlastný banner odstránený');
  });

  // Export campaign JSON
  document.getElementById('ad-btn-export')?.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ version: 1, city: 'Rimavská Sobota', slots }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'rimavska-sobota-reklamy.json';
    a.click();
    URL.revokeObjectURL(a.href);
    onToast?.('Kampaň exportovaná do rimavska-sobota-reklamy.json');
  });

  // Import campaign JSON
  const inpImport = document.getElementById('ad-import-file');
  document.getElementById('ad-btn-import')?.addEventListener('click', () => inpImport?.click());
  inpImport?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        mergeLoadedSlots(parsed.slots || parsed);
        selectedId = slots[0].id;
        rebuildAll();
        syncFormFromSelected();
        saveLocal();
        onToast?.('Reklamná kampaň úspešne načítaná!');
      } catch {
        onToast?.('Chybný JSON súbor kampane');
      }
    };
    reader.readAsText(file);
    inpImport.value = '';
  });

  // Reset all
  document.getElementById('ad-btn-reset')?.addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEY);
    for (const s of slots) { s.enabled = false; rebuildSlotMesh(s); }
    slots = DEFAULT_SLOTS.map((s) => ({ ...s }));
    selectedId = slots[0].id;
    rebuildAll();
    syncFormFromSelected();
    onToast?.('Všetky reklamné plochy zresetované');
  });

  document.getElementById('ad-offer-close')?.addEventListener('click', () => {
    offerCardEl?.classList.add('hidden');
  });

  // 3D Canvas Click Handler:
  //  - In Placing Mode: Raycast ANY of the 5,664 Rimavská Sobota building walls & snap a new 3D banner!
  //  - In Play Mode: Clicking an active banner opens its client offer card (or selects it if AdStudio is open)!
  function handleCanvasClick(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);

    if (placingMode) {
      const hits = raycaster.intersectObjects(raycastRoots, true);
      // Find first vertical-ish building wall hit (avoid flat ground / sky!)
      const wallHit = hits.find((h) => {
        if (!h.face || h.distance > 180) return false;
        const n = h.face.normal.clone().transformDirection(h.object.matrixWorld).normalize();
        return Math.abs(n.y) < 0.45;
      });
      if (!wallHit) {
        onToast?.('Klikni priamo na zvislú stenu budovy (nie na zem alebo oblohu)');
        return true;
      }
      const n = wallHit.face.normal.clone().transformDirection(wallHit.object.matrixWorld).normalize();
      const px = wallHit.point.x + n.x * 0.22;
      const pz = wallHit.point.z + n.z * 0.22;
      const groundY = dem.heightAt(px, pz);
      const yOff = Math.max(1.8, Math.min(28.0, wallHit.point.y - groundY));
      const rotY = Math.atan2(n.x, n.z);

      const id = `custom_${Date.now()}`;
      const num = slots.filter((s) => !s.builtin).length + 1;
      const newSlot = {
        id,
        label: `Vlastný banner #${num}`,
        builtin: false,
        enabled: true,
        x: Number(px.toFixed(2)),
        z: Number(pz.toFixed(2)),
        yOff: Number(yOff.toFixed(1)),
        rotY: Number(rotY.toFixed(3)),
        w: 6.4,
        h: 2.2,
        viewX: Number((px + n.x * 13).toFixed(1)),
        viewZ: Number((pz + n.z * 13).toFixed(1)),
        mode: 'text',
        title: 'VAŠA FIRMA • RIMAVSKÁ SOBOTA',
        subtitle: 'Uprav tento nápis alebo nahraj vlastný banner vpravo',
        bg: '#111827',
        fg: '#facc15',
        glow: true,
        imageData: '',
        url: '',
      };
      slots.push(newSlot);
      selectedId = id;
      setPlacingMode(false);
      rebuildSlotMesh(newSlot);
      syncFormFromSelected();
      renderSlotList();
      saveLocal();
      onToast?.('Banner umiestnený na budovu! Uprav text alebo nahraj obrázok vpravo.');
      return true;
    }

    // Check clicks on active 3D ad banners
    const adMeshes = Array.from(meshMap.values()).map((m) => m.faceMesh);
    if (adMeshes.length > 0) {
      const adHits = raycaster.intersectObjects(adMeshes, false);
      if (adHits.length > 0 && adHits[0].distance < 120) {
        const hitId = adHits[0].object.userData.adSlotId;
        const slot = slots.find((s) => s.id === hitId);
        if (slot) {
          if (panelOpen) {
            selectedId = slot.id;
            syncFormFromSelected();
            renderSlotList();
            return true;
          }
          // Show clean interactive sponsor offer card in play mode!
          if (offerCardEl) {
            offerTitleEl.textContent = slot.title || slot.label;
            offerSubEl.textContent = slot.subtitle || slot.label;
            if (slot.url) {
              offerLinkEl.href = slot.url.startsWith('http') ? slot.url : `https://${slot.url}`;
              offerLinkEl.classList.remove('hidden');
            } else {
              offerLinkEl.classList.add('hidden');
            }
            offerCardEl.classList.remove('hidden');
            return true;
          }
        }
      }
    }
    return false;
  }

  function setNight(flag) {
    isNightMode = !!flag;
    for (const { faceMat, slot } of meshMap.values()) {
      faceMat.emissiveIntensity = slot.glow ? (isNightMode ? 0.95 : 0.22) : 0.0;
    }
  }

  // Boot: load optional public campaign (/data/rs-ads.json) then overlay user's localStorage edits
  (async () => {
    try {
      const res = await fetch('/data/rs-ads.json');
      if (res.ok) {
        const pub = await res.json();
        mergeLoadedSlots(pub.slots || pub);
      }
    } catch {
      // Optional public file
    }
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        mergeLoadedSlots(parsed.slots || parsed);
      }
    } catch {
      // Ignore corrupt storage
    }
    rebuildAll();
    syncFormFromSelected();
  })();

  return {
    setOpen,
    isOpen: () => panelOpen,
    isPlacing: () => placingMode,
    setPlacingMode,
    handleCanvasClick,
    setNight,
    getSlots: () => slots,
    enableSlot: (id, patch = {}) => {
      const s = slots.find((x) => x.id === id);
      if (!s) return;
      Object.assign(s, patch, { enabled: true });
      selectedId = s.id;
      rebuildSlotMesh(s);
      syncFormFromSelected();
      renderSlotList();
      saveLocal();
    },
  };
}

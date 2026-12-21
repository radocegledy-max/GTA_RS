import * as THREE from 'three';
import catalog50 from '../data/car-catalog50.json' with { type: 'json' };

/**
 * 50-Car Realistic European Vehicle Catalog (src/engine/carCatalog50.js)
 *
 * Uses ONLY our real high-poly 3D GLB car meshes (ZERO extruded soap bars, ZERO AI images!),
 * applying authentic factory OEM metallic/pearl/solid clearcoat paint materials cleanly to
 * the exact isolated body-paint meshes of each GLB while keeping glass, headlights, taillights,
 * tires, brake discs, and interiors 100% realistic.
 */

export const CAR_CATALOG_50 = catalog50;

// Base GLB canonical dimensions & orientations (matched to VEHICLE_SPECS in vehicles.js)
const BASE_META = {
  tesla_m3:     { refLen: 4.68, refWid: 1.85, refHei: 1.44, rotOffsetY: Math.PI },
  mercedes_gle: { refLen: 4.86, refWid: 2.00, refHei: 1.74, rotOffsetY: 0 },
  bmw_e30:      { refLen: 4.35, refWid: 1.68, refHei: 1.38, rotOffsetY: 0 },
  ferrari:      { refLen: 4.53, refWid: 1.94, refHei: 1.21, rotOffsetY: 0 },
};

// Exact isolated paint material names per GLB (verified from GLB binary inspection!)
const PAINT_MAT_MATCHERS = {
  mercedes_gle: (mName) => mName === 'carPaint',
  bmw_e30:      (mName) => mName === 'BMW_E30_M3_PAINT',
  ferrari:      (mName) => mName === 'Body_Color',
  tesla_m3:     (mName) => mName === 'PaletteMaterial002' || mName === 'primary.001' || mName === 'primary.002' || mName === 'satin_red.0',
};

const RIM_MAT_MATCHERS = {
  mercedes_gle: (mName) => mName === 'rims',
  bmw_e30:      (mName) => mName === 'BMW_E30_M3_RIM',
  ferrari:      (mName) => mName === 'metal_gray',
  tesla_m3:     (mName) => mName === 'wheels.0',
};

// Cache one shared MeshPhysicalMaterial per catalog entry (50 total!) for crisp clearcoat & high FPS
const paintMatCache = new Map();
function getPaintMaterial(entry) {
  let mat = paintMatCache.get(entry.id);
  if (!mat) {
    mat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(entry.hex),
      metalness: entry.metalness ?? 0.62,
      roughness: entry.roughness ?? 0.17,
      clearcoat: 0.92,
      clearcoatRoughness: 0.10,
      envMapIntensity: 1.35,
    });
    paintMatCache.set(entry.id, mat);
  }
  return mat;
}

// Weighted deterministic pick table so real Slovak streets have realistic car ratios (mostly sedans/SUVs, rare exotics)
const WEIGHTED_INDICES = [];
for (let i = 0; i < catalog50.length; i++) {
  const w = Math.max(1, catalog50[i].weight || 2);
  for (let k = 0; k < w; k++) WEIGHTED_INDICES.push(i);
}

export function pickWeightedCatalogEntry(seedIndex) {
  // Deterministic multiplicative hash for pleasant visual variety across every parking row
  const h = Math.abs((seedIndex * 2654435761) >>> 0);
  const idx = WEIGHTED_INDICES[h % WEIGHTED_INDICES.length];
  return catalog50[idx];
}

// Shared soft radial contact-shadow material (gives grounded tire contact at 0 shadow-map cost!)
let sharedShadowGeo = null;
let sharedShadowMat = null;
function getContactShadow(len, wid) {
  if (!sharedShadowGeo) {
    sharedShadowGeo = new THREE.PlaneGeometry(1, 1);
    sharedShadowGeo.rotateX(-Math.PI * 0.5);
    const cv = document.createElement('canvas');
    cv.width = 128; cv.height = 128;
    const ctx = cv.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 14, 64, 64, 60);
    g.addColorStop(0, 'rgba(6,10,18,0.68)');
    g.addColorStop(0.65, 'rgba(6,10,18,0.42)');
    g.addColorStop(1, 'rgba(6,10,18,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(cv);
    sharedShadowMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
  }
  const m = new THREE.Mesh(sharedShadowGeo, sharedShadowMat);
  m.scale.set(wid * 1.16, 1, len * 1.12);
  m.position.y = 0.03;
  return m;
}

/**
 * Instantiates a real high-poly 3D GLB car from the 50-car catalog with authentic OEM paint & proportions.
 * Shares GPU geometries across all instances for 60 FPS even with 80+ parked & moving vehicles.
 */
export function buildCatalogCarMesh(gltfAssets, entryOrIdx, { isTraffic = false, isParked = false } = {}) {
  const entry = typeof entryOrIdx === 'number'
    ? catalog50[((entryOrIdx % catalog50.length) + catalog50.length) % catalog50.length]
    : entryOrIdx;
  if (!entry) return null;

  const gltf = gltfAssets?.[entry.base];
  const meta = BASE_META[entry.base];
  if (!gltf?.scene || !meta) return null;

  const wrapper = new THREE.Group();
  wrapper.userData.catalogId = entry.id;
  wrapper.userData.carModel = entry.model;
  wrapper.userData.carColor = entry.colorName;
  wrapper.userData.carPlate = entry.plate;

  const inner = gltf.scene.clone(true);
  const box0 = new THREE.Box3().setFromObject(inner);
  const sz0 = box0.getSize(new THREE.Vector3());
  const maxHoriz = Math.max(sz0.x, sz0.z);
  const baseScale = meta.refLen / Math.max(0.001, maxHoriz);

  // Subtle authentic real-world proportion adjustments per model (capped within ±11% to keep wheels round)
  const sx = THREE.MathUtils.clamp((entry.wid || meta.refWid) / meta.refWid, 0.90, 1.09);
  const sy = THREE.MathUtils.clamp((entry.hei || meta.refHei) / meta.refHei, 0.90, 1.09);
  const sz = THREE.MathUtils.clamp((entry.len || meta.refLen) / meta.refLen, 0.90, 1.09);

  inner.scale.set(baseScale * sx, baseScale * sy, baseScale * sz);
  inner.rotation.y = meta.rotOffsetY;
  inner.updateMatrixWorld(true);

  const box1 = new THREE.Box3().setFromObject(inner);
  const ctr1 = box1.getCenter(new THREE.Vector3());
  inner.position.set(-ctr1.x, -box1.min.y, -ctr1.z);

  const isPaint = PAINT_MAT_MATCHERS[entry.base];
  const isRim = RIM_MAT_MATCHERS[entry.base];
  const paintMat = getPaintMaterial(entry);
  const wheelNodes = [];

  inner.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = false;
      o.receiveShadow = !isTraffic && !isParked;
      o.frustumCulled = true;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const nextMats = mats.map((m) => {
        if (!m) return m;
        const mName = m.name || '';
        if (isPaint && isPaint(mName)) return paintMat;
        // Disable expensive WebGL2 transmission pass cleanly
        if (m.transmission && m.transmission > 0) {
          const cloned = m.clone();
          cloned.transmission = 0;
          cloned.transparent = true;
          cloned.opacity = Math.min(cloned.opacity ?? 1, 0.36);
          cloned.roughness = 0.08;
          cloned.metalness = 0.28;
          return cloned;
        }
        if (isRim && isRim(mName) && entry.rimHex && !m.map) {
          const rm = m.clone();
          rm.color = new THREE.Color(entry.rimHex);
          rm.metalness = 0.78;
          rm.roughness = 0.22;
          return rm;
        }
        return m;
      });
      o.material = Array.isArray(o.material) ? nextMats : nextMats[0];
    }
    if (!isParked) {
      const nm = (o.name || '').toLowerCase();
      if (/wheel_fl|wheel_fr|wheel_rl|wheel_rr|wheel\.fl|wheel\.fr|wheel\.rl|wheel\.rr/.test(nm)) {
        wheelNodes.push(o);
      }
    }
  });

  wrapper.add(inner);
  if (typeof document !== 'undefined') {
    wrapper.add(getContactShadow(entry.len || meta.refLen, entry.wid || meta.refWid));
  }
  return { root: wrapper, wheelNodes, entry };
}

/**
 * Interactive Apple-HIG 50-Car Catalog Inspector Modal (accessible from HUD / Garage)
 */
export function createCarCatalogModal({ onInspectCar } = {}) {
  let modalEl = null;
  let filterBody = 'ALL';
  let searchQ = '';

  function ensureStyles() {
    if (document.getElementById('car50-style')) return;
    const st = document.createElement('style');
    st.id = 'car50-style';
    st.textContent = `
      #car50-modal { position:fixed; inset:0; z-index:265; display:flex; align-items:center; justify-content:center;
        background:rgba(10,14,22,0.68); backdrop-filter:blur(12px); -webkit-backdrop-filter:blur(12px); padding:14px; }
      #car50-modal.hidden { display:none; }
      .car50-card { width:min(1040px,97vw); height:min(88vh,780px); display:flex; flex-direction:column; overflow:hidden;
        background:rgba(18,22,30,0.97); color:#f1f5f9; border:1px solid rgba(255,255,255,0.14); border-radius:18px;
        box-shadow:0 24px 72px rgba(0,0,0,0.65); font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif; }
      .car50-head { display:flex; align-items:center; gap:10px; padding:13px 16px; border-bottom:1px solid rgba(255,255,255,0.1); flex-wrap:wrap; }
      .car50-head h2 { margin:0; font-size:15.5px; font-weight:700; }
      .car50-bar { display:flex; gap:8px; align-items:center; padding:10px 16px; border-bottom:1px solid rgba(255,255,255,0.08); flex-wrap:wrap; }
      .car50-pill { border:1px solid rgba(255,255,255,0.14); background:rgba(255,255,255,0.06); color:#cbd5e1; border-radius:999px;
        padding:5px 11px; font-size:12px; font-weight:600; cursor:pointer; }
      .car50-pill.active { background:#2563eb; border-color:#3b82f6; color:#fff; }
      .car50-grid { flex:1; overflow:auto; padding:14px 16px; display:grid; grid-template-columns:repeat(auto-fill,minmax(220px,1fr)); gap:10px; align-content:start; }
      .car50-item { background:rgba(255,255,255,0.045); border:1px solid rgba(255,255,255,0.1); border-radius:12px; padding:10px 12px;
        display:flex; flex-direction:column; gap:6px; transition:border-color .15s, background .15s; }
      .car50-item:hover { border-color:rgba(96,165,250,0.6); background:rgba(37,99,235,0.12); }
      .car50-paint { height:32px; border-radius:8px; border:1px solid rgba(255,255,255,0.22); position:relative; overflow:hidden;
        box-shadow:inset 0 1px 0 rgba(255,255,255,0.4), inset 0 -10px 16px rgba(0,0,0,0.35); }
      .car50-paint::after { content:''; position:absolute; inset:0; background:linear-gradient(115deg,transparent 20%,rgba(255,255,255,0.32) 44%,transparent 62%); }
      .car50-plate { display:inline-flex; align-items:center; gap:4px; background:#f8fafc; color:#0f172a; font-family:monospace; font-weight:800;
        font-size:11px; padding:2px 6px; border-radius:4px; border:1px solid #94a3b8; }
      .car50-plate::before { content:'SK'; display:inline-block; background:#1d4ed8; color:#fff; font-size:8px; padding:1px 3px; border-radius:2px; }
    `;
    document.head.appendChild(st);
  }

  function render() {
    if (!modalEl) {
      ensureStyles();
      modalEl = document.createElement('div');
      modalEl.id = 'car50-modal';
      modalEl.className = 'hidden';
      modalEl.addEventListener('click', (e) => { if (e.target === modalEl) close(); });
      document.body.appendChild(modalEl);
    }
    const bodies = ['ALL', 'Sedan', 'Liftback', 'Hatchback', 'SUV', 'Crossover', 'Klasika', 'Športové'];
    const q = searchQ.trim().toLowerCase();
    const list = catalog50.filter((c) => {
      if (filterBody !== 'ALL' && c.body !== filterBody) return false;
      if (q && !`${c.model} ${c.colorName} ${c.plate} ${c.body}`.toLowerCase().includes(q)) return false;
      return true;
    });

    modalEl.innerHTML = `
      <div class="car50-card" role="dialog" aria-label="Katalóg 50 reálnych áut v meste">
        <div class="car50-head">
          <h2>🚗 Katalóg 50 reálnych áut (3D GLB + OEM laky)</h2>
          <span style="font-size:12px;color:#94a3b8;">Používané na parkoviskách aj v premávke po Rimavskej Sobote</span>
          <button id="car50-close" style="margin-left:auto;background:rgba(255,255,255,0.1);color:#fff;border:none;border-radius:8px;width:30px;height:30px;cursor:pointer;">✕</button>
        </div>
        <div class="car50-bar">
          <input id="car50-q" type="text" placeholder="Hľadať model, farbu alebo ŠPZ..." value="${searchQ.replace(/"/g, '&quot;')}"
            style="background:rgba(255,255,255,0.07);color:#fff;border:1px solid rgba(255,255,255,0.15);border-radius:8px;padding:6px 10px;font-size:12.5px;min-width:200px;flex:1;">
          ${bodies.map((b) => `<button class="car50-pill ${filterBody === b ? 'active' : ''}" data-body="${b}">${b === 'ALL' ? `Všetkých ${catalog50.length}` : b}</button>`).join('')}
        </div>
        <div class="car50-grid">
          ${list.map((c) => `
            <div class="car50-item">
              <div class="car50-paint" style="background:${c.hex};"></div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <strong style="font-size:13px;color:#f8fafc;">#${String(c.id).padStart(2, '0')} ${c.model}</strong>
                <span style="font-size:10.5px;color:#93c5fd;background:rgba(59,130,246,0.18);padding:2px 6px;border-radius:6px;">${c.body}</span>
              </div>
              <div style="font-size:11.5px;color:#cbd5e1;">${c.colorName}</div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-top:2px;">
                <span class="car50-plate">${c.plate}</span>
                <span style="font-size:11px;color:#94a3b8;">${c.len.toFixed(2)} × ${c.wid.toFixed(2)} m</span>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    modalEl.querySelector('#car50-close').onclick = close;
    const qIn = modalEl.querySelector('#car50-q');
    qIn.oninput = () => { searchQ = qIn.value; render(); modalEl.querySelector('#car50-q')?.focus(); };
    modalEl.querySelectorAll('.car50-pill').forEach((btn) => {
      btn.onclick = () => { filterBody = btn.dataset.body; render(); };
    });
  }

  function open() { render(); modalEl.classList.remove('hidden'); }
  function close() { modalEl?.classList.add('hidden'); }
  return { open, close };
}

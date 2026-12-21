import * as THREE from 'three';
import { parsePdfDesignManual, extractColorsFromText } from './pdfManualParser90.js';

/**
 * AI Kampaň & Higgsfield Billboard Studio (v2 — 3-Tab Pro Studio)
 *  - Tab 1 (Firmy & Dizajnmanuály): Multi-brand PDF/TXT/JSON design manuals, logos, vivid brand colors, custom or AI-invented wild claims
 *  - Tab 2 (Plochy v meste): Full 52-surface real city catalog (15 existing OSM/SRF1 billboards/totems/gable panels + 37 clean windowless činžiak/tower gables — ZERO poles in roads!) with per-surface ON/OFF, brand assignment & 1-click teleport
 *  - Tab 3 (Vizualizér návrhov): Live visual gallery of every generated billboard with Higgsfield AI art + brand logo + headline, per-slot regenerate, teleport & PNG export
 */

const BRANDS_STORAGE_KEY = 'gta_rs_campaign_brands_v2';
const CAMPAIGN_STORAGE_KEY = 'gta_rs_campaign_active_v2';

// Crisp built-in vector SVG logos (data URIs) so default brands ALWAYS show a sharp graphic logo on every billboard!
function svgLogo(svg) {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

const DEFAULT_LOGOS = {
  rsnet: svgLogo(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 72"><rect width="220" height="72" rx="14" fill="#0f2a6d"/><circle cx="38" cy="36" r="20" fill="#8dc63f"/><path d="M29 36h18M38 27l9 9-9 9" stroke="#0f2a6d" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/><text x="68" y="34" font-family="Arial,sans-serif" font-weight="900" font-size="25" fill="#ffffff">RSNET</text><text x="68" y="54" font-family="Arial,sans-serif" font-weight="700" font-size="14" fill="#8dc63f">OPTIKA &amp; TEATRO TV</text></svg>`),
  imm_microdent: svgLogo(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 72"><rect width="240" height="72" rx="14" fill="#161b26"/><polygon points="36,14 54,36 36,58 18,36" fill="#50c6dd"/><circle cx="36" cy="36" r="7" fill="#ffffff"/><text x="66" y="33" font-family="Arial,sans-serif" font-weight="900" font-size="22" fill="#ffffff">microDENT</text><text x="66" y="54" font-family="Arial,sans-serif" font-weight="700" font-size="14" fill="#50c6dd">IMM · iSkin CLINIC</text></svg>`),
  margaretka: svgLogo(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 72"><rect width="240" height="72" rx="14" fill="#0f5c30"/><g transform="translate(36,36)"><circle r="16" fill="#ffffff"/><circle r="8" fill="#facc15"/></g><text x="64" y="32" font-family="Arial,sans-serif" font-weight="900" font-size="19" fill="#ffffff">LEKÁREŇ</text><text x="64" y="54" font-family="Arial,sans-serif" font-weight="900" font-size="20" fill="#facc15">MARGARÉTKA</text></svg>`),
  mimesis: svgLogo(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 72"><rect width="220" height="72" rx="14" fill="#231f1d"/><rect x="18" y="18" width="36" height="36" rx="6" fill="none" stroke="#e08b36" stroke-width="5"/><path d="M26 44V28l10 10 10-10v16" stroke="#faf6f0" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/><text x="66" y="36" font-family="Arial,sans-serif" font-weight="900" font-size="24" fill="#faf6f0">MIMESIS</text><text x="66" y="54" font-family="Arial,sans-serif" font-weight="600" font-size="13" fill="#e08b36">NÁBYTOK &amp; ŠTÚDIO</text></svg>`),
  stk_mysiak: svgLogo(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 230 72"><rect width="230" height="72" rx="14" fill="#991b1b"/><circle cx="36" cy="36" r="19" fill="#fbbf24"/><text x="36" y="42" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="16" fill="#111827">STK</text><text x="66" y="34" font-family="Arial,sans-serif" font-weight="900" font-size="21" fill="#ffffff">U MYŠIAKA</text><text x="66" y="54" font-family="Arial,sans-serif" font-weight="700" font-size="13" fill="#fbbf24">ŠKOLSKÁ 38/A · RS</text></svg>`),
};

const DEFAULT_BRANDS = [
  {
    id: 'rsnet',
    name: 'RSNET & TeatrO',
    tagline: 'Optický internet & TeatrO TV · rsnet.sk',
    primary: '#0f2a6d',
    secondary: '#1d4ed8',
    accent: '#8dc63f',
    text: '#ffffff',
    style: 'futuristický neon-minimalizmus, optické svetelné pruhy, čistá moderná fotografia',
    manualNotes: 'Modrá #1d4ed8 + limetková #8dc63f, čistá bezpätková typografia, hravý odvážny lokálny humor.',
    logoData: DEFAULT_LOGOS.rsnet,
    artWide: '/textures/campaign/rsnet_wide.jpg',
    artTall: '/textures/campaign/rsnet_tall.jpg',
    active: true,
    claims: [
      'OPTIKA RÝCHLEJŠIA AKO KÁVA NA HLAVNOM',
      'TEATRO TV · AJ SUSEDOVA ANTÉNA ZÁVIDÍ',
      'GIGABIT BEZ SEKANIA · AJ KEĎ PRŠÍ NA KURINCI',
    ],
  },
  {
    id: 'imm_microdent',
    name: 'IMM · microDENT & iSkin',
    tagline: 'Hatvaniho 2 · Rimavská Sobota · imm.sk',
    primary: '#161b26',
    secondary: '#263042',
    accent: '#50c6dd',
    text: '#f8fafc',
    style: 'luxusný čistý editorial štýl, kryštálový lesk, tyrkysové akcenty',
    manualNotes: 'Antracitová #161b26 + tyrkysová #50c6dd + biela, elegantné čisté plochy, sebavedomý tón.',
    logoData: DEFAULT_LOGOS.imm_microdent,
    artWide: '/textures/campaign/imm_wide.jpg',
    artTall: '/textures/campaign/imm_tall.jpg',
    active: true,
    claims: [
      'ÚSMEV, KTORÝ OSLNÍ AJ KRUHÁČ NA KOŠICKEJ',
      'MICRODENT · ZUBY ČISTEJŠIE AKO NOVÁ OMIETKA',
      'ISKIN · PLEŤ TAKÁ HLADKÁ, ŽE NEPOTREBUJE FILTER',
    ],
  },
  {
    id: 'margaretka',
    name: 'Lekáreň Margarétka',
    tagline: 'Váš partner pre zdravie · Rimavská Sobota',
    primary: '#0f5c30',
    secondary: '#15803d',
    accent: '#facc15',
    text: '#ffffff',
    style: 'svieži botanický pop-art, slnečné margarétky, optimistický čistý dizajn',
    manualNotes: 'Smaragdová zelená #15803d + slnečná žltá #facc15 + biela, svieža prírodná estetika.',
    logoData: DEFAULT_LOGOS.margaretka,
    artWide: '/textures/campaign/margaretka_wide.jpg',
    artTall: '/textures/campaign/margaretka_tall.jpg',
    active: true,
    claims: [
      'VITAMÍNY, ČO ŤA ZOBUDIA SKÔR AKO BUDÍK',
      'LEKÁREŇ MARGARÉTKA · NA NÁDCHU AJ ZLÚ NÁLADU',
      'IMUNITA DO KAŽDÉHO GEMERSKÉHO POČASIA',
    ],
  },
  {
    id: 'mimesis',
    name: 'Mimesis Nábytok & Štúdio',
    tagline: 'Školská 2418 · Rimavská Sobota',
    primary: '#231f1d',
    secondary: '#3f352e',
    accent: '#e08b36',
    text: '#faf6f0',
    style: 'architektonický teplý minimalizmus, dubové drevo, teplé jantárové svetlo',
    manualNotes: 'Espresso #231f1d + dub/jantár #e08b36 + krémová #faf6f0, dizajnová elegancia.',
    logoData: DEFAULT_LOGOS.mimesis,
    artWide: '/textures/campaign/mimesis_wide.jpg',
    artTall: '/textures/campaign/mimesis_tall.jpg',
    active: false,
    claims: [
      'GAUČ TAKÝ POHODLNÝ, ŽE ZRUŠÍŠ DOVOLENKU',
      'MIMESIS · INTERIÉR, KTORÝ TI POCHVÁLI AJ SVOKRA',
    ],
  },
  {
    id: 'stk_mysiak',
    name: 'STK u Myšiaka',
    tagline: 'Technická kontrola bez čakania · Školská 38/A',
    primary: '#991b1b',
    secondary: '#dc2626',
    accent: '#fbbf24',
    text: '#ffffff',
    style: 'dynamický motorsport pop-poster, F1 energia, chrómové odlesky',
    manualNotes: 'Červená #dc2626 + čierna + žltá #fbbf24, výrazná čitateľná typografia.',
    logoData: DEFAULT_LOGOS.stk_mysiak,
    artWide: '/textures/campaign/stk_wide.jpg',
    artTall: '/textures/campaign/stk_tall.jpg',
    active: false,
    claims: [
      'STK RÝCHLEJŠIA AKO ZASTÁVKA V BOXOCH F1',
      'STK U MYŠIAKA · BEZ STRESU A BEZ ČAKANIA',
    ],
  },
];

const WILD_CONCEPTS = [
  { angle: 'Mestská legenda', art: 'surreal floating giant glossy 3D object above a sunlit European boulevard, bold pop-art editorial photography, ultra crisp studio lighting, zero text' },
  { angle: 'Vesmírny upgrade', art: 'retro-futuristic chrome sculpture with dramatic vibrant neon light beam, high-fashion poster art, crisp graphic composition, vivid studio colors, zero text' },
  { angle: 'Turbo kontrast', art: 'playful miniature architectural diorama meets oversized glossy 3D brand metaphor, bold Swiss graphic design aesthetic, dramatic clean lighting, zero text' },
  { angle: 'Uletený pop-art', art: 'vibrant neo-pop commercial advertising photography, stylized kinetic light ribbons, glossy reflections, humorous unexpected visual metaphor, magazine cover quality, zero text' },
];

function inventWildCampaign(brand, idx) {
  const up = (brand.name || 'ZNAČKA').trim().toUpperCase();
  const presets = [
    `${up} · TAK DOBRÉ, ŽE AJ HOLUBY NA NÁMESTÍ TLIAPKAJÚ`,
    `KEĎ ${up}, TAK NAPLNO · RIMAVSKÁ SOBOTA VIE PREČO`,
    `STOP NUDE · ${up} DÁVA MESTU NOVÝ ŠTÝL`,
    `${up} · JEDINÝ DÔVOD SPOMALIŤ NA MALOHONTSKEJ`,
    `LEVEL UP S ${up} · ULETENÝ ŠTANDARD BEZ KOMPROMISOV`,
    `${up} · AJ V SOBÔTKE POČUŤ, ŽE TO FUNGUJE`,
  ];
  return { claim: presets[idx % presets.length], concept: WILD_CONCEPTS[idx % WILD_CONCEPTS.length] };
}

function buildHiggsfieldPrompt(brand, claim, slot, concept) {
  const orient = slot.h > slot.w ? 'vertical tall building gable megaboard poster (3:4 portrait)' : 'wide landscape outdoor highway billboard poster (16:9)';
  return [
    `Award-winning bold outdoor advertising ${orient} visual artwork for "${brand.name}".`,
    `Creative direction: ${concept.art}.`,
    `Brand design manual palette: dominant ${brand.primary}, secondary ${brand.secondary}, vibrant accent ${brand.accent}.`,
    `Visual style from brand manual: ${brand.style || 'modern European agency poster photography'}.`,
    brand.manualNotes ? `Brand rules: ${brand.manualNotes.slice(0, 320)}.` : '',
    `Visual theme inspired by campaign idea: "${claim}".`,
    `IMPORTANT: Pure striking photography / 3D art visual ONLY with clean lower third for typography overlay, ZERO text, ZERO letters, ZERO words, ZERO watermarks.`,
  ].filter(Boolean).join(' ');
}

function wrapText(ctx, text, maxW, maxLines = 3) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width <= maxW || !cur) cur = test;
    else {
      lines.push(cur);
      cur = w;
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines;
}

function makeFallbackLogoDataUrl(brand) {
  const initials = (brand.name || 'RS').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'RS';
  const safeName = (brand.name || 'ZNAČKA').replace(/[<>&"]/g, '').slice(0, 18).toUpperCase();
  return svgLogo(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 72"><rect width="240" height="72" rx="14" fill="${brand.primary || '#0f172a'}"/><rect x="14" y="14" width="44" height="44" rx="10" fill="${brand.accent || '#facc15'}"/><text x="36" y="43" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="22" fill="#0f172a">${initials}</text><text x="70" y="44" font-family="Arial,sans-serif" font-weight="900" font-size="20" fill="${brand.text || '#ffffff'}">${safeName}</text></svg>`);
}

function renderBillboardCanvas(brand, claim, slot, bgImg = null, logoImg = null, conceptIdx = 0) {
  const portrait = slot.h > slot.w * 1.15;
  const W = portrait ? 768 : 1024;
  const H = portrait ? 1024 : 512;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');

  // 1) Rich Higgsfield AI artwork background (or vibrant brand gradient if custom art not loaded)
  if (bgImg) {
    const scale = Math.max(W / bgImg.width, H / bgImg.height);
    const dw = bgImg.width * scale, dh = bgImg.height * scale;
    ctx.drawImage(bgImg, (W - dw) * 0.5, (H - dh) * 0.5, dw, dh);
    // Editorial gradient scrim so typography pops with 100% contrast while keeping artwork vivid!
    const topScrim = ctx.createLinearGradient(0, 0, 0, H * 0.28);
    topScrim.addColorStop(0, 'rgba(8,12,20,0.52)');
    topScrim.addColorStop(1, 'rgba(8,12,20,0)');
    ctx.fillStyle = topScrim;
    ctx.fillRect(0, 0, W, H * 0.28);

    const botScrim = ctx.createLinearGradient(0, H * 0.44, 0, H);
    botScrim.addColorStop(0, 'rgba(8,12,20,0.0)');
    botScrim.addColorStop(0.52, 'rgba(8,12,20,0.68)');
    botScrim.addColorStop(1, 'rgba(8,12,20,0.92)');
    ctx.fillStyle = botScrim;
    ctx.fillRect(0, H * 0.44, W, H * 0.56);
  } else {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, brand.primary || '#0f2a6d');
    grad.addColorStop(1, brand.secondary || '#1e293b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.globalAlpha = 0.26;
    ctx.fillStyle = brand.accent || '#facc15';
    ctx.beginPath();
    ctx.arc(W * 0.82, H * 0.25, Math.min(W, H) * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Top & bottom brand accent strips
  ctx.fillStyle = brand.accent || '#facc15';
  ctx.fillRect(0, 0, W, portrait ? 16 : 12);

  const pad = portrait ? 46 : 44;
  const topY = portrait ? 46 : 36;

  // 2) Prominent crisp Brand Logo Badge (ALWAYS present!)
  if (logoImg) {
    const maxLH = portrait ? 88 : 74;
    const maxLW = portrait ? 300 : 280;
    const sc = Math.min(maxLW / Math.max(1, logoImg.width), maxLH / Math.max(1, logoImg.height));
    const lw = logoImg.width * sc, lh = logoImg.height * sc;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.beginPath();
    ctx.roundRect(pad - 10, topY - 8, lw + 20, lh + 16, 14);
    ctx.fill();
    ctx.restore();
    ctx.drawImage(logoImg, pad, topY, lw, lh);
  }

  // Small "AI CAMPAIGN" / brand accent pill top-right
  const pillText = (brand.name || 'ZNAČKA').toUpperCase().slice(0, 22);
  ctx.font = `800 ${portrait ? 22 : 18}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  const pw = ctx.measureText(pillText).width + 28;
  ctx.fillStyle = brand.accent || '#facc15';
  ctx.beginPath();
  ctx.roundRect(W - pad - pw, topY + 6, pw, portrait ? 40 : 34, 999);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.textBaseline = 'middle';
  ctx.fillText(pillText, W - pad - pw + 14, topY + 6 + (portrait ? 20 : 17));

  // 3) Punchy Headline Claim
  ctx.textBaseline = 'top';
  const claimSize = portrait ? 62 : 52;
  ctx.font = `900 ${claimSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.fillStyle = '#ffffff';
  const lines = wrapText(ctx, claim.toUpperCase(), W - pad * 2, portrait ? 4 : 3);
  const lineH = claimSize * 1.13;
  const startY = H - pad - 54 - lines.length * lineH;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 16;
  lines.forEach((ln, i) => ctx.fillText(ln, pad, startY + i * lineH));
  ctx.restore();

  // 4) Footer tagline & accent rule
  const footY = H - pad - 30;
  ctx.fillStyle = brand.accent || '#facc15';
  ctx.fillRect(pad, footY - 12, 84, 5);
  ctx.font = `700 ${portrait ? 24 : 20}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.fillText((brand.tagline || 'Rimavská Sobota').slice(0, 64), pad, footY);

  return cv;
}

function loadImg(src) {
  return new Promise((resolve) => {
    if (!src) return resolve(null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function createCampaignStudio90({ scene, dem, adStudio, surfaces = [], onTeleport, onToast }) {
  const root = new THREE.Group();
  root.name = 'CampaignStudio90';
  scene.add(root);

  const allSurfaces = Array.isArray(surfaces) && surfaces.length ? surfaces : [];
  let brands = loadBrands();
  let activeCampaign = loadCampaign();
  let selectedBrandId = brands[0]?.id || '';
  let activeTab = 'brands'; // 'brands' | 'surfaces' | 'visualizer'
  let surfaceDistrictFilter = 'ALL';
  let surfaceSearch = '';
  let busy = false;
  let modalEl = null;

  // Map<surfaceId, { enabled: boolean, brandId: string }> (brandId === '' means auto-rotate active brands)
  let surfacePrefs = loadSurfacePrefs();
  // Map<slotId, dataUrl> for live Visualiser gallery previews!
  const renderedPreviews = new Map();

  function loadBrands() {
    try {
      const raw = localStorage.getItem(BRANDS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) {
          // Ensure built-in Higgsfield arts & logos are attached if missing
          return parsed.map((b) => {
            const def = DEFAULT_BRANDS.find((d) => d.id === b.id);
            return {
              ...b,
              logoData: b.logoData || def?.logoData || '',
              artWide: b.artWide || def?.artWide || '/textures/campaign/rsnet_wide.jpg',
              artTall: b.artTall || def?.artTall || '/textures/campaign/rsnet_tall.jpg',
            };
          });
        }
      }
    } catch {}
    return DEFAULT_BRANDS.map((b) => ({ ...b, claims: [...b.claims] }));
  }

  function saveBrands() {
    try { localStorage.setItem(BRANDS_STORAGE_KEY, JSON.stringify(brands)); } catch {}
  }

  function loadSurfacePrefs() {
    const prefs = {};
    // Default balanced selection: top 14 priority-1 real surfaces (existing billboards + prime clean gables!)
    const sorted = [...allSurfaces].sort((a, b) => (a.priority || 3) - (b.priority || 3));
    const defaultIds = new Set(sorted.slice(0, 14).map((s) => s.id));
    for (const s of allSurfaces) {
      prefs[s.id] = { enabled: defaultIds.has(s.id), brandId: '' };
    }
    try {
      const saved = JSON.parse(localStorage.getItem(CAMPAIGN_STORAGE_KEY + '_prefs') || 'null');
      if (saved && typeof saved === 'object') {
        for (const [id, val] of Object.entries(saved)) {
          if (prefs[id]) prefs[id] = { enabled: !!val.enabled, brandId: val.brandId || '' };
        }
      }
    } catch {}
    return prefs;
  }

  function saveSurfacePrefs() {
    try { localStorage.setItem(CAMPAIGN_STORAGE_KEY + '_prefs', JSON.stringify(surfacePrefs)); } catch {}
  }

  function loadCampaign() {
    try {
      const raw = localStorage.getItem(CAMPAIGN_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return { enabled: false, items: [] };
  }

  function saveCampaign() {
    try {
      const light = {
        enabled: activeCampaign.enabled,
        items: (activeCampaign.items || []).map((it) => ({
          slotId: it.slotId,
          brandId: it.brandId,
          claim: it.claim,
          imageUrl: it.imageUrl && !it.imageUrl.startsWith('data:') ? it.imageUrl : '',
          conceptIdx: it.conceptIdx || 0,
          source: it.source || 'higgsfield',
        })),
      };
      localStorage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(light));
    } catch {}
  }

  function clearMeshes() {
    adStudio?.clearCampaignArt?.();
    renderedPreviews.clear();
    while (root.children.length) {
      const ch = root.children[0];
      root.remove(ch);
      ch.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          const ms = Array.isArray(o.material) ? o.material : [o.material];
          for (const m of ms) {
            if (m.map) m.map.dispose();
            m.dispose();
          }
        }
      });
    }
  }

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x20252d, roughness: 0.45, metalness: 0.65 });

  async function mountSingleItem(item, imgCache) {
    const slot = allSurfaces.find((s) => s.id === item.slotId);
    const brand = brands.find((b) => b.id === item.brandId) || brands[0];
    if (!slot || !brand) return;

    const portrait = slot.h > slot.w * 1.15;
    const artSrc = item.imageUrl || (portrait ? brand.artTall : brand.artWide) || (portrait ? '/textures/campaign/rsnet_tall.jpg' : '/textures/campaign/rsnet_wide.jpg');
    const logoSrc = brand.logoData || makeFallbackLogoDataUrl(brand);

    if (!imgCache.has(artSrc)) imgCache.set(artSrc, await loadImg(artSrc));
    if (!imgCache.has(logoSrc)) imgCache.set(logoSrc, await loadImg(logoSrc));

    const cv = renderBillboardCanvas(brand, item.claim, slot, imgCache.get(artSrc), imgCache.get(logoSrc), item.conceptIdx || 0);
    const previewUrl = cv.toDataURL('image/jpeg', 0.88);
    renderedPreviews.set(slot.id, previewUrl);

    // If this surface is an EXISTING real OSM/SRF1 billboard/gable panel in AdStudio, skin it directly!
    if (slot.existingSlotId && adStudio?.applyCampaignArt) {
      const ok = adStudio.applyCampaignArt(slot.existingSlotId, previewUrl, `${brand.name} · ${item.claim}`, brand.tagline);
      if (ok) return;
    }

    // Otherwise mount sleek flush megaboard directly on the 100% windowless blind gable wall!
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;

    const boardGroup = new THREE.Group();
    boardGroup.userData.slotId = slot.id;
    const gy = dem.heightAt(slot.x, slot.z);
    boardGroup.position.set(slot.x, gy + slot.yOff, slot.z);
    boardGroup.rotation.y = slot.rotY;

    const bw = slot.w, bh = slot.h;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.26, bh + 0.26, 0.16), frameMat);
    boardGroup.add(frame);

    const faceMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.34,
      metalness: 0.04,
      emissive: new THREE.Color('#ffffff'),
      emissiveMap: tex,
      emissiveIntensity: 0.24,
    });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), faceMat);
    face.position.z = 0.095;
    boardGroup.add(face);

    const ledBar = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.86, 0.12, 0.30), frameMat);
    ledBar.position.set(0, bh * 0.5 + 0.20, 0.18);
    boardGroup.add(ledBar);

    root.add(boardGroup);
  }

  async function mountCampaignIn3D() {
    clearMeshes();
    if (!activeCampaign.enabled || !activeCampaign.items?.length) return;
    const imgCache = new Map();
    for (const item of activeCampaign.items) {
      await mountSingleItem(item, imgCache);
    }
  }

  async function callHiggsfieldLive(brand, claim, slot, conceptIdx, hfKey) {
    const concept = WILD_CONCEPTS[conceptIdx % WILD_CONCEPTS.length];
    const prompt = buildHiggsfieldPrompt(brand, claim, slot, concept);
    const aspectRatio = slot.h > slot.w * 1.15 ? '3:4' : '16:9';
    const resp = await fetch('/api/higgsfield-billboard', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(hfKey ? { 'X-Higgsfield-Key': hfKey } : {}),
      },
      body: JSON.stringify({ prompt, aspectRatio }),
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.ok && data.imageUrl) return { ok: true, imageUrl: data.imageUrl };
    return { ok: false, code: data.code || '', error: data.error || 'Chyba Higgsfield API' };
  }

  async function runCampaign({ useHiggsfield = false, autoInvent = false, hfKey = '', onProgress = null } = {}) {
    if (busy) return;
    const activeBrands = brands.filter((b) => b.active);
    if (!activeBrands.length) {
      onToast?.('Vyber aspoň jednu firmu (dizajnmanuál) pre kampaň.');
      return;
    }
    const chosenSlots = allSurfaces.filter((s) => surfacePrefs[s.id]?.enabled);
    if (!chosenSlots.length) {
      onToast?.('V záložke "Plochy v meste" vyber aspoň jednu reklamnú plochu.');
      return;
    }

    busy = true;
    renderModal();
    const items = [];
    let liveHfCount = 0;
    let liveDisabled = false;
    const liveArtByBrandOrient = new Map();

    try {
      for (let i = 0; i < chosenSlots.length; i++) {
        const slot = chosenSlots[i];
        const prefBrandId = surfacePrefs[slot.id]?.brandId;
        const brand = (prefBrandId && brands.find((b) => b.id === prefBrandId)) || activeBrands[i % activeBrands.length];
        const claim = (autoInvent || !brand.claims?.length)
          ? inventWildCampaign(brand, i).claim
          : brand.claims[Math.floor(i / Math.max(1, activeBrands.length)) % brand.claims.length];

        const portrait = slot.h > slot.w * 1.15;
        let imageUrl = portrait ? brand.artTall : brand.artWide;
        let source = 'higgsfield-studio';

        if (useHiggsfield && !liveDisabled) {
          const cacheKey = `${brand.id}_${portrait ? 'tall' : 'wide'}`;
          if (liveArtByBrandOrient.has(cacheKey)) {
            imageUrl = liveArtByBrandOrient.get(cacheKey);
            source = 'higgsfield-live';
          } else {
            onProgress?.(`Higgsfield AI generuje žizošku pre ${brand.name} (${portrait ? 'zvislá' : 'široká'})…`);
            const res = await callHiggsfieldLive(brand, claim, slot, i, hfKey);
            if (res.ok) {
              imageUrl = res.imageUrl;
              liveArtByBrandOrient.set(cacheKey, imageUrl);
              liveHfCount++;
              source = 'higgsfield-live';
            } else {
              if (res.code === 'NO_KEY') {
                liveDisabled = true;
                onProgress?.('Používam predgenerované Higgsfield AI žizošky (pre vlastné živé generovanie zadaj Higgsfield API kľúč)…');
              }
            }
          }
        } else {
          onProgress?.(`Osadzujem ${i + 1}/${chosenSlots.length}: ${brand.name} → ${slot.label}…`);
        }

        items.push({ slotId: slot.id, brandId: brand.id, claim, imageUrl, conceptIdx: i, source });
      }

      activeCampaign = { enabled: true, items };
      saveCampaign();
      await mountCampaignIn3D();
      activeTab = 'visualizer';
      const msg = liveHfCount > 0
        ? `Kampaň nasadená na ${items.length} reálnych plôch (${liveHfCount}× čerstvá Higgsfield AI žizoška)!`
        : `AI kampaň s Higgsfield vizuálmi & logami nasadená na ${items.length} reálnych plôch v meste!`;
      onProgress?.(msg);
      onToast?.(msg);
    } finally {
      busy = false;
      renderModal();
    }
  }

  function buildStylesOnce() {
    if (document.getElementById('cs90-style')) return;
    const st = document.createElement('style');
    st.id = 'cs90-style';
    st.textContent = `
      #cs90-modal { position:fixed; inset:0; z-index:260; display:flex; align-items:center; justify-content:center;
        background:rgba(10,14,22,0.62); backdrop-filter:blur(10px); -webkit-backdrop-filter:blur(10px); padding:14px; }
      #cs90-modal.hidden { display:none; }
      .cs90-card { width:min(1040px, 97vw); height:min(88vh, 760px); overflow:hidden; display:flex; flex-direction:column;
        background:rgba(20,24,32,0.97); color:#f1f5f9; border:1px solid rgba(255,255,255,0.14);
        border-radius:18px; box-shadow:0 24px 64px rgba(0,0,0,0.6); font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif; }
      .cs90-head { display:flex; align-items:center; gap:12px; padding:12px 16px; border-bottom:1px solid rgba(255,255,255,0.1); flex-wrap:wrap; }
      .cs90-head h2 { margin:0; font-size:15px; font-weight:700; white-space:nowrap; }
      .cs90-tabs { display:flex; gap:4px; background:rgba(255,255,255,0.06); padding:3px; border-radius:10px; }
      .cs90-tab { border:none; background:transparent; color:#cbd5e1; font-size:12.5px; font-weight:600; padding:6px 12px; border-radius:8px; cursor:pointer; }
      .cs90-tab.active { background:#2563eb; color:#fff; }
      .cs90-close { margin-left:auto; background:rgba(255,255,255,0.1); color:#fff; border:none; border-radius:8px; width:30px; height:30px; cursor:pointer; font-size:15px; }
      .cs90-body { flex:1; overflow:hidden; display:flex; }
      .cs90-split { display:grid; grid-template-columns:250px 1fr; width:100%; height:100%; overflow:hidden; }
      @media (max-width:740px) { .cs90-split { grid-template-columns:1fr; overflow:auto; } }
      .cs90-side { border-right:1px solid rgba(255,255,255,0.1); padding:12px; display:flex; flex-direction:column; gap:8px; overflow:auto; }
      .cs90-main { padding:14px 18px; display:flex; flex-direction:column; gap:11px; overflow:auto; width:100%; }
      .cs90-brand { display:flex; align-items:center; gap:8px; padding:8px 10px; border-radius:10px; cursor:pointer;
        background:rgba(255,255,255,0.04); border:1px solid transparent; font-size:13px; }
      .cs90-brand.sel { background:rgba(59,130,246,0.22); border-color:rgba(96,165,250,0.6); }
      .cs90-swatch { width:14px; height:14px; border-radius:4px; flex:none; border:1px solid rgba(255,255,255,0.3); }
      .cs90-row { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
      .cs90-colors { display:grid; grid-template-columns:repeat(4,1fr); gap:8px; }
      .cs90-field { display:flex; flex-direction:column; gap:4px; font-size:12px; color:#cbd5e1; }
      .cs90-field input[type="text"], .cs90-field input[type="password"], .cs90-field textarea, .cs90-field select, .cs90-input {
        background:rgba(255,255,255,0.07); color:#fff; border:1px solid rgba(255,255,255,0.15);
        border-radius:8px; padding:7px 9px; font-size:13px; font-family:inherit; }
      .cs90-field textarea { resize:vertical; min-height:64px; }
      .cs90-actions { display:flex; flex-wrap:wrap; gap:8px; align-items:center; padding:11px 16px; border-top:1px solid rgba(255,255,255,0.1); background:rgba(14,17,24,0.95); }
      .cs90-btn { border:none; border-radius:10px; padding:8px 13px; font-size:12.5px; font-weight:600; cursor:pointer; color:#fff; background:#2563eb; }
      .cs90-btn.hf { background:linear-gradient(135deg,#7c3aed,#ec4899); }
      .cs90-btn.ghost { background:rgba(255,255,255,0.1); }
      .cs90-btn.danger { background:#b91c1c; }
      .cs90-btn.sm { padding:5px 9px; font-size:11.5px; border-radius:8px; }
      .cs90-btn:disabled { opacity:0.5; cursor:not-allowed; }
      .cs90-drop { border:1.5px dashed rgba(148,163,184,0.45); border-radius:10px; padding:10px 12px; cursor:pointer;
        background:rgba(255,255,255,0.04); transition:border-color .15s, background .15s; display:flex; align-items:center; gap:10px; }
      .cs90-drop:hover, .cs90-drop.over { border-color:#60a5fa; background:rgba(59,130,246,0.16); }
      .cs90-pdf-card { display:flex; align-items:center; gap:10px; padding:8px 10px; border-radius:10px;
        background:rgba(34,197,94,0.12); border:1px solid rgba(74,222,128,0.35); font-size:12px; }
      .cs90-pdf-thumb { width:44px; height:58px; object-fit:cover; border-radius:6px; border:1px solid rgba(255,255,255,0.2); flex:none; background:#fff; }
      .cs90-surf-list { display:flex; flex-direction:column; gap:6px; }
      .cs90-surf-row { display:grid; grid-template-columns:24px 1fr 170px 84px; gap:8px; align-items:center;
        padding:8px 10px; border-radius:10px; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); font-size:12.5px; }
      .cs90-surf-row.on { background:rgba(37,99,235,0.14); border-color:rgba(96,165,250,0.4); }
      .cs90-viz-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(290px, 1fr)); gap:12px; }
      .cs90-viz-card { background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.12); border-radius:12px; overflow:hidden; display:flex; flex-direction:column; }
      .cs90-viz-img { width:100%; aspect-ratio:16/10; object-fit:contain; background:#0b0f17; display:block; }
      .cs90-viz-meta { padding:10px 12px; display:flex; flex-direction:column; gap:6px; font-size:12px; }
      .cs90-status { font-size:12px; color:#93c5fd; margin-left:auto; }
    `;
    document.head.appendChild(st);
  }

  function ensureModal() {
    if (modalEl) return modalEl;
    buildStylesOnce();
    modalEl = document.createElement('div');
    modalEl.id = 'cs90-modal';
    modalEl.className = 'hidden';
    modalEl.addEventListener('click', (e) => { if (e.target === modalEl) close(); });
    document.body.appendChild(modalEl);
    return modalEl;
  }

  function renderModal() {
    const el = ensureModal();
    const cur = brands.find((b) => b.id === selectedBrandId) || brands[0];
    if (!cur) return;
    selectedBrandId = cur.id;
    const savedHfKey = sessionStorage.getItem('gta_rs_hf_key') || '';
    const selectedCount = allSurfaces.filter((s) => surfacePrefs[s.id]?.enabled).length;
    const districts = [...new Set(allSurfaces.map((s) => s.district))].sort();

    let bodyHtml = '';

    if (activeTab === 'brands') {
      bodyHtml = `
        <div class="cs90-split">
          <div class="cs90-side">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#94a3b8;font-weight:700;">Dizajnmanuály firiem</div>
            <div style="display:flex;flex-direction:column;gap:6px;">
              ${brands.map((b) => `
                <div class="cs90-brand ${b.id === cur.id ? 'sel' : ''}" data-id="${b.id}">
                  <input type="checkbox" class="cs90-chk" data-id="${b.id}" ${b.active ? 'checked' : ''} title="Zaradiť firmu do kampane">
                  <span class="cs90-swatch" style="background:linear-gradient(135deg,${b.primary},${b.accent})"></span>
                  <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${b.name}</span>
                </div>
              `).join('')}
            </div>
            <button class="cs90-btn ghost" id="cs90-add-brand" style="margin-top:4px;">+ Pridať firmu / dizajnmanuál</button>
            <div style="margin-top:auto;padding-top:10px;border-top:1px solid rgba(255,255,255,0.08);display:flex;flex-direction:column;gap:8px;">
              <label class="cs90-field">
                <span>Higgsfield API kľúč (voliteľné pre živé generovanie)</span>
                <input type="password" id="cs90-hfkey" placeholder="KEY_ID:KEY_SECRET" value="${savedHfKey.replace(/"/g, '&quot;')}">
              </label>
            </div>
          </div>
          <div class="cs90-main">
            <div class="cs90-row">
              <label class="cs90-field"><span>Názov firmy / značky</span><input type="text" id="cs90-name" value="${cur.name.replace(/"/g, '&quot;')}"></label>
              <label class="cs90-field"><span>Podtitul / web / adresa</span><input type="text" id="cs90-tag" value="${(cur.tagline || '').replace(/"/g, '&quot;')}"></label>
            </div>
            <div class="cs90-colors">
              <label class="cs90-field"><span>Primárna</span><input type="color" id="cs90-c1" value="${cur.primary}"></label>
              <label class="cs90-field"><span>Sekundárna</span><input type="color" id="cs90-c2" value="${cur.secondary}"></label>
              <label class="cs90-field"><span>Akcent</span><input type="color" id="cs90-c3" value="${cur.accent}"></label>
              <label class="cs90-field"><span>Text</span><input type="color" id="cs90-c4" value="${cur.text}"></label>
            </div>
            <div class="cs90-row">
              <div class="cs90-field">
                <span>Logo firmy (PNG / JPG / SVG / WebP)</span>
                <label class="cs90-drop" id="cs90-logo-drop">
                  ${cur.logoData ? `<img src="${cur.logoData}" alt="Logo" style="height:34px;max-width:74px;object-fit:contain;background:#fff;padding:3px;border-radius:6px;">` : '<span style="font-size:20px;">🖼️</span>'}
                  <span style="flex:1;font-size:12px;color:#e2e8f0;">${cur.logoData ? 'Logo pripravené · klikni pre zmenu' : 'Vybrať logo z disku'}</span>
                  <input type="file" id="cs90-logo" accept="image/png,image/jpeg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg" hidden>
                </label>
              </div>
              <div class="cs90-field">
                <span>Dizajnmanuál z disku (PDF / TXT / MD / JSON)</span>
                <label class="cs90-drop" id="cs90-manual-drop">
                  <span style="font-size:20px;">📄</span>
                  <span style="flex:1;font-size:12px;color:#e2e8f0;">Pretiahni sem PDF alebo klikni (aj viac PDF)</span>
                  <input type="file" id="cs90-manual-file" accept="application/pdf,.pdf,text/plain,.txt,.md,.json" multiple hidden>
                </label>
              </div>
            </div>
            ${cur.manualFileName ? `
              <div class="cs90-pdf-card">
                ${cur.manualPreview ? `<img class="cs90-pdf-thumb" src="${cur.manualPreview}" alt="Náhľad PDF">` : '<span style="font-size:24px;">📄</span>'}
                <div style="flex:1;min-width:0;">
                  <div style="font-weight:700;color:#bbf7d0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">✓ ${cur.manualFileName}</div>
                  <div style="color:#cbd5e1;margin-top:2px;">${cur.manualPages ? `${cur.manualPages} strán · ` : ''}Farby a pravidlá automaticky vytiahnuté</div>
                </div>
                <button class="cs90-btn ghost sm" id="cs90-clear-manual">Odstrániť</button>
              </div>
            ` : ''}
            <label class="cs90-field">
              <span>Pravidlá dizajnmanuálu &amp; vizuálny štýl (pre Higgsfield AI)</span>
              <textarea id="cs90-style">${cur.manualNotes || ''}</textarea>
            </label>
            <label class="cs90-field">
              <span>Claimy kampane (každý na nový riadok)</span>
              <textarea id="cs90-claims" style="min-height:80px;">${(cur.claims || []).join('\n')}</textarea>
            </label>
            <div style="display:flex;gap:8px;align-items:center;">
              <button class="cs90-btn ghost" id="cs90-ai-claims">✨ AI vymyslí uletené claimy</button>
              ${brands.length > 1 ? '<button class="cs90-btn ghost" id="cs90-del-brand" style="color:#fca5a5;">Zmazať firmu</button>' : ''}
            </div>
          </div>
        </div>
      `;
    } else if (activeTab === 'surfaces') {
      const q = surfaceSearch.trim().toLowerCase();
      const filtered = allSurfaces.filter((s) => {
        if (surfaceDistrictFilter !== 'ALL' && s.district !== surfaceDistrictFilter) return false;
        if (q && !(`${s.label} ${s.district} ${s.kind}`).toLowerCase().includes(q)) return false;
        return true;
      });
      bodyHtml = `
        <div class="cs90-main">
          <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;">
            <input type="text" id="cs90-surf-q" class="cs90-input" placeholder="Hľadať ulicu alebo plochu..." value="${surfaceSearch.replace(/"/g, '&quot;')}" style="flex:1;min-width:170px;">
            <select id="cs90-surf-dist" class="cs90-input">
              <option value="ALL">Všetky štvrte (${allSurfaces.length})</option>
              ${districts.map((d) => `<option value="${d}" ${surfaceDistrictFilter === d ? 'selected' : ''}>${d}</option>`).join('')}
            </select>
            <button class="cs90-btn ghost sm" id="cs90-preset-12">Kľúčových 12</button>
            <button class="cs90-btn ghost sm" id="cs90-preset-22">Vyvážených 22</button>
            <button class="cs90-btn ghost sm" id="cs90-preset-all">Všetkých ${allSurfaces.length}</button>
            <button class="cs90-btn ghost sm" id="cs90-preset-none">Zrušiť</button>
          </div>
          <div style="font-size:12px;color:#94a3b8;">
            Vybraných <strong style="color:#fff;">${selectedCount} z ${allSurfaces.length}</strong> reálnych plôch (15 existujúcich billboardov/totemov + 37 čistých bezokenných štítov činžiakov — 0 v strede ciest). Ku každej ploche si vieš priradiť konkrétnu firmu:
          </div>
          <div class="cs90-surf-list">
            ${filtered.map((s) => {
              const pref = surfacePrefs[s.id] || { enabled: false, brandId: '' };
              const icon = s.kind.includes('roadside') || s.kind.includes('totem') ? '🛣️' : '🏢';
              return `
                <div class="cs90-surf-row ${pref.enabled ? 'on' : ''}">
                  <input type="checkbox" class="cs90-surf-chk" data-sid="${s.id}" ${pref.enabled ? 'checked' : ''}>
                  <div style="min-width:0;">
                    <div style="font-weight:600;color:#f8fafc;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${icon} ${s.label}</div>
                    <div style="font-size:11px;color:#94a3b8;">${s.district} · ${s.w} × ${s.h} m${s.existingSlotId ? ' · reálny rám v meste' : ' · čistá štítová stena'}</div>
                  </div>
                  <select class="cs90-input cs90-surf-brand" data-sid="${s.id}" style="padding:4px 6px;font-size:12px;">
                    <option value="">Auto (striedať firmy)</option>
                    ${brands.map((b) => `<option value="${b.id}" ${pref.brandId === b.id ? 'selected' : ''}>${b.name}</option>`).join('')}
                  </select>
                  <button class="cs90-btn ghost sm cs90-surf-tp" data-sid="${s.id}">📍 Pozrieť</button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    } else {
      // Tab 3: Vizualizér návrhov!
      const items = activeCampaign.enabled ? (activeCampaign.items || []) : [];
      bodyHtml = `
        <div class="cs90-main">
          ${items.length ? `
            <div style="font-size:12.5px;color:#cbd5e1;">
              Vygenerovaných a osadených <strong style="color:#fff;">${items.length} reálnych billboardov &amp; štítov</strong> s Higgsfield AI grafikou a logami značiek:
            </div>
            <div class="cs90-viz-grid">
              ${items.map((it, idx) => {
                const sl = allSurfaces.find((s) => s.id === it.slotId);
                const br = brands.find((b) => b.id === it.brandId);
                const src = renderedPreviews.get(it.slotId) || '';
                if (!sl) return '';
                return `
                  <div class="cs90-viz-card">
                    ${src ? `<img class="cs90-viz-img" src="${src}" alt="${it.claim}">` : '<div class="cs90-viz-img"></div>'}
                    <div class="cs90-viz-meta">
                      <div style="font-weight:700;color:#f8fafc;">${sl.kind.includes('gable') ? '🏢' : '🛣️'} ${sl.label}</div>
                      <div style="color:#93c5fd;font-size:11.5px;">${br?.name || ''} · ${sl.w} × ${sl.h} m · ${it.source === 'higgsfield-live' ? 'Higgsfield AI Live' : 'Higgsfield Soul AI'}</div>
                      <div style="color:#cbd5e1;font-size:11.5px;">„${it.claim}“</div>
                      <div style="display:flex;gap:6px;margin-top:4px;flex-wrap:wrap;">
                        <button class="cs90-btn ghost sm cs90-viz-tp" data-sid="${sl.id}">📍 Pozrieť v meste</button>
                        <button class="cs90-btn ghost sm cs90-viz-regen" data-idx="${idx}">🔄 Iný claim</button>
                        ${src ? `<a class="cs90-btn ghost sm" href="${src}" download="billboard_${sl.id}.jpg" style="text-decoration:none;">⬇️ PNG</a>` : ''}
                      </div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : `
            <div style="margin:auto;text-align:center;max-width:420px;color:#94a3b8;padding:30px;">
              <div style="font-size:38px;margin-bottom:10px;">🖼️</div>
              <div style="font-size:15px;font-weight:700;color:#f1f5f9;margin-bottom:6px;">Zatiaľ nemáš vygenerovanú kampaň</div>
              <div style="font-size:13px;line-height:1.5;">Klikni dole na <strong>⚡ Nasadiť kampaň s Higgsfield vizuálmi</strong> (okamžite použije naše Higgsfield AI žizošky + logá) alebo na <strong>🚀 Generovať nové cez Higgsfield AI</strong> a tu uvidíš všetky hotové návrhy.</div>
            </div>
          `}
        </div>
      `;
    }

    el.innerHTML = `
      <div class="cs90-card" role="dialog" aria-label="AI Kampaň a Higgsfield Billboardy">
        <div class="cs90-head">
          <h2>🎨 AI Billboardy &amp; Higgsfield Štúdio</h2>
          <div class="cs90-tabs">
            <button class="cs90-tab ${activeTab === 'brands' ? 'active' : ''}" data-tab="brands">1. Firmy &amp; Manuály (${brands.filter((b) => b.active).length})</button>
            <button class="cs90-tab ${activeTab === 'surfaces' ? 'active' : ''}" data-tab="surfaces">2. Plochy v meste (${selectedCount}/${allSurfaces.length})</button>
            <button class="cs90-tab ${activeTab === 'visualizer' ? 'active' : ''}" data-tab="visualizer">3. Vizualizér návrhov (${activeCampaign.enabled ? (activeCampaign.items?.length || 0) : 0})</button>
          </div>
          <button class="cs90-close" id="cs90-close" title="Zavrieť">✕</button>
        </div>
        <div class="cs90-body">${bodyHtml}</div>
        <div class="cs90-actions">
          <button class="cs90-btn hf" id="cs90-run-hf" ${busy ? 'disabled' : ''}>🚀 Generovať nové cez Higgsfield AI</button>
          <button class="cs90-btn" id="cs90-run-fast" ${busy ? 'disabled' : ''}>⚡ Nasadiť kampaň s Higgsfield vizuálmi (${selectedCount} plôch)</button>
          <button class="cs90-btn danger" id="cs90-clear" ${busy || !activeCampaign.enabled ? 'disabled' : ''}>🧹 Vyčistiť plochy</button>
          <span class="cs90-status" id="cs90-status"></span>
        </div>
      </div>
    `;

    const bindBrandInputs = () => {
      if (activeTab !== 'brands') return;
      const nEl = el.querySelector('#cs90-name');
      if (!nEl) return;
      cur.name = nEl.value.trim() || 'Značka';
      cur.tagline = el.querySelector('#cs90-tag').value.trim();
      cur.primary = el.querySelector('#cs90-c1').value;
      cur.secondary = el.querySelector('#cs90-c2').value;
      cur.accent = el.querySelector('#cs90-c3').value;
      cur.text = el.querySelector('#cs90-c4').value;
      cur.manualNotes = el.querySelector('#cs90-style').value.trim();
      cur.claims = el.querySelector('#cs90-claims').value.split('\n').map((s) => s.trim()).filter(Boolean);
      const hfEl = el.querySelector('#cs90-hfkey');
      if (hfEl) sessionStorage.setItem('gta_rs_hf_key', hfEl.value.trim());
      saveBrands();
    };

    el.querySelector('#cs90-close').onclick = close;
    el.querySelectorAll('.cs90-tab').forEach((btn) => {
      btn.onclick = () => {
        bindBrandInputs();
        activeTab = btn.dataset.tab;
        renderModal();
      };
    });

    if (activeTab === 'brands') {
      el.querySelectorAll('.cs90-brand').forEach((row) => {
        row.onclick = (e) => {
          if (e.target.classList.contains('cs90-chk')) return;
          bindBrandInputs();
          selectedBrandId = row.dataset.id;
          renderModal();
        };
      });
      el.querySelectorAll('.cs90-chk').forEach((chk) => {
        chk.onchange = () => {
          const b = brands.find((x) => x.id === chk.dataset.id);
          if (b) { b.active = chk.checked; saveBrands(); }
        };
      });
      el.querySelector('#cs90-add-brand').onclick = () => {
        bindBrandInputs();
        const nid = 'brand_' + Date.now();
        brands.push({
          id: nid,
          name: 'Nová firma',
          tagline: 'Rimavská Sobota',
          primary: '#1d4ed8',
          secondary: '#0f2a6d',
          accent: '#facc15',
          text: '#ffffff',
          style: 'moderný sebavedomý plagát, odvážny vizuál',
          manualNotes: '',
          logoData: '',
          artWide: '/textures/campaign/rsnet_wide.jpg',
          artTall: '/textures/campaign/rsnet_tall.jpg',
          active: true,
          claims: ['NOVÁ KAMPAŇ V RIMAVSKEJ SOBOTE'],
        });
        selectedBrandId = nid;
        saveBrands();
        renderModal();
      };
      const delBtn = el.querySelector('#cs90-del-brand');
      if (delBtn) {
        delBtn.onclick = () => {
          brands = brands.filter((b) => b.id !== cur.id);
          selectedBrandId = brands[0]?.id || '';
          saveBrands();
          renderModal();
        };
      }
      const clearManualBtn = el.querySelector('#cs90-clear-manual');
      if (clearManualBtn) {
        clearManualBtn.onclick = () => {
          bindBrandInputs();
          cur.manualFileName = '';
          cur.manualPages = 0;
          cur.manualPreview = '';
          saveBrands();
          renderModal();
        };
      }
      el.querySelector('#cs90-logo').onchange = (e) => {
        const f = e.target.files?.[0];
        if (!f) return;
        bindBrandInputs();
        const fr = new FileReader();
        fr.onload = () => {
          cur.logoData = String(fr.result || '');
          saveBrands();
          renderModal();
          onToast?.(`Logo pre ${cur.name} načítané.`);
        };
        fr.readAsDataURL(f);
      };

      const handleManualFiles = async (fileList) => {
        const files = [...(fileList || [])].filter(Boolean);
        if (!files.length) return;
        bindBrandInputs();
        const stEl = el.querySelector('#cs90-status');
        for (let idx = 0; idx < files.length; idx++) {
          const f = files[idx];
          const isPdf = f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
          let target = cur;
          if (idx > 0) {
            const nid = 'brand_' + Date.now() + '_' + idx;
            target = {
              id: nid,
              name: f.name.replace(/\.(pdf|txt|md|json)$/i, '').replace(/[_-]+/g, ' ').trim() || `Firma ${idx + 1}`,
              tagline: 'Rimavská Sobota',
              primary: '#1d4ed8',
              secondary: '#0f2a6d',
              accent: '#facc15',
              text: '#ffffff',
              style: 'moderný plagát podľa firemného dizajnmanuálu',
              manualNotes: '',
              logoData: '',
              artWide: '/textures/campaign/imm_wide.jpg',
              artTall: '/textures/campaign/imm_tall.jpg',
              active: true,
              claims: [],
            };
            brands.push(target);
            selectedBrandId = nid;
          }
          if (stEl) stEl.textContent = `Načítavam "${f.name}"…`;
          try {
            if (isPdf) {
              const parsed = await parsePdfDesignManual(f);
              target.manualFileName = parsed.fileName;
              target.manualPages = parsed.pageCount;
              target.manualPreview = parsed.previewDataUrl || '';
              target.manualNotes = parsed.notes;
              if (parsed.primary) target.primary = parsed.primary;
              if (parsed.secondary) target.secondary = parsed.secondary;
              if (parsed.accent) target.accent = parsed.accent;
              if (parsed.textColor) target.text = parsed.textColor;
              if (parsed.fonts?.length) target.style = `firemný štýl (${parsed.fonts.join(', ')}), farby ${parsed.colors.join(', ')}`;
              if ((target.name === 'Nová firma' || idx > 0) && parsed.suggestedName) target.name = parsed.suggestedName;
              if (!target.claims?.length) target.claims = [0, 1, 2].map((k) => inventWildCampaign(target, k).claim);
              onToast?.(`PDF "${f.name}" načítané (${parsed.pageCount} str.${parsed.colors.length ? `, ${parsed.colors.length} farieb` : ''}).`);
            } else {
              const txt = await f.text();
              target.manualFileName = f.name;
              target.manualPages = 0;
              target.manualPreview = '';
              target.manualNotes = txt.slice(0, 1600);
              const hexes = extractColorsFromText(txt);
              if (hexes[0]) target.primary = hexes[0];
              if (hexes[1]) target.accent = hexes[1];
              if (hexes[2]) target.secondary = hexes[2];
              onToast?.(`Dizajnmanuál "${f.name}" načítaný pre ${target.name}.`);
            }
          } catch (err) {
            console.error('Manual load error:', err);
            onToast?.(`Nepodarilo sa prečítať "${f.name}": ${err?.message || 'chyba'}`);
          }
        }
        saveBrands();
        renderModal();
      };

      const manualInput = el.querySelector('#cs90-manual-file');
      manualInput.onchange = (e) => { handleManualFiles(e.target.files); manualInput.value = ''; };
      const manualDrop = el.querySelector('#cs90-manual-drop');
      const cardEl = el.querySelector('.cs90-card');
      for (const z of [manualDrop, cardEl]) {
        z.addEventListener('dragover', (e) => { e.preventDefault(); e.stopPropagation(); manualDrop.classList.add('over'); });
        z.addEventListener('dragleave', () => manualDrop.classList.remove('over'));
        z.addEventListener('drop', (e) => { e.preventDefault(); e.stopPropagation(); manualDrop.classList.remove('over'); if (e.dataTransfer?.files?.length) handleManualFiles(e.dataTransfer.files); });
      }
      el.querySelector('#cs90-ai-claims').onclick = () => {
        bindBrandInputs();
        cur.claims = [0, 1, 2, 3].map((k) => inventWildCampaign(cur, k + Math.floor(Math.random() * 6)).claim);
        saveBrands();
        renderModal();
      };
    } else if (activeTab === 'surfaces') {
      const qInput = el.querySelector('#cs90-surf-q');
      qInput.oninput = () => { surfaceSearch = qInput.value; renderModal(); el.querySelector('#cs90-surf-q')?.focus(); };
      el.querySelector('#cs90-surf-dist').onchange = (e) => { surfaceDistrictFilter = e.target.value; renderModal(); };
      const applyPreset = (count) => {
        const sorted = [...allSurfaces].sort((a, b) => (a.priority || 3) - (b.priority || 3));
        const pick = new Set(sorted.slice(0, count).map((s) => s.id));
        for (const s of allSurfaces) surfacePrefs[s.id] = { ...(surfacePrefs[s.id] || { brandId: '' }), enabled: pick.has(s.id) };
        saveSurfacePrefs();
        renderModal();
      };
      el.querySelector('#cs90-preset-12').onclick = () => applyPreset(12);
      el.querySelector('#cs90-preset-22').onclick = () => applyPreset(22);
      el.querySelector('#cs90-preset-all').onclick = () => applyPreset(allSurfaces.length);
      el.querySelector('#cs90-preset-none').onclick = () => applyPreset(0);
      el.querySelectorAll('.cs90-surf-chk').forEach((chk) => {
        chk.onchange = () => {
          surfacePrefs[chk.dataset.sid] = { ...(surfacePrefs[chk.dataset.sid] || { brandId: '' }), enabled: chk.checked };
          saveSurfacePrefs();
          renderModal();
        };
      });
      el.querySelectorAll('.cs90-surf-brand').forEach((sel) => {
        sel.onchange = () => {
          surfacePrefs[sel.dataset.sid] = { ...(surfacePrefs[sel.dataset.sid] || { enabled: true }), enabled: true, brandId: sel.value };
          saveSurfacePrefs();
          renderModal();
        };
      });
      el.querySelectorAll('.cs90-surf-tp').forEach((btn) => {
        btn.onclick = () => {
          const sl = allSurfaces.find((s) => s.id === btn.dataset.sid);
          if (sl) { close(); onTeleport?.(sl.viewX, sl.viewZ, sl.x, sl.z, sl.label); }
        };
      });
    } else {
      el.querySelectorAll('.cs90-viz-tp').forEach((btn) => {
        btn.onclick = () => {
          const sl = allSurfaces.find((s) => s.id === btn.dataset.sid);
          if (sl) { close(); onTeleport?.(sl.viewX, sl.viewZ, sl.x, sl.z, sl.label); }
        };
      });
      el.querySelectorAll('.cs90-viz-regen').forEach((btn) => {
        btn.onclick = async () => {
          const idx = Number(btn.dataset.idx);
          const it = activeCampaign.items?.[idx];
          if (!it) return;
          const br = brands.find((b) => b.id === it.brandId) || brands[0];
          it.conceptIdx = (it.conceptIdx || 0) + 1;
          it.claim = inventWildCampaign(br, it.conceptIdx).claim;
          saveCampaign();
          await mountCampaignIn3D();
          renderModal();
        };
      });
    }

    el.querySelector('#cs90-run-fast').onclick = () => {
      bindBrandInputs();
      const st = el.querySelector('#cs90-status');
      runCampaign({ useHiggsfield: false, onProgress: (m) => { if (st) st.textContent = m; } });
    };
    el.querySelector('#cs90-run-hf').onclick = () => {
      bindBrandInputs();
      const st = el.querySelector('#cs90-status');
      const hfKey = sessionStorage.getItem('gta_rs_hf_key') || '';
      runCampaign({ useHiggsfield: true, hfKey, onProgress: (m) => { if (st) st.textContent = m; } });
    };
    el.querySelector('#cs90-clear').onclick = () => {
      activeCampaign = { enabled: false, items: [] };
      saveCampaign();
      clearMeshes();
      renderModal();
      onToast?.('Kampaňové billboardy boli vyčistené.');
    };
  }

  function open() {
    renderModal();
    ensureModal().classList.remove('hidden');
  }
  function close() { modalEl?.classList.add('hidden'); }

  if (activeCampaign.enabled && activeCampaign.items?.length) {
    mountCampaignIn3D();
  }

  return {
    open,
    close,
    runCampaign,
    clear: () => { activeCampaign.enabled = false; clearMeshes(); saveCampaign(); },
    getSlots: () => allSurfaces,
    root,
  };
}

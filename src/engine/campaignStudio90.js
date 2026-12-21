import * as THREE from 'three';
import { parsePdfDesignManual, extractColorsFromText } from './pdfManualParser90.js';
import {
  LAYOUT_TEMPLATES,
  FONT_STYLES,
  renderAgencyBillboardCanvas,
  renderRealBillboardCanvas,
} from './billboardRenderer90.js';
import {
  listRealBillboards,
  saveRealBillboard,
  deleteRealBillboard,
  processRealBillboardFile,
} from './realBillboardsStore90.js';

/**
 * Pro Agency OOH Billboard Studio & Real Billboard Manager (v3)
 *  - Tab 1 (Firmy & Dizajnmanuály): Multi-brand PDF/TXT design manuals, custom logos, font & Swiss layout picker,
 *    real AI OOH Copywriter (/api/ai-copywriter), LIVE billboard preview & 2400px HD PNG export
 *  - Tab 2 (Moje reálne billboardy): Drag & drop JPG/PNG/WebP/SVG/PDF real finished billboards (persisted in IndexedDB),
 *    cover/contain fit, per-surface assignment & 1-click auto-mount across Rimavská Sobota (0 AI overlays!)
 *  - Tab 3 (Plochy v meste): All 52 verified city surfaces (15 existing frames + 37 blind gables) with Brand OR Real Billboard picker
 *  - Tab 4 (Vizualizér & Export): Full gallery, full-screen Lightbox, 6-template live switcher, single-slot Higgsfield regen & 2400px HD PNG export
 */

const BRANDS_STORAGE_KEY = 'gta_rs_campaign_brands_v3';
const CAMPAIGN_STORAGE_KEY = 'gta_rs_campaign_active_v3';

function svgLogo(svg) {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

const DEFAULT_LOGOS = {
  rsnet: svgLogo(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 68"><rect x="0" y="6" width="56" height="56" rx="14" fill="#8dc63f"/><path d="M18 34h20M29 23l11 11-11 11" stroke="#091a44" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/><text x="70" y="37" font-family="Montserrat,Arial,sans-serif" font-weight="900" font-size="30" letter-spacing="-0.5" fill="#ffffff">RSNET</text><text x="72" y="56" font-family="Montserrat,Arial,sans-serif" font-weight="700" font-size="13" letter-spacing="1.6" fill="#8dc63f">OPTIKA &amp; TEATRO TV</text></svg>`),
  imm_microdent: svgLogo(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 68"><polygon points="28,8 50,34 28,60 6,34" fill="none" stroke="#50c6dd" stroke-width="4.5"/><circle cx="28" cy="34" r="7" fill="#50c6dd"/><text x="64" y="35" font-family="Montserrat,Arial,sans-serif" font-weight="800" font-size="25" letter-spacing="0.4" fill="#ffffff">microDENT</text><text x="66" y="55" font-family="Montserrat,Arial,sans-serif" font-weight="600" font-size="12.5" letter-spacing="2.2" fill="#50c6dd">IMM · iSkin CLINIC</text></svg>`),
  margaretka: svgLogo(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 290 68"><g transform="translate(30,34)"><circle r="20" fill="#ffffff" opacity="0.96"/><circle r="9.5" fill="#facc15"/></g><text x="64" y="32" font-family="Montserrat,Arial,sans-serif" font-weight="700" font-size="16" letter-spacing="2.6" fill="#d1fae5">LEKÁREŇ</text><text x="64" y="55" font-family="Montserrat,Arial,sans-serif" font-weight="900" font-size="23" letter-spacing="0.5" fill="#ffffff">MARGARÉTKA</text></svg>`),
  mimesis: svgLogo(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 68"><rect x="6" y="10" width="46" height="46" rx="4" fill="none" stroke="#e08b36" stroke-width="3.5"/><path d="M16 44V22l13 13 13-13v22" stroke="#faf6f0" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/><text x="66" y="37" font-family="Georgia,serif" font-weight="700" font-size="28" letter-spacing="2" fill="#faf6f0">MIMESIS</text><text x="68" y="55" font-family="Montserrat,Arial,sans-serif" font-weight="600" font-size="11.5" letter-spacing="2.6" fill="#e08b36">NÁBYTOK &amp; ŠTÚDIO</text></svg>`),
  stk_mysiak: svgLogo(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 270 68"><rect x="2" y="8" width="54" height="52" rx="10" fill="#dfa918"/><text x="29" y="42" text-anchor="middle" font-family="Oswald,Arial,sans-serif" font-weight="700" font-size="22" fill="#14171c">STK</text><text x="68" y="36" font-family="Oswald,Arial,sans-serif" font-weight="700" font-size="28" letter-spacing="1" fill="#ffffff">U MYŠIAKA</text><text x="69" y="54" font-family="Montserrat,Arial,sans-serif" font-weight="700" font-size="12" letter-spacing="1.6" fill="#dfa918">ŠKOLSKÁ 38/A · RS</text></svg>`),
};

const DEFAULT_BRANDS = [
  {
    id: 'rsnet',
    name: 'RSNET & TeatrO',
    tagline: 'rsnet.sk · 047 / 581 11 11',
    primary: '#08173b',
    secondary: '#122b66',
    accent: '#8dc63f',
    text: '#ffffff',
    fontStyle: 'geometric',
    layout: 'auto',
    tone: 'odvazny',
    brief: '1 000 Mbit/s optický internet a TeatrO TV v Rimavskej Sobote bez sekania a bez skrytých poplatkov.',
    manualNotes: 'Hlboká námornícka modrá #08173b + limetková #8dc63f + biela. Čistá geometrická typografia, sebavedomý moderný tech tón.',
    logoData: DEFAULT_LOGOS.rsnet,
    artWide: '/textures/campaign/rsnet_wide.jpg',
    artTall: '/textures/campaign/rsnet_tall.jpg',
    active: true,
    concepts: [
      { kicker: 'OPTIKA NOVEJ GENERÁCIE', headline: 'Rýchlejšie než tvoja ranná káva.', subline: 'Stabilná optika až 1\u00A0000\u00A0Mbit/s + TeatrO TV', badge: '1\u00A0000 MBIT/S', cta: 'rsnet.sk', layout: 'split_editorial' },
      { kicker: 'TEATRO TV + OPTIKA', headline: 'Film bez načítavania. Aj v špičke.', subline: 'Lokálna podpora priamo v Rimavskej Sobote', badge: 'BEZ SEKANIA', cta: 'rsnet.sk · 047/581 11 11', layout: 'swiss_diagonal' },
      { kicker: 'DOMÁCA SIEŤ BEZ KOMPROMISOV', headline: 'Internet, na ktorý sa nesťažuje nikto.', subline: 'Optická prípojka a Wi-Fi 6 v cene', badge: 'WI-FI 6', cta: 'Objednaj na rsnet.sk', layout: 'cinematic_scrim' },
    ],
  },
  {
    id: 'imm_microdent',
    name: 'IMM · microDENT & iSkin',
    tagline: 'Hatvaniho 2 · Rimavská Sobota · imm.sk',
    primary: '#151c26',
    secondary: '#222d3d',
    accent: '#50c6dd',
    text: '#f8fafc',
    fontStyle: 'editorial',
    layout: 'luxury_frame',
    tone: 'premiovy',
    brief: 'Prémiová zubná klinika microDENT a estetická dermatológia iSkin v centre Rimavskej Soboty.',
    manualNotes: 'Antracit #151c26 + tyrkysová #50c6dd + biela. Luxusný čistý editorial štýl bez gýču, špičková medicínska dôvera.',
    logoData: DEFAULT_LOGOS.imm_microdent,
    artWide: '/textures/campaign/imm_wide.jpg',
    artTall: '/textures/campaign/imm_tall.jpg',
    active: true,
    concepts: [
      { kicker: 'MICRODENT · RIMAVSKÁ SOBOTA', headline: 'Úsmev, ktorý nepotrebuje filter.', subline: 'Mikroskopická stomatológia & dentálna hygiena', badge: 'HATVANIHO 2', cta: 'imm.sk · Objednať sa', layout: 'luxury_frame' },
      { kicker: 'ISKIN ESTETICKÁ KLINIKA', headline: 'Prirodzená krása pod lekárskym dohľadom.', subline: 'Moderná laserová dermatológia priamo v RS', badge: 'ISKIN CLINIC', cta: 'Rezervácia na imm.sk', layout: 'split_editorial' },
      { kicker: 'IMM ZDRAVOTNÉ CENTRUM', headline: 'Precíznosť viditeľná na prvý pohľad.', subline: 'Bezbolestné ošetrenie a osobný prístup', badge: '', cta: 'imm.sk · Hatvaniho 2', layout: 'cinematic_scrim' },
    ],
  },
  {
    id: 'margaretka',
    name: 'Lekáreň Margarétka',
    tagline: 'Rimavská Sobota · Odborné poradenstvo každý deň',
    primary: '#0c4d2b',
    secondary: '#136b3c',
    accent: '#facc15',
    text: '#ffffff',
    fontStyle: 'modern',
    layout: 'auto',
    tone: 'premiovy',
    brief: 'Moderná lekáreň v Rimavskej Sobote s osobným poradenstvom, vitamínmi a dermokozmetikou.',
    manualNotes: 'Smaragdová zelená #0c4d2b + slnečná žltá #facc15 + čistá biela. Svieža prírodná dôveryhodná estetika.',
    logoData: DEFAULT_LOGOS.margaretka,
    artWide: '/textures/campaign/margaretka_wide.jpg',
    artTall: '/textures/campaign/margaretka_tall.jpg',
    active: true,
    concepts: [
      { kicker: 'LEKÁREŇ MARGARÉTKA', headline: 'Zdravie, ktoré má v RS svoje meno.', subline: 'Osobná konzultácia, lieky a prémiové vitamíny', badge: 'OTVORENÉ DNES', cta: 'Navštívte nás v RS', layout: 'split_editorial' },
      { kicker: 'IMUNITA & DERMOKOZMETIKA', headline: 'Poradíme skôr, než siahnete po čaji.', subline: 'Odborní farmaceuti s časom pre každého pacienta', badge: 'BEZ ČAKANIA', cta: 'Lekáreň Margarétka RS', layout: 'cinematic_scrim' },
    ],
  },
  {
    id: 'mimesis',
    name: 'Mimesis Nábytok & Štúdio',
    tagline: 'Školská 2418 · Rimavská Sobota · mimesis.sk',
    primary: '#211c19',
    secondary: '#382f29',
    accent: '#e08b36',
    text: '#faf6f0',
    fontStyle: 'editorial',
    layout: 'luxury_frame',
    tone: 'premiovy',
    brief: 'Dizajnový nábytok, sedacie súpravy a interiérové štúdio Mimesis v Rimavskej Sobote.',
    manualNotes: 'Teplé espresso #211c19 + dubový jantár #e08b36 + krémová #faf6f0. Architektonický minimalizmus.',
    logoData: DEFAULT_LOGOS.mimesis,
    artWide: '/textures/campaign/mimesis_wide.jpg',
    artTall: '/textures/campaign/mimesis_tall.jpg',
    active: false,
    concepts: [
      { kicker: 'MIMESIS · INTERIÉROVÉ ŠTÚDIO', headline: 'Domov, z ktorého sa nechce odísť.', subline: 'Dizajnový nábytok a návrhy interiérov na mieru', badge: 'SHOWROOM RS', cta: 'Školská 2418 · mimesis.sk', layout: 'luxury_frame' },
      { kicker: 'KOLEKCIA 2026', headline: 'Poctivé drevo. Nadčasový tvar.', subline: 'Príďte si vyskúšať materiály osobne do štúdia', badge: '', cta: 'mimesis.sk', layout: 'split_editorial' },
    ],
  },
  {
    id: 'stk_mysiak',
    name: 'STK u Myšiaka',
    tagline: 'Školská 38/A · Rimavská Sobota · stkrs.sk',
    primary: '#161a20',
    secondary: '#262d38',
    accent: '#dfa918',
    text: '#ffffff',
    fontStyle: 'condensed',
    layout: 'swiss_diagonal',
    tone: 'akcny',
    brief: 'Technická a emisná kontrola STK u Myšiaka na Školskej 38/A v Rimavskej Sobote — rýchle online objednanie bez čakania.',
    manualNotes: 'Antracitová #161a20 + zlatá žltá #dfa918 + biela. Precízny motorsport/automotive charakter.',
    logoData: DEFAULT_LOGOS.stk_mysiak,
    artWide: '/textures/campaign/stk_wide.jpg',
    artTall: '/textures/campaign/stk_tall.jpg',
    active: false,
    concepts: [
      { kicker: 'TECHNICKÁ & EMISNÁ KONTROLA', headline: 'STK na čas. Bez zbytočného čakania.', subline: 'Online rezervácia presného termínu na Školskej 38/A', badge: 'TK + EK', cta: 'Objednaj na stkrs.sk', layout: 'swiss_diagonal' },
      { kicker: 'STK U MYŠIAKA · ŠKOLSKÁ 38/A', headline: 'Rýchlejšie než zastávka v boxoch.', subline: 'Osobná, dodávková aj motocyklová technická kontrola', badge: 'ONLINE TERMÍN', cta: 'stkrs.sk', layout: 'big_promo' },
    ],
  },
];

function makeFallbackLogoDataUrl(brand) {
  const initials = (brand.name || 'RS').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || 'RS';
  const safeName = (brand.name || 'ZNAČKA').replace(/[<>&"]/g, '').slice(0, 18).toUpperCase();
  return svgLogo(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 260 68"><rect x="2" y="8" width="52" height="52" rx="12" fill="${brand.accent || '#facc15'}"/><text x="28" y="42" text-anchor="middle" font-family="Montserrat,Arial,sans-serif" font-weight="900" font-size="22" fill="#0b1120">${initials}</text><text x="68" y="42" font-family="Montserrat,Arial,sans-serif" font-weight="900" font-size="22" fill="#ffffff">${safeName}</text></svg>`);
}

function buildSmartOfflineConcepts(brand) {
  const name = (brand.name || 'Značka').trim();
  const tag = brand.tagline || 'Rimavská Sobota';
  const tone = brand.tone || 'odvazny';
  if (tone === 'premiovy') {
    return [
      { kicker: name.toUpperCase(), headline: 'Kvalita, ktorú spoznáš na prvý pohľad.', subline: brand.brief?.slice(0, 44) || 'Prémiový štandard priamo v Rimavskej Sobote', badge: 'PRÉMIUM', cta: tag, layout: 'luxury_frame' },
      { kicker: 'NOVÝ ŠTANDARD', headline: 'Menej slov. Viac výsledkov.', subline: 'Poctivé riešenia navrhnuté na mieru', badge: '', cta: tag, layout: 'split_editorial' },
      { kicker: 'RIMAVSKÁ SOBOTA', headline: 'Detail, na ktorom záleží.', subline: 'Overená voľba náročných klientov', badge: '2026', cta: tag, layout: 'cinematic_scrim' },
    ];
  }
  if (tone === 'akcny') {
    return [
      { kicker: 'AKCIOVÁ PONUKA', headline: 'Vyrieš to dnes. Bez čakania.', subline: brand.brief?.slice(0, 44) || 'Rýchlo, férovo a bez zbytočných obkľúk', badge: 'IHNEĎ', cta: tag, layout: 'big_promo' },
      { kicker: name.toUpperCase(), headline: 'Najlepšia voľba v meste.', subline: 'Zastav sa ešte dnes a presvedč sa sám', badge: 'TOP CENA', cta: tag, layout: 'swiss_diagonal' },
      { kicker: 'OVERENÉ V RS', headline: 'Férové podmienky. Jasný výsledok.', subline: 'Všetko vybavíš na jednom mieste', badge: 'GARANCIA', cta: tag, layout: 'split_editorial' },
    ];
  }
  return [
    { kicker: name.toUpperCase(), headline: 'Konečne úroveň, akú si mesto zaslúži.', subline: brand.brief?.slice(0, 44) || 'Odvážny štandard v Rimavskej Sobote', badge: 'NOVINKA', cta: tag, layout: 'split_editorial' },
    { kicker: 'BEZ KOMPROMISOV', headline: 'Zastaví aj tých, čo sa ponáhľajú.', subline: 'Keď chceš výsledok, o ktorom sa hovorí', badge: 'RS TOP', cta: tag, layout: 'swiss_diagonal' },
    { kicker: 'RIMAVSKÁ SOBOTA', headline: 'Lepšie raz zažiť než stokrát počuť.', subline: 'Navštív nás alebo klikni online', badge: '', cta: tag, layout: 'cinematic_scrim' },
  ];
}

function buildHiggsfieldArtPrompt(brand, concept, slot) {
  const portrait = slot ? slot.h > slot.w * 1.1 : false;
  const framing = portrait
    ? 'vertical 3:4 commercial poster photography with generous clean empty negative space in the upper 35% and lower 25% for typography'
    : 'wide 16:9 outdoor Euroboard commercial photography with clean empty solid/soft-focus negative space on the left 48% for typography, main visual hero cleanly framed on the right half';
  const customDir = concept?.artDirection
    ? concept.artDirection
    : `clean high-end European editorial studio photography representing "${brand.name}" (${brand.brief || brand.manualNotes || 'modern premium brand'})`;
  return [
    `Award-winning commercial advertising photography, ${framing}.`,
    `Subject & lighting: ${customDir}.`,
    `Color harmony aligned with brand palette: primary ${brand.primary}, subtle accent ${brand.accent}.`,
    `Shot on Hasselblad / Leica medium format, razor sharp, clean modern European agency art direction (Apple / Audi / Telekom level).`,
    `STRICT RULE: ZERO text, ZERO letters, ZERO words, ZERO logos, ZERO watermarks, ZERO borders, ZERO surreal distorted AI artifacts.`,
  ].join(' ');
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

function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function createCampaignStudio90({ scene, dem, adStudio, surfaces = [], onTeleport, onToast }) {
  const root = new THREE.Group();
  root.name = 'CampaignStudio90';
  scene.add(root);

  const allSurfaces = Array.isArray(surfaces) && surfaces.length ? surfaces : [];
  let brands = loadBrands();
  let realBillboards = [];
  let activeCampaign = loadCampaign();
  let selectedBrandId = brands[0]?.id || '';
  let activeTab = 'brands'; // 'brands' | 'real' | 'surfaces' | 'visualizer'
  let surfaceDistrictFilter = 'ALL';
  let surfaceSearch = '';
  let busy = false;
  let modalEl = null;
  let lightboxUrl = '';
  let lightboxTitle = '';

  // Map<surfaceId, { enabled: boolean, assign: string }>
  // assign: '' (auto brands) | 'brand:<id>' | 'real:<id>'
  let surfacePrefs = loadSurfacePrefs();
  const renderedPreviews = new Map();

  function loadBrands() {
    try {
      const raw = localStorage.getItem(BRANDS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) {
          return parsed.map((b) => {
            const def = DEFAULT_BRANDS.find((d) => d.id === b.id);
            const concepts = Array.isArray(b.concepts) && b.concepts.length
              ? b.concepts
              : (def?.concepts ? def.concepts.map((c) => ({ ...c })) : buildSmartOfflineConcepts(b));
            return {
              ...def,
              ...b,
              fontStyle: b.fontStyle || def?.fontStyle || 'geometric',
              layout: b.layout || def?.layout || 'auto',
              tone: b.tone || def?.tone || 'odvazny',
              logoData: b.logoData || def?.logoData || '',
              artWide: b.artWide || def?.artWide || '/textures/campaign/rsnet_wide.jpg',
              artTall: b.artTall || def?.artTall || '/textures/campaign/rsnet_tall.jpg',
              concepts,
            };
          });
        }
      }
    } catch {}
    return DEFAULT_BRANDS.map((b) => ({ ...b, concepts: b.concepts.map((c) => ({ ...c })) }));
  }

  function saveBrands() {
    try { localStorage.setItem(BRANDS_STORAGE_KEY, JSON.stringify(brands)); } catch {}
  }

  function loadSurfacePrefs() {
    const prefs = {};
    const sorted = [...allSurfaces].sort((a, b) => (a.priority || 3) - (b.priority || 3));
    const defaultIds = new Set(sorted.slice(0, 14).map((s) => s.id));
    for (const s of allSurfaces) {
      prefs[s.id] = { enabled: defaultIds.has(s.id), assign: '' };
    }
    try {
      const saved = JSON.parse(localStorage.getItem(CAMPAIGN_STORAGE_KEY + '_prefs') || 'null');
      if (saved && typeof saved === 'object') {
        for (const [id, val] of Object.entries(saved)) {
          if (prefs[id]) {
            const assign = val.assign || (val.brandId ? `brand:${val.brandId}` : '');
            prefs[id] = { enabled: !!val.enabled, assign };
          }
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
          mode: it.mode || 'ai', // 'ai' | 'real'
          realId: it.realId || '',
          brandId: it.brandId || '',
          concept: it.concept || null,
          layoutOverride: it.layoutOverride || '',
          imageUrl: it.imageUrl && !it.imageUrl.startsWith('data:') ? it.imageUrl : '',
          variantIdx: it.variantIdx || 0,
          source: it.source || 'higgsfield-studio',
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

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e232b, roughness: 0.44, metalness: 0.65 });

  async function renderItemCanvas(item, imgCache, { highRes = false } = {}) {
    const slot = allSurfaces.find((s) => s.id === item.slotId);
    if (!slot) return null;

    if (item.mode === 'real') {
      const rb = realBillboards.find((r) => r.id === item.realId);
      if (!rb) return null;
      if (!imgCache.has(rb.dataUrl)) imgCache.set(rb.dataUrl, await loadImg(rb.dataUrl));
      return renderRealBillboardCanvas(rb, imgCache.get(rb.dataUrl), slot, { highRes });
    }

    const brand = brands.find((b) => b.id === item.brandId) || brands[0];
    if (!brand) return null;
    const portrait = slot.h > slot.w * 1.1;
    const artSrc = item.imageDataUrl || item.imageUrl || (portrait ? brand.artTall : brand.artWide) || '/textures/campaign/rsnet_wide.jpg';
    const logoSrc = brand.logoData || makeFallbackLogoDataUrl(brand);
    if (!imgCache.has(artSrc)) imgCache.set(artSrc, await loadImg(artSrc));
    if (!imgCache.has(logoSrc)) imgCache.set(logoSrc, await loadImg(logoSrc));

    const concept = { ...(item.concept || brand.concepts?.[0] || {}), variantIdx: item.variantIdx || 0 };
    return renderAgencyBillboardCanvas({
      brand,
      concept,
      slot,
      bgImg: imgCache.get(artSrc),
      logoImg: imgCache.get(logoSrc),
      layoutOverride: item.layoutOverride || '',
      highRes,
    });
  }

  async function mountSingleItem(item, imgCache) {
    const slot = allSurfaces.find((s) => s.id === item.slotId);
    if (!slot) return;
    const cv = await renderItemCanvas(item, imgCache, { highRes: false });
    if (!cv) return;

    const previewUrl = cv.toDataURL('image/jpeg', 0.90);
    renderedPreviews.set(slot.id, previewUrl);

    const title = item.mode === 'real'
      ? (realBillboards.find((r) => r.id === item.realId)?.name || 'Reálny billboard')
      : `${brands.find((b) => b.id === item.brandId)?.name || ''} · ${item.concept?.headline || ''}`;

    if (slot.existingSlotId && adStudio?.applyCampaignArt) {
      const ok = adStudio.applyCampaignArt(slot.existingSlotId, previewUrl, title, '');
      if (ok) return;
    }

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
      emissiveIntensity: 0.22,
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

  async function callHiggsfieldLive(brand, concept, slot, hfKey) {
    const prompt = buildHiggsfieldArtPrompt(brand, concept, slot);
    const ratio = slot ? slot.w / Math.max(0.1, slot.h) : 2.1;
    const aspectRatio = ratio < 0.92 ? '3:4' : (ratio > 2.35 ? '21:9' : '16:9');
    const resp = await fetch('/api/higgsfield-billboard', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(hfKey ? { 'X-Higgsfield-Key': hfKey } : {}),
      },
      body: JSON.stringify({ prompt, aspectRatio, inline: true }),
    });
    const data = await resp.json().catch(() => ({}));
    if (resp.ok && (data.imageDataUrl || data.imageUrl)) {
      return { ok: true, imageUrl: data.imageUrl || '', imageDataUrl: data.imageDataUrl || '' };
    }
    return { ok: false, code: data.code || '', error: data.error || 'Chyba Higgsfield API' };
  }

  async function callAiCopywriter(brand, count = 4) {
    try {
      const resp = await fetch('/api/ai-copywriter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brandName: brand.name,
          tagline: brand.tagline,
          manualNotes: brand.manualNotes,
          brief: brand.brief,
          tone: brand.tone || 'odvazny',
          colors: [brand.primary, brand.secondary, brand.accent],
          count,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (data?.ok && Array.isArray(data.concepts) && data.concepts.length) {
        return { concepts: data.concepts, provider: data.provider || 'ai' };
      }
    } catch {}
    return { concepts: buildSmartOfflineConcepts(brand), provider: 'studio' };
  }

  async function runCampaign({ useHiggsfield = false, realOnly = false, hfKey = '', onProgress = null } = {}) {
    if (busy) return;
    const chosenSlots = allSurfaces.filter((s) => surfacePrefs[s.id]?.enabled);
    if (!chosenSlots.length) {
      onToast?.('V záložke "Plochy v meste" vyber aspoň jednu reklamnú plochu.');
      return;
    }
    const activeBrands = brands.filter((b) => b.active);
    if (!realOnly && !activeBrands.length && !realBillboards.length) {
      onToast?.('Vyber aspoň jednu firmu alebo nahraj reálny billboard.');
      return;
    }
    if (realOnly && !realBillboards.length) {
      onToast?.('Najprv nahraj aspoň jeden reálny billboard v záložke "Moje reálne billboardy".');
      return;
    }

    busy = true;
    renderModal();
    const items = [];
    let liveHfCount = 0;
    let liveDisabled = false;
    const liveArtCache = new Map();

    const wideReals = realBillboards.filter((r) => r.orientation === 'wide');
    const tallReals = realBillboards.filter((r) => r.orientation === 'tall');

    try {
      for (let i = 0; i < chosenSlots.length; i++) {
        const slot = chosenSlots[i];
        const assign = surfacePrefs[slot.id]?.assign || '';
        const portrait = slot.h > slot.w * 1.1;

        // 1. Explicit real billboard assignment OR realOnly deployment!
        if (assign.startsWith('real:') || realOnly) {
          let rb = assign.startsWith('real:') ? realBillboards.find((r) => r.id === assign.slice(5)) : null;
          if (!rb) {
            const pool = portrait ? (tallReals.length ? tallReals : realBillboards) : (wideReals.length ? wideReals : realBillboards);
            rb = pool[i % pool.length];
          }
          if (rb) {
            onProgress?.(`Osadzujem reálny billboard ${i + 1}/${chosenSlots.length}: ${rb.name} → ${slot.label}…`);
            items.push({ slotId: slot.id, mode: 'real', realId: rb.id, source: 'user-real' });
            continue;
          }
        }

        // 2. Agency AI Billboard!
        const explicitBrandId = assign.startsWith('brand:') ? assign.slice(6) : '';
        const brand = (explicitBrandId && brands.find((b) => b.id === explicitBrandId))
          || activeBrands[i % Math.max(1, activeBrands.length)]
          || brands[0];
        const cList = brand.concepts?.length ? brand.concepts : buildSmartOfflineConcepts(brand);
        const concept = { ...cList[Math.floor(i / Math.max(1, activeBrands.length)) % cList.length] };

        let imageUrl = portrait ? brand.artTall : brand.artWide;
        let imageDataUrl = '';
        let source = 'higgsfield-studio';

        if (useHiggsfield && !liveDisabled) {
          const cacheKey = `${brand.id}_${portrait ? 'tall' : 'wide'}`;
          if (liveArtCache.has(cacheKey)) {
            const cached = liveArtCache.get(cacheKey);
            imageUrl = cached.imageUrl;
            imageDataUrl = cached.imageDataUrl;
            source = 'higgsfield-live';
          } else {
            onProgress?.(`Higgsfield Soul fotí štúdiový vizuál pre ${brand.name} (${portrait ? 'zvislý' : 'široký'})…`);
            const res = await callHiggsfieldLive(brand, concept, slot, hfKey);
            if (res.ok) {
              imageUrl = res.imageUrl;
              imageDataUrl = res.imageDataUrl;
              liveArtCache.set(cacheKey, res);
              liveHfCount++;
              source = 'higgsfield-live';
            } else if (res.code === 'NO_KEY') {
              liveDisabled = true;
              onProgress?.('Používam štúdiové Higgsfield fotografie (pre živé fotenie zadaj Higgsfield kľúč)…');
            }
          }
        } else {
          onProgress?.(`Skladám agentúrny návrh ${i + 1}/${chosenSlots.length}: ${brand.name} → ${slot.label}…`);
        }

        items.push({
          slotId: slot.id,
          mode: 'ai',
          brandId: brand.id,
          concept,
          layoutOverride: brand.layout === 'auto' ? '' : brand.layout,
          imageUrl,
          imageDataUrl,
          variantIdx: i,
          source,
        });
      }

      activeCampaign = { enabled: true, items };
      saveCampaign();
      await mountCampaignIn3D();
      activeTab = 'visualizer';
      const realCount = items.filter((x) => x.mode === 'real').length;
      const msg = realOnly
        ? `Tvojich ${realCount} reálnych billboardov bolo osadených na vybrané plochy v meste!`
        : liveHfCount > 0
          ? `Agentúrna kampaň nasadená na ${items.length} plôch (${liveHfCount}× čerstvá Higgsfield fotka${realCount ? `, ${realCount}× tvoj reálny` : ''})!`
          : `Agentúrna kampaň nasadená na ${items.length} plôch v meste (exportovateľné v 2400px HD PNG)!`;
      onProgress?.(msg);
      onToast?.(msg);
    } finally {
      busy = false;
      renderModal();
    }
  }

  async function downloadHdPng(item, filename) {
    const imgCache = new Map();
    const cv = await renderItemCanvas(item, imgCache, { highRes: true });
    if (!cv) return;
    const a = document.createElement('a');
    a.href = cv.toDataURL('image/png');
    a.download = filename;
    a.click();
    onToast?.(`Exportované v tlačiarenskom HD rozlíšení (${cv.width}×${cv.height} px)!`);
  }

  async function renderBrandLivePreview(cur) {
    const imgEl = modalEl?.querySelector('#cs90-live-preview-img');
    if (!imgEl || !cur) return;
    const artSrc = cur.artWide || '/textures/campaign/rsnet_wide.jpg';
    const logoSrc = cur.logoData || makeFallbackLogoDataUrl(cur);
    const [bgImg, logoImg] = await Promise.all([loadImg(artSrc), loadImg(logoSrc)]);
    const concept = cur.concepts?.[0] || buildSmartOfflineConcepts(cur)[0];
    const cv = renderAgencyBillboardCanvas({
      brand: cur,
      concept: { ...concept, variantIdx: 0 },
      slot: { w: 5.1, h: 2.4 },
      bgImg,
      logoImg,
      layoutOverride: cur.layout === 'auto' ? (concept.layout || 'split_editorial') : cur.layout,
      highRes: false,
    });
    imgEl.src = cv.toDataURL('image/jpeg', 0.92);
  }

  function buildStylesOnce() {
    if (document.getElementById('cs90-style')) return;
    const st = document.createElement('style');
    st.id = 'cs90-style';
    st.textContent = `
      #cs90-modal { position:fixed; inset:0; z-index:260; display:flex; align-items:center; justify-content:center;
        background:rgba(8,12,20,0.72); backdrop-filter:blur(12px); -webkit-backdrop-filter:blur(12px); padding:12px; }
      #cs90-modal.hidden { display:none; }
      .cs90-card { width:min(1160px, 98vw); height:min(91vh, 840px); overflow:hidden; display:flex; flex-direction:column;
        background:rgba(16,20,28,0.98); color:#f1f5f9; border:1px solid rgba(255,255,255,0.14);
        border-radius:18px; box-shadow:0 28px 80px rgba(0,0,0,0.68); font-family:"Plus Jakarta Sans",-apple-system,BlinkMacSystemFont,sans-serif; }
      .cs90-head { display:flex; align-items:center; gap:10px; padding:12px 16px; border-bottom:1px solid rgba(255,255,255,0.1); flex-wrap:wrap; }
      .cs90-head h2 { margin:0; font-size:15px; font-weight:800; white-space:nowrap; letter-spacing:-0.01em; }
      .cs90-tabs { display:flex; gap:4px; background:rgba(255,255,255,0.06); padding:3px; border-radius:10px; flex-wrap:wrap; }
      .cs90-tab { border:none; background:transparent; color:#cbd5e1; font-size:12px; font-weight:700; padding:6px 11px; border-radius:8px; cursor:pointer; }
      .cs90-tab.active { background:#2563eb; color:#fff; }
      .cs90-close { margin-left:auto; background:rgba(255,255,255,0.1); color:#fff; border:none; border-radius:8px; width:30px; height:30px; cursor:pointer; font-size:15px; }
      .cs90-body { flex:1; overflow:hidden; display:flex; }
      .cs90-split { display:grid; grid-template-columns:240px 1fr; width:100%; height:100%; overflow:hidden; }
      @media (max-width:780px) { .cs90-split { grid-template-columns:1fr; overflow:auto; } }
      .cs90-side { border-right:1px solid rgba(255,255,255,0.1); padding:12px; display:flex; flex-direction:column; gap:8px; overflow:auto; }
      .cs90-main { padding:14px 18px; display:flex; flex-direction:column; gap:12px; overflow:auto; width:100%; }
      .cs90-brand { display:flex; align-items:center; gap:8px; padding:8px 10px; border-radius:10px; cursor:pointer;
        background:rgba(255,255,255,0.04); border:1px solid transparent; font-size:12.5px; }
      .cs90-brand.sel { background:rgba(59,130,246,0.22); border-color:rgba(96,165,250,0.6); }
      .cs90-swatch { width:14px; height:14px; border-radius:4px; flex:none; border:1px solid rgba(255,255,255,0.3); }
      .cs90-row { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
      .cs90-row3 { display:grid; grid-template-columns:1fr 1fr 1fr; gap:10px; }
      .cs90-colors { display:grid; grid-template-columns:repeat(4,1fr); gap:8px; }
      .cs90-field { display:flex; flex-direction:column; gap:4px; font-size:11.5px; color:#cbd5e1; font-weight:600; }
      .cs90-field input[type="text"], .cs90-field input[type="password"], .cs90-field textarea, .cs90-field select, .cs90-input {
        background:rgba(255,255,255,0.07); color:#fff; border:1px solid rgba(255,255,255,0.15);
        border-radius:8px; padding:7px 9px; font-size:12.5px; font-family:inherit; }
      .cs90-field textarea { resize:vertical; min-height:58px; }
      .cs90-actions { display:flex; flex-wrap:wrap; gap:8px; align-items:center; padding:11px 16px; border-top:1px solid rgba(255,255,255,0.1); background:rgba(12,15,22,0.96); }
      .cs90-btn { border:none; border-radius:10px; padding:8px 13px; font-size:12px; font-weight:700; cursor:pointer; color:#fff; background:#2563eb; }
      .cs90-btn.hf { background:linear-gradient(135deg,#7c3aed,#ec4899); }
      .cs90-btn.green { background:#15803d; }
      .cs90-btn.ghost { background:rgba(255,255,255,0.1); }
      .cs90-btn.danger { background:#b91c1c; }
      .cs90-btn.sm { padding:5px 9px; font-size:11.5px; border-radius:8px; }
      .cs90-btn:disabled { opacity:0.5; cursor:not-allowed; }
      .cs90-drop { border:1.5px dashed rgba(148,163,184,0.45); border-radius:12px; padding:11px 13px; cursor:pointer;
        background:rgba(255,255,255,0.04); transition:border-color .15s, background .15s; display:flex; align-items:center; gap:10px; }
      .cs90-drop:hover, .cs90-drop.over { border-color:#60a5fa; background:rgba(59,130,246,0.16); }
      .cs90-live-box { background:#090d14; border:1px solid rgba(255,255,255,0.14); border-radius:12px; overflow:hidden; position:relative; }
      .cs90-live-img { width:100%; aspect-ratio:510/240; object-fit:cover; display:block; cursor:zoom-in; }
      .cs90-concept-card { background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.1); border-radius:10px; padding:9px 11px; display:grid; grid-template-columns:1fr 1fr; gap:7px; }
      .cs90-surf-list { display:flex; flex-direction:column; gap:6px; }
      .cs90-surf-row { display:grid; grid-template-columns:24px 1fr 220px 86px; gap:8px; align-items:center;
        padding:8px 10px; border-radius:10px; background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.08); font-size:12px; }
      .cs90-surf-row.on { background:rgba(37,99,235,0.14); border-color:rgba(96,165,250,0.4); }
      .cs90-viz-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(320px, 1fr)); gap:13px; }
      .cs90-viz-card { background:rgba(255,255,255,0.045); border:1px solid rgba(255,255,255,0.12); border-radius:12px; overflow:hidden; display:flex; flex-direction:column; }
      .cs90-viz-img { width:100%; aspect-ratio:16/9; object-fit:contain; background:#070a10; display:block; cursor:zoom-in; }
      .cs90-viz-meta { padding:10px 12px; display:flex; flex-direction:column; gap:6px; font-size:12px; }
      .cs90-status { font-size:12px; color:#93c5fd; margin-left:auto; }
      .cs90-lightbox { position:fixed; inset:0; z-index:300; background:rgba(4,7,14,0.92); display:flex; flex-direction:column; align-items:center; justify-content:center; padding:24px; gap:12px; }
      .cs90-lightbox img { max-width:95vw; max-height:82vh; border-radius:10px; box-shadow:0 24px 80px rgba(0,0,0,0.85); border:1px solid rgba(255,255,255,0.18); }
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
      const c0 = cur.concepts?.[0] || buildSmartOfflineConcepts(cur)[0];
      bodyHtml = `
        <div class="cs90-split">
          <div class="cs90-side">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#94a3b8;font-weight:800;">Značky &amp; Manuály</div>
            <div style="display:flex;flex-direction:column;gap:5px;">
              ${brands.map((b) => `
                <div class="cs90-brand ${b.id === cur.id ? 'sel' : ''}" data-id="${b.id}">
                  <input type="checkbox" class="cs90-chk" data-id="${b.id}" ${b.active ? 'checked' : ''}>
                  <span class="cs90-swatch" style="background:linear-gradient(135deg,${b.primary},${b.accent})"></span>
                  <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(b.name)}</span>
                </div>
              `).join('')}
            </div>
            <button class="cs90-btn ghost" id="cs90-add-brand" style="margin-top:4px;">+ Nová firma</button>
            <div style="margin-top:auto;padding-top:10px;border-top:1px solid rgba(255,255,255,0.08);display:flex;flex-direction:column;gap:8px;">
              <label class="cs90-field">
                <span>Higgsfield kľúč (voliteľné)</span>
                <input type="password" id="cs90-hfkey" placeholder="Serverový kľúč aktívny" value="${esc(savedHfKey)}">
              </label>
            </div>
          </div>
          <div class="cs90-main">
            <div class="cs90-live-box">
              <img id="cs90-live-preview-img" class="cs90-live-img" alt="Živý náhľad Euroboardu 510×240">
              <div style="position:absolute;right:10px;bottom:10px;display:flex;gap:6px;">
                <button class="cs90-btn sm ghost" id="cs90-live-zoom" style="backdrop-filter:blur(8px);background:rgba(10,14,22,0.72);">🔍 Zväčšiť</button>
                <button class="cs90-btn sm green" id="cs90-live-dl">⬇️ Stiahnuť HD PNG (2400px)</button>
              </div>
            </div>

            <div class="cs90-row">
              <label class="cs90-field"><span>Názov firmy / značky</span><input type="text" id="cs90-name" value="${esc(cur.name)}"></label>
              <label class="cs90-field"><span>Kontakt / Web / CTA na spodnej lište</span><input type="text" id="cs90-tag" value="${esc(cur.tagline)}"></label>
            </div>

            <div class="cs90-colors">
              <label class="cs90-field"><span>Primárna</span><input type="color" id="cs90-c1" value="${cur.primary}"></label>
              <label class="cs90-field"><span>Sekundárna</span><input type="color" id="cs90-c2" value="${cur.secondary}"></label>
              <label class="cs90-field"><span>Akcent</span><input type="color" id="cs90-c3" value="${cur.accent}"></label>
              <label class="cs90-field"><span>Tón AI copywritera</span>
                <select id="cs90-tone">
                  <option value="odvazny" ${cur.tone === 'odvazny' ? 'selected' : ''}>Odvážny &amp; vtipný</option>
                  <option value="premiovy" ${cur.tone === 'premiovy' ? 'selected' : ''}>Prémiový editorial</option>
                  <option value="akcny" ${cur.tone === 'akcny' ? 'selected' : ''}>Akčný &amp; predajný</option>
                  <option value="lokalny" ${cur.tone === 'lokalny' ? 'selected' : ''}>Lokálny RS insight</option>
                </select>
              </label>
            </div>

            <div class="cs90-row">
              <label class="cs90-field"><span>Typografia (tlačové písmo)</span>
                <select id="cs90-font">
                  ${Object.entries(FONT_STYLES).map(([k, v]) => `<option value="${k}" ${cur.fontStyle === k ? 'selected' : ''}>${v.label}</option>`).join('')}
                </select>
              </label>
              <label class="cs90-field"><span>Agentúrna šablóna billboardu</span>
                <select id="cs90-layout">
                  ${LAYOUT_TEMPLATES.map((t) => `<option value="${t.id}" ${cur.layout === t.id ? 'selected' : ''}>${t.label}</option>`).join('')}
                </select>
              </label>
            </div>

            <div class="cs90-row">
              <div class="cs90-field">
                <span>Logo (PNG / SVG / JPG)</span>
                <label class="cs90-drop" id="cs90-logo-drop">
                  ${cur.logoData ? `<img src="${cur.logoData}" alt="Logo" style="height:30px;max-width:86px;object-fit:contain;background:#0f172a;padding:3px 6px;border-radius:6px;">` : '<span>🖼️</span>'}
                  <span style="flex:1;font-size:12px;">${cur.logoData ? 'Nahrať iné logo' : 'Vybrať logo z disku'}</span>
                  <input type="file" id="cs90-logo" accept="image/png,image/jpeg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg" hidden>
                </label>
              </div>
              <div class="cs90-field">
                <span>Dizajnmanuál (PDF / TXT / MD / JSON)</span>
                <label class="cs90-drop" id="cs90-manual-drop">
                  <span>📄</span>
                  <span style="flex:1;font-size:12px;">${cur.manualFileName ? `✓ ${esc(cur.manualFileName)}` : 'Pretiahni sem PDF dizajnmanuál'}</span>
                  <input type="file" id="cs90-manual-file" accept="application/pdf,.pdf,text/plain,.txt,.md,.json" multiple hidden>
                </label>
              </div>
            </div>

            <label class="cs90-field">
              <span>Zadanie kampane / produkt / ponuka (pre AI Copywritera &amp; Higgsfield)</span>
              <textarea id="cs90-brief" style="min-height:46px;">${esc(cur.brief || cur.manualNotes || '')}</textarea>
            </label>

            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <strong style="font-size:12.5px;color:#e2e8f0;">Hlavný návrh textu (OOH pravidlo: 2–6 úderných slov čitateľných pri 70 km/h)</strong>
              <div style="display:flex;gap:6px;">
                <button class="cs90-btn hf sm" id="cs90-ai-copy" ${busy ? 'disabled' : ''}>✨ AI Copywriter vymyslí 3 agentúrne koncepty</button>
                <button class="cs90-btn ghost sm" id="cs90-brand-hf-photo" ${busy ? 'disabled' : ''}>📸 Nová Higgsfield fotka pre značku</button>
              </div>
            </div>

            <div class="cs90-concept-card">
              <label class="cs90-field"><span>Nadtitulok (Kicker)</span><input type="text" id="cs90-kicker" value="${esc(c0.kicker)}"></label>
              <label class="cs90-field"><span>Odznak / Číslo (voliteľné, napr. 1000 Mbit/s)</span><input type="text" id="cs90-badge" value="${esc(c0.badge)}"></label>
              <label class="cs90-field" style="grid-column:1 / -1;"><span>Hlavný Headline (krátky &amp; úderný)</span><input type="text" id="cs90-headline" value="${esc(c0.headline)}"></label>
              <label class="cs90-field"><span>Podtitul / Benefit</span><input type="text" id="cs90-subline" value="${esc(c0.subline)}"></label>
              <label class="cs90-field"><span>Výzva / CTA na lište</span><input type="text" id="cs90-cta" value="${esc(c0.cta || cur.tagline)}"></label>
            </div>

            ${cur.concepts?.length > 1 ? `
              <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                <span style="font-size:11.5px;color:#94a3b8;">Ďalšie varianty v kampani:</span>
                ${cur.concepts.map((c, idx) => `
                  <button class="cs90-btn ghost sm cs90-pick-concept" data-cidx="${idx}" style="${idx === 0 ? 'border:1px solid #60a5fa;' : ''}">#${idx + 1}: ${esc((c.headline || '').slice(0, 26))}</button>
                `).join('')}
              </div>
            ` : ''}
          </div>
        </div>
      `;
    } else if (activeTab === 'real') {
      // Tab 2: USER'S OWN FINISHED REAL BILLBOARDS!
      bodyHtml = `
        <div class="cs90-main">
          <label class="cs90-drop" id="cs90-real-drop" style="padding:22px 18px;justify-content:center;flex-direction:column;text-align:center;">
            <div style="font-size:32px;">📤</div>
            <div style="font-size:14.5px;font-weight:800;color:#f8fafc;">Nahraj svoje hotové reálne billboardy (JPG, PNG, WebP, SVG alebo PDF)</div>
            <div style="font-size:12px;color:#94a3b8;max-width:560px;">
              Pretiahni sem naraz aj 10 hotových súborov. PDF sa automaticky vyrenderuje v 2400px tlačovej kvalite a billboardy sa uložia priamo v prehliadači (zostanú aj po refreshi). Na budovy sa osadia 1:1 bez akýchkoľvek AI textov navyše.
            </div>
            <input type="file" id="cs90-real-input" accept="image/jpeg,image/png,image/webp,image/svg+xml,application/pdf,.jpg,.jpeg,.png,.webp,.svg,.pdf" multiple hidden>
          </label>

          ${realBillboards.length ? `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <div style="font-size:12.5px;color:#cbd5e1;">Nahratých <strong style="color:#fff;">${realBillboards.length} reálnych billboardov</strong>:</div>
              <button class="cs90-btn green" id="cs90-mount-real-all" ${busy ? 'disabled' : ''}>⚡ Osadiť moje reálne billboardy na vybrané plochy (${selectedCount})</button>
            </div>
            <div class="cs90-viz-grid">
              ${realBillboards.map((rb) => `
                <div class="cs90-viz-card">
                  <img class="cs90-viz-img cs90-zoom-real" data-rid="${rb.id}" src="${rb.dataUrl}" alt="${esc(rb.name)}">
                  <div class="cs90-viz-meta">
                    <div style="font-weight:700;color:#f8fafc;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">📁 ${esc(rb.name)}</div>
                    <div style="color:#93c5fd;font-size:11.5px;">${rb.formatLabel} · ${rb.width}×${rb.height} px (pomer ${rb.ratio}:1)</div>
                    <div style="display:flex;gap:6px;align-items:center;margin-top:2px;">
                      <select class="cs90-input cs90-real-fit" data-rid="${rb.id}" style="padding:4px 6px;font-size:11.5px;flex:1;">
                        <option value="cover" ${rb.fit === 'cover' ? 'selected' : ''}>Vyplniť rám (Cover)</option>
                        <option value="contain" ${rb.fit === 'contain' ? 'selected' : ''}>Celý bez orezu (Contain)</option>
                      </select>
                      <button class="cs90-btn ghost sm cs90-del-real" data-rid="${rb.id}" style="color:#fca5a5;">🗑️</button>
                    </div>
                    <div style="display:flex;gap:6px;align-items:center;margin-top:2px;">
                      <select class="cs90-input cs90-real-assign-slot" data-rid="${rb.id}" style="padding:4px 6px;font-size:11.5px;flex:1;">
                        <option value="">Priradiť na konkrétnu plochu…</option>
                        ${allSurfaces.map((s) => `<option value="${s.id}">${esc(s.label)} (${s.w}×${s.h}m)</option>`).join('')}
                      </select>
                      <button class="cs90-btn sm cs90-real-mount-one" data-rid="${rb.id}">📍 Osadiť</button>
                    </div>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : `
            <div style="text-align:center;color:#94a3b8;padding:24px;font-size:13px;">
              Zatiaľ si nenahral žiadny vlastný billboard. Klikni hore alebo sem pretiahni hotové JPG / PNG / PDF súbory.
            </div>
          `}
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
            <input type="text" id="cs90-surf-q" class="cs90-input" placeholder="Hľadať ulicu alebo plochu..." value="${esc(surfaceSearch)}" style="flex:1;min-width:170px;">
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
            Vybraných <strong style="color:#fff;">${selectedCount} z ${allSurfaces.length}</strong> plôch. Každej ploche môžeš priradiť značku alebo priamo tvoj nahratý reálny billboard:
          </div>
          <div class="cs90-surf-list">
            ${filtered.map((s) => {
              const pref = surfacePrefs[s.id] || { enabled: false, assign: '' };
              const icon = s.kind.includes('roadside') || s.kind.includes('totem') ? '🛣️' : '🏢';
              return `
                <div class="cs90-surf-row ${pref.enabled ? 'on' : ''}">
                  <input type="checkbox" class="cs90-surf-chk" data-sid="${s.id}" ${pref.enabled ? 'checked' : ''}>
                  <div style="min-width:0;">
                    <div style="font-weight:700;color:#f8fafc;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${icon} ${esc(s.label)}</div>
                    <div style="font-size:11px;color:#94a3b8;">${esc(s.district)} · ${s.w} × ${s.h} m${s.existingSlotId ? ' · reálny rám' : ' · štítová stena'}</div>
                  </div>
                  <select class="cs90-input cs90-surf-assign" data-sid="${s.id}" style="padding:4px 6px;font-size:11.5px;">
                    <option value="">Auto (striedať firmy)</option>
                    <optgroup label="Firmy (AI Agentúra)">
                      ${brands.map((b) => `<option value="brand:${b.id}" ${pref.assign === `brand:${b.id}` ? 'selected' : ''}>🏢 ${esc(b.name)}</option>`).join('')}
                    </optgroup>
                    ${realBillboards.length ? `
                      <optgroup label="Moje reálne billboardy">
                        ${realBillboards.map((r) => `<option value="real:${r.id}" ${pref.assign === `real:${r.id}` ? 'selected' : ''}>📁 ${esc(r.name)}</option>`).join('')}
                      </optgroup>
                    ` : ''}
                  </select>
                  <button class="cs90-btn ghost sm cs90-surf-tp" data-sid="${s.id}">📍 Pozrieť</button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `;
    } else {
      // Tab 4: Visualizer & 2400px HD PNG Export!
      const items = activeCampaign.enabled ? (activeCampaign.items || []) : [];
      bodyHtml = `
        <div class="cs90-main">
          ${items.length ? `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
              <div style="font-size:12.5px;color:#cbd5e1;">
                Osadených <strong style="color:#fff;">${items.length} billboardov</strong> v Rimavskej Sobote · klikni na obrázok pre full-screen náhľad alebo stiahni tlačové <strong>2400px HD PNG</strong>:
              </div>
            </div>
            <div class="cs90-viz-grid">
              ${items.map((it, idx) => {
                const sl = allSurfaces.find((s) => s.id === it.slotId);
                const br = brands.find((b) => b.id === it.brandId);
                const rb = it.mode === 'real' ? realBillboards.find((r) => r.id === it.realId) : null;
                const src = renderedPreviews.get(it.slotId) || '';
                if (!sl) return '';
                return `
                  <div class="cs90-viz-card">
                    ${src ? `<img class="cs90-viz-img cs90-viz-zoom" data-idx="${idx}" src="${src}" alt="">` : '<div class="cs90-viz-img"></div>'}
                    <div class="cs90-viz-meta">
                      <div style="font-weight:700;color:#f8fafc;">${sl.kind.includes('gable') ? '🏢' : '🛣️'} ${esc(sl.label)}</div>
                      <div style="color:#93c5fd;font-size:11.5px;">
                        ${it.mode === 'real'
                          ? `📁 Reálny billboard: ${esc(rb?.name || '')} · ${sl.w}×${sl.h} m`
                          : `${esc(br?.name || '')} · ${sl.w}×${sl.h} m · ${it.source === 'higgsfield-live' ? 'Higgsfield Live' : 'Higgsfield Studio'}`}
                      </div>
                      ${it.mode !== 'real' ? `<div style="color:#e2e8f0;font-size:12px;font-weight:600;">„${esc(it.concept?.headline || '')}“</div>` : ''}
                      <div style="display:flex;gap:5px;margin-top:4px;flex-wrap:wrap;">
                        <button class="cs90-btn ghost sm cs90-viz-tp" data-sid="${sl.id}">📍 V meste</button>
                        ${it.mode !== 'real' ? `<button class="cs90-btn ghost sm cs90-viz-layout" data-idx="${idx}">🎛️ Šablóna</button>` : ''}
                        ${it.mode !== 'real' ? `<button class="cs90-btn hf sm cs90-viz-hf1" data-idx="${idx}" ${busy ? 'disabled' : ''}>📸 Nová fotka</button>` : ''}
                        <button class="cs90-btn green sm cs90-viz-dl" data-idx="${idx}">⬇️ HD PNG</button>
                      </div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : `
            <div style="margin:auto;text-align:center;max-width:460px;color:#94a3b8;padding:30px;">
              <div style="font-size:40px;margin-bottom:10px;">🎨</div>
              <div style="font-size:15px;font-weight:800;color:#f1f5f9;margin-bottom:6px;">Zatiaľ nemáš nasadenú kampaň</div>
              <div style="font-size:13px;line-height:1.55;">
                Klikni dole na <strong>⚡ Nasadiť agentúrnu kampaň</strong>, na <strong>🚀 Fotit nové cez Higgsfield AI</strong>, alebo v záložke <strong>2. Moje reálne billboardy</strong> nahraj svoje hotové súbory.
              </div>
            </div>
          `}
        </div>
      `;
    }

    el.innerHTML = `
      <div class="cs90-card" role="dialog" aria-label="Pro Agentúrne OOH Billboard Štúdio">
        <div class="cs90-head">
          <h2>🎨 Pro Billboard Štúdio &amp; Higgsfield AI</h2>
          <div class="cs90-tabs">
            <button class="cs90-tab ${activeTab === 'brands' ? 'active' : ''}" data-tab="brands">1. Firmy &amp; Manuály (${brands.filter((b) => b.active).length})</button>
            <button class="cs90-tab ${activeTab === 'real' ? 'active' : ''}" data-tab="real">2. Moje reálne billboardy (${realBillboards.length})</button>
            <button class="cs90-tab ${activeTab === 'surfaces' ? 'active' : ''}" data-tab="surfaces">3. Plochy v meste (${selectedCount}/${allSurfaces.length})</button>
            <button class="cs90-tab ${activeTab === 'visualizer' ? 'active' : ''}" data-tab="visualizer">4. Vizualizér &amp; Export (${activeCampaign.enabled ? (activeCampaign.items?.length || 0) : 0})</button>
          </div>
          <button class="cs90-close" id="cs90-close" title="Zavrieť">✕</button>
        </div>
        <div class="cs90-body">${bodyHtml}</div>
        <div class="cs90-actions">
          <button class="cs90-btn hf" id="cs90-run-hf" ${busy ? 'disabled' : ''}>🚀 Fotiť nové cez Higgsfield AI</button>
          <button class="cs90-btn" id="cs90-run-fast" ${busy ? 'disabled' : ''}>⚡ Nasadiť kampaň do mesta (${selectedCount} plôch)</button>
          ${realBillboards.length ? `<button class="cs90-btn green" id="cs90-run-real" ${busy ? 'disabled' : ''}>📁 Nasadiť moje reálne (${realBillboards.length})</button>` : ''}
          <button class="cs90-btn danger" id="cs90-clear" ${busy || !activeCampaign.enabled ? 'disabled' : ''}>🧹 Vyčistiť</button>
          <span class="cs90-status" id="cs90-status"></span>
        </div>
      </div>
      ${lightboxUrl ? `
        <div class="cs90-lightbox" id="cs90-lightbox">
          <img src="${lightboxUrl}" alt="${esc(lightboxTitle)}">
          <div style="display:flex;gap:10px;align-items:center;">
            <span style="color:#e2e8f0;font-size:13px;font-weight:700;">${esc(lightboxTitle)}</span>
            <button class="cs90-btn ghost sm" id="cs90-lb-close">✕ Zavrieť náhľad</button>
          </div>
        </div>
      ` : ''}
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
      cur.tone = el.querySelector('#cs90-tone').value;
      cur.fontStyle = el.querySelector('#cs90-font').value;
      cur.layout = el.querySelector('#cs90-layout').value;
      cur.brief = el.querySelector('#cs90-brief').value.trim();
      cur.manualNotes = cur.brief;
      if (!cur.concepts?.length) cur.concepts = buildSmartOfflineConcepts(cur);
      cur.concepts[0] = {
        ...cur.concepts[0],
        kicker: el.querySelector('#cs90-kicker').value.trim(),
        badge: el.querySelector('#cs90-badge').value.trim(),
        headline: el.querySelector('#cs90-headline').value.trim(),
        subline: el.querySelector('#cs90-subline').value.trim(),
        cta: el.querySelector('#cs90-cta').value.trim(),
      };
      const hfEl = el.querySelector('#cs90-hfkey');
      if (hfEl) sessionStorage.setItem('gta_rs_hf_key', hfEl.value.trim());
      saveBrands();
    };

    el.querySelector('#cs90-close').onclick = close;
    const lbEl = el.querySelector('#cs90-lightbox');
    if (lbEl) {
      lbEl.onclick = (e) => { if (e.target === lbEl || e.target.id === 'cs90-lb-close') { lightboxUrl = ''; renderModal(); } };
    }
    el.querySelectorAll('.cs90-tab').forEach((btn) => {
      btn.onclick = () => {
        bindBrandInputs();
        activeTab = btn.dataset.tab;
        renderModal();
      };
    });

    if (activeTab === 'brands') {
      renderBrandLivePreview(cur);
      const liveFields = ['#cs90-name', '#cs90-tag', '#cs90-c1', '#cs90-c2', '#cs90-c3', '#cs90-font', '#cs90-layout', '#cs90-kicker', '#cs90-badge', '#cs90-headline', '#cs90-subline', '#cs90-cta'];
      for (const sel of liveFields) {
        const inp = el.querySelector(sel);
        if (inp) inp.oninput = () => { bindBrandInputs(); renderBrandLivePreview(cur); };
      }
      el.querySelector('#cs90-live-zoom').onclick = () => {
        const src = el.querySelector('#cs90-live-preview-img')?.src;
        if (src) { lightboxUrl = src; lightboxTitle = `${cur.name} · Euroboard 510×240 cm`; renderModal(); }
      };
      el.querySelector('#cs90-live-preview-img').onclick = () => el.querySelector('#cs90-live-zoom').click();
      el.querySelector('#cs90-live-dl').onclick = async () => {
        bindBrandInputs();
        const artSrc = cur.artWide || '/textures/campaign/rsnet_wide.jpg';
        const logoSrc = cur.logoData || makeFallbackLogoDataUrl(cur);
        const [bgImg, logoImg] = await Promise.all([loadImg(artSrc), loadImg(logoSrc)]);
        const concept = cur.concepts?.[0] || buildSmartOfflineConcepts(cur)[0];
        const cv = renderAgencyBillboardCanvas({
          brand: cur,
          concept,
          slot: { w: 5.1, h: 2.4 },
          bgImg,
          logoImg,
          layoutOverride: cur.layout === 'auto' ? (concept.layout || 'split_editorial') : cur.layout,
          highRes: true,
        });
        const a = document.createElement('a');
        a.href = cv.toDataURL('image/png');
        a.download = `billboard_${cur.id}_2400px.png`;
        a.click();
        onToast?.(`Stiahnutý tlačový HD PNG (${cv.width}×${cv.height} px)!`);
      };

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
          primary: '#0f2a6d',
          secondary: '#1e3a8a',
          accent: '#facc15',
          text: '#ffffff',
          fontStyle: 'geometric',
          layout: 'auto',
          tone: 'odvazny',
          brief: 'Hlavná OOH kampaň firmy v Rimavskej Sobote',
          manualNotes: '',
          logoData: '',
          artWide: '/textures/campaign/rsnet_wide.jpg',
          artTall: '/textures/campaign/rsnet_tall.jpg',
          active: true,
          concepts: buildSmartOfflineConcepts({ name: 'Nová firma', tagline: 'Rimavská Sobota' }),
        });
        selectedBrandId = nid;
        saveBrands();
        renderModal();
      };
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
      el.querySelectorAll('.cs90-pick-concept').forEach((btn) => {
        btn.onclick = () => {
          bindBrandInputs();
          const idx = Number(btn.dataset.cidx);
          if (idx > 0 && cur.concepts?.[idx]) {
            const [picked] = cur.concepts.splice(idx, 1);
            cur.concepts.unshift(picked);
            saveBrands();
            renderModal();
          }
        };
      });
      el.querySelector('#cs90-ai-copy').onclick = async () => {
        bindBrandInputs();
        busy = true;
        renderModal();
        const st = el.querySelector('#cs90-status');
        if (st) st.textContent = `AI Creative Director píše 3 agentúrne koncepty pre ${cur.name}…`;
        try {
          const res = await callAiCopywriter(cur, 3);
          if (res.concepts?.length) {
            cur.concepts = res.concepts;
            saveBrands();
            onToast?.(`Pripravené ${res.concepts.length} agentúrne OOH koncepty (${res.provider})!`);
          }
        } finally {
          busy = false;
          renderModal();
        }
      };
      el.querySelector('#cs90-brand-hf-photo').onclick = async () => {
        bindBrandInputs();
        busy = true;
        renderModal();
        const st = el.querySelector('#cs90-status');
        if (st) st.textContent = `Higgsfield Soul fotí nový reklamný vizuál pre ${cur.name}…`;
        try {
          const hfKey = sessionStorage.getItem('gta_rs_hf_key') || '';
          const res = await callHiggsfieldLive(cur, cur.concepts?.[0], { w: 5.1, h: 2.4 }, hfKey);
          if (res.ok) {
            cur.artWide = res.imageDataUrl || res.imageUrl;
            saveBrands();
            onToast?.(`Nová Higgsfield fotografia pre ${cur.name} je hotová!`);
          } else {
            onToast?.(res.error || 'Higgsfield nevrátil obrázok.');
          }
        } finally {
          busy = false;
          renderModal();
        }
      };

      const handleManualFiles = async (fileList) => {
        const files = [...(fileList || [])].filter(Boolean);
        if (!files.length) return;
        bindBrandInputs();
        const stEl = el.querySelector('#cs90-status');
        for (const f of files) {
          const isPdf = f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
          if (stEl) stEl.textContent = `Analyzujem dizajnmanuál "${f.name}"…`;
          try {
            if (isPdf) {
              const parsed = await parsePdfDesignManual(f);
              cur.manualFileName = parsed.fileName;
              cur.manualNotes = parsed.notes;
              cur.brief = parsed.notes.slice(0, 500);
              if (parsed.primary) cur.primary = parsed.primary;
              if (parsed.secondary) cur.secondary = parsed.secondary;
              if (parsed.accent) cur.accent = parsed.accent;
              if (cur.name === 'Nová firma' && parsed.suggestedName) cur.name = parsed.suggestedName;
              onToast?.(`PDF "${f.name}" načítané (${parsed.pageCount} str., farby aplikované).`);
            } else {
              const txt = await f.text();
              cur.manualFileName = f.name;
              cur.brief = txt.slice(0, 600);
              cur.manualNotes = txt.slice(0, 1400);
              const hexes = extractColorsFromText(txt);
              if (hexes[0]) cur.primary = hexes[0];
              if (hexes[1]) cur.accent = hexes[1];
              if (hexes[2]) cur.secondary = hexes[2];
              onToast?.(`Dizajnmanuál "${f.name}" načítaný.`);
            }
          } catch (err) {
            onToast?.(`Chyba pri čítaní "${f.name}": ${err?.message || 'chyba'}`);
          }
        }
        saveBrands();
        renderModal();
      };
      const manualInput = el.querySelector('#cs90-manual-file');
      manualInput.onchange = (e) => { handleManualFiles(e.target.files); manualInput.value = ''; };
      const manualDrop = el.querySelector('#cs90-manual-drop');
      manualDrop.addEventListener('dragover', (e) => { e.preventDefault(); manualDrop.classList.add('over'); });
      manualDrop.addEventListener('dragleave', () => manualDrop.classList.remove('over'));
      manualDrop.addEventListener('drop', (e) => { e.preventDefault(); manualDrop.classList.remove('over'); if (e.dataTransfer?.files?.length) handleManualFiles(e.dataTransfer.files); });

    } else if (activeTab === 'real') {
      const handleRealFiles = async (fileList) => {
        const files = [...(fileList || [])].filter(Boolean);
        if (!files.length) return;
        const stEl = el.querySelector('#cs90-status');
        let okCount = 0;
        for (const f of files) {
          if (stEl) stEl.textContent = `Spracúvam reálny billboard "${f.name}"…`;
          try {
            const rec = await processRealBillboardFile(f);
            await saveRealBillboard(rec);
            realBillboards.unshift(rec);
            okCount++;
          } catch (err) {
            onToast?.(`Nepodarilo sa načítať "${f.name}": ${err?.message || 'chyba'}`);
          }
        }
        if (okCount) onToast?.(`Nahratých ${okCount} reálnych billboardov — pripravené na osadenie do mesta!`);
        renderModal();
      };
      const realIn = el.querySelector('#cs90-real-input');
      realIn.onchange = (e) => { handleRealFiles(e.target.files); realIn.value = ''; };
      const realDrop = el.querySelector('#cs90-real-drop');
      realDrop.addEventListener('dragover', (e) => { e.preventDefault(); realDrop.classList.add('over'); });
      realDrop.addEventListener('dragleave', () => realDrop.classList.remove('over'));
      realDrop.addEventListener('drop', (e) => { e.preventDefault(); realDrop.classList.remove('over'); if (e.dataTransfer?.files?.length) handleRealFiles(e.dataTransfer.files); });

      const mountAllBtn = el.querySelector('#cs90-mount-real-all');
      if (mountAllBtn) {
        mountAllBtn.onclick = () => {
          const st = el.querySelector('#cs90-status');
          runCampaign({ realOnly: true, onProgress: (m) => { if (st) st.textContent = m; } });
        };
      }
      el.querySelectorAll('.cs90-zoom-real').forEach((img) => {
        img.onclick = () => {
          const rb = realBillboards.find((r) => r.id === img.dataset.rid);
          if (rb) { lightboxUrl = rb.dataUrl; lightboxTitle = `${rb.name} (${rb.width}×${rb.height} px)`; renderModal(); }
        };
      });
      el.querySelectorAll('.cs90-real-fit').forEach((sel) => {
        sel.onchange = async () => {
          const rb = realBillboards.find((r) => r.id === sel.dataset.rid);
          if (!rb) return;
          rb.fit = sel.value;
          await saveRealBillboard(rb);
          if (activeCampaign.enabled) await mountCampaignIn3D();
        };
      });
      el.querySelectorAll('.cs90-del-real').forEach((btn) => {
        btn.onclick = async () => {
          const rid = btn.dataset.rid;
          await deleteRealBillboard(rid);
          realBillboards = realBillboards.filter((r) => r.id !== rid);
          renderModal();
        };
      });
      el.querySelectorAll('.cs90-real-mount-one').forEach((btn) => {
        btn.onclick = async () => {
          const rid = btn.dataset.rid;
          const sel = el.querySelector(`.cs90-real-assign-slot[data-rid="${rid}"]`);
          const sid = sel?.value;
          if (!sid) { onToast?.('Najprv vyber plochu v meste zo zoznamu vedľa.'); return; }
          surfacePrefs[sid] = { enabled: true, assign: `real:${rid}` };
          saveSurfacePrefs();
          const items = (activeCampaign.items || []).filter((x) => x.slotId !== sid);
          items.unshift({ slotId: sid, mode: 'real', realId: rid, source: 'user-real' });
          activeCampaign = { enabled: true, items };
          saveCampaign();
          await mountCampaignIn3D();
          const sl = allSurfaces.find((s) => s.id === sid);
          onToast?.(`Reálny billboard osadený na "${sl?.label || sid}"!`);
          if (sl) { close(); onTeleport?.(sl.viewX, sl.viewZ, sl.x, sl.z, sl.label); }
        };
      });

    } else if (activeTab === 'surfaces') {
      const qInput = el.querySelector('#cs90-surf-q');
      qInput.oninput = () => { surfaceSearch = qInput.value; renderModal(); el.querySelector('#cs90-surf-q')?.focus(); };
      el.querySelector('#cs90-surf-dist').onchange = (e) => { surfaceDistrictFilter = e.target.value; renderModal(); };
      const applyPreset = (count) => {
        const sorted = [...allSurfaces].sort((a, b) => (a.priority || 3) - (b.priority || 3));
        const pick = new Set(sorted.slice(0, count).map((s) => s.id));
        for (const s of allSurfaces) surfacePrefs[s.id] = { ...(surfacePrefs[s.id] || { assign: '' }), enabled: pick.has(s.id) };
        saveSurfacePrefs();
        renderModal();
      };
      el.querySelector('#cs90-preset-12').onclick = () => applyPreset(12);
      el.querySelector('#cs90-preset-22').onclick = () => applyPreset(22);
      el.querySelector('#cs90-preset-all').onclick = () => applyPreset(allSurfaces.length);
      el.querySelector('#cs90-preset-none').onclick = () => applyPreset(0);
      el.querySelectorAll('.cs90-surf-chk').forEach((chk) => {
        chk.onchange = () => {
          surfacePrefs[chk.dataset.sid] = { ...(surfacePrefs[chk.dataset.sid] || { assign: '' }), enabled: chk.checked };
          saveSurfacePrefs();
          renderModal();
        };
      });
      el.querySelectorAll('.cs90-surf-assign').forEach((sel) => {
        sel.onchange = () => {
          surfacePrefs[sel.dataset.sid] = { enabled: true, assign: sel.value };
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
      // Tab 4: Visualizer actions
      el.querySelectorAll('.cs90-viz-zoom').forEach((img) => {
        img.onclick = () => {
          const it = activeCampaign.items?.[Number(img.dataset.idx)];
          const sl = allSurfaces.find((s) => s.id === it?.slotId);
          lightboxUrl = img.src;
          lightboxTitle = `${sl?.label || ''} (${sl?.w}×${sl?.h} m)`;
          renderModal();
        };
      });
      el.querySelectorAll('.cs90-viz-tp').forEach((btn) => {
        btn.onclick = () => {
          const sl = allSurfaces.find((s) => s.id === btn.dataset.sid);
          if (sl) { close(); onTeleport?.(sl.viewX, sl.viewZ, sl.x, sl.z, sl.label); }
        };
      });
      el.querySelectorAll('.cs90-viz-layout').forEach((btn) => {
        btn.onclick = async () => {
          const it = activeCampaign.items?.[Number(btn.dataset.idx)];
          if (!it) return;
          const layouts = ['split_editorial', 'cinematic_scrim', 'swiss_diagonal', 'luxury_frame', 'big_promo', 'poster_bold'];
          const curIdx = layouts.indexOf(it.layoutOverride || it.concept?.layout || 'split_editorial');
          it.layoutOverride = layouts[(curIdx + 1) % layouts.length];
          saveCampaign();
          await mountCampaignIn3D();
          renderModal();
        };
      });
      el.querySelectorAll('.cs90-viz-hf1').forEach((btn) => {
        btn.onclick = async () => {
          const it = activeCampaign.items?.[Number(btn.dataset.idx)];
          const sl = allSurfaces.find((s) => s.id === it?.slotId);
          const br = brands.find((b) => b.id === it?.brandId) || brands[0];
          if (!it || !sl || !br) return;
          busy = true;
          renderModal();
          const st = el.querySelector('#cs90-status');
          if (st) st.textContent = `Higgsfield fotí nový vizuál pre ${sl.label}…`;
          try {
            const hfKey = sessionStorage.getItem('gta_rs_hf_key') || '';
            const res = await callHiggsfieldLive(br, it.concept, sl, hfKey);
            if (res.ok) {
              it.imageUrl = res.imageUrl;
              it.imageDataUrl = res.imageDataUrl;
              it.source = 'higgsfield-live';
              saveCampaign();
              await mountCampaignIn3D();
              onToast?.(`Nová Higgsfield fotografia osadená na ${sl.label}!`);
            } else {
              onToast?.(res.error || 'Chyba Higgsfield API');
            }
          } finally {
            busy = false;
            renderModal();
          }
        };
      });
      el.querySelectorAll('.cs90-viz-dl').forEach((btn) => {
        btn.onclick = async () => {
          const it = activeCampaign.items?.[Number(btn.dataset.idx)];
          if (!it) return;
          await downloadHdPng(it, `billboard_${it.slotId}_2400px.png`);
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
    const runRealBtn = el.querySelector('#cs90-run-real');
    if (runRealBtn) {
      runRealBtn.onclick = () => {
        bindBrandInputs();
        const st = el.querySelector('#cs90-status');
        runCampaign({ realOnly: true, onProgress: (m) => { if (st) st.textContent = m; } });
      };
    }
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

  // Hydrate persisted real billboards from IndexedDB on boot, then mount active campaign if enabled
  listRealBillboards().then((items) => {
    realBillboards = items || [];
    if (activeCampaign.enabled && activeCampaign.items?.length) {
      mountCampaignIn3D();
    }
  });

  return {
    open,
    close,
    runCampaign,
    clear: () => { activeCampaign = { enabled: false, items: [] }; saveCampaign(); clearMeshes(); },
    getSlots: () => allSurfaces,
    getBrands: () => brands,
    getRealBillboards: () => realBillboards,
    root,
  };
}

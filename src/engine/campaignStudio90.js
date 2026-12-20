import * as THREE from 'three';
import { parsePdfDesignManual, extractColorsFromText } from './pdfManualParser90.js';

/**
 * AI Kampaň & Higgsfield Billboard Studio (Multi-Brand Design Manual -> City-Wide 3D Billboards & Panelák Gable Megaboards)
 * - Manage multiple company design manuals (brand colors, typography, tone, visual rules, uploaded logo & PDF/TXT manual notes)
 * - Enter custom claims OR let AI invent bold, witty, Rimavská Sobota-local "uletené" Slovak campaign slogans & Higgsfield art prompts
 * - Generate real AI visuals via Higgsfield (/api/higgsfield-billboard) OR render instant agency-grade editorial poster visuals on Canvas
 * - Mount tastefully across 18 curated city locations (8 real panelák blind gable walls + 10 prime roadside/civic billboards)
 *   with adjustable density (Jemná 6 / Vyvážená 12 / Plná 18) so the city stays vibrant without visual spam!
 */

const BRANDS_STORAGE_KEY = 'gta_rs_campaign_brands_v1';
const CAMPAIGN_STORAGE_KEY = 'gta_rs_campaign_active_v1';

// 18 curated, non-cluttered city-wide placements:
//  - 8 real blind concrete gable walls on Rimavská Sobota paneláky/towers (measured directly from rs-buildings-3d.json!)
//  - 10 prime roadside monopole & civic approach billboards across the entire city
export const CURATED_CAMPAIGN_SLOTS = [
  // --- 8 Panelák Blind Gable Megaboards (mounted strictly on 100% windowless concrete flanks!) ---
  { id: 'gable_zapad_malo', kind: 'gable', priority: 1, label: 'Štít vežiaka · Malohontská (Sídlisko Západ)', x: -706.8, z: -138.2, yOff: 16.0, rotY: 1.0937, w: 4.4, h: 9.2, viewX: -682, viewZ: -126 },
  { id: 'gable_rimava_host', kind: 'gable', priority: 1, label: 'Štít vežiaka · P. Hostinského (Sídlisko Rimava)', x: -182.4, z: 288.7, yOff: 15.5, rotY: 1.1625, w: 4.4, h: 9.2, viewX: -158, viewZ: 299 },
  { id: 'gable_svobodu', kind: 'gable', priority: 1, label: 'Štít vežiaka · Malohontská Juh (#1206)', x: -645.6, z: -89.2, yOff: 16.0, rotY: 1.1282, w: 4.4, h: 9.2, viewX: -620, viewZ: -77 },
  { id: 'gable_roznava', kind: 'gable', priority: 1, label: 'Štít činžiaka · Rožňavská / Kraskova', x: 341.9, z: -214.0, yOff: 8.6, rotY: -3.1111, w: 9.6, h: 6.4, viewX: 340, viewZ: -242 },
  { id: 'gable_druzstevna', kind: 'gable', priority: 2, label: 'Štít činžiaka · Družstevná (Obchodná zóna)', x: 307.4, z: 243.4, yOff: 8.6, rotY: -2.196, w: 10.2, h: 6.4, viewX: 282, viewZ: 225 },
  { id: 'gable_rimava_juh', kind: 'gable', priority: 2, label: 'Štít paneláku · Sídlisko Rimava Juh', x: -178.5, z: 493.1, yOff: 11.4, rotY: -1.5625, w: 8.8, h: 7.4, viewX: -206, viewZ: 493 },
  { id: 'gable_bartoka', kind: 'gable', priority: 2, label: 'Štít činžiaka · Športová / B. Bartóka', x: -409.8, z: -240.3, yOff: 8.6, rotY: 0.6552, w: 9.6, h: 6.2, viewX: -391, viewZ: -216 },
  { id: 'gable_kosicka', kind: 'gable', priority: 3, label: 'Štít činžiaka · Košická / Chrenovisko', x: -136.0, z: -508.1, yOff: 8.6, rotY: 0.9124, w: 9.4, h: 6.2, viewX: -112, viewZ: -490 },

  // --- 10 Prime Roadside Monopole & Civic Approach Billboards (5.8 × 3.0 m) ---
  { id: 'bb_malo_west', kind: 'roadside', priority: 1, label: 'Billboard · Malohontská (smer Západ)', x: -642.0, z: -32.0, yOff: 4.5, rotY: 2.38, w: 6.0, h: 3.1, viewX: -626, viewZ: -48 },
  { id: 'bb_malo_east', kind: 'roadside', priority: 1, label: 'Billboard · Malohontská (smer Centrum)', x: -418.0, z: 122.0, yOff: 4.5, rotY: -0.62, w: 6.0, h: 3.1, viewX: -435, viewZ: 140 },
  { id: 'bb_kosicka_kruhac', kind: 'roadside', priority: 2, label: 'Billboard · Košická cesta (Kruhový objazd)', x: 325.0, z: -846.0, yOff: 4.6, rotY: 0.45, w: 6.4, h: 3.2, viewX: 338, viewZ: -822 },
  { id: 'bb_dom_kultury', kind: 'roadside', priority: 2, label: 'Billboard · Dom kultúry / Nám. Š. M. Daxnera', x: -206.0, z: 62.0, yOff: 4.4, rotY: 2.26, w: 5.8, h: 3.0, viewX: -190, viewZ: 46 },
  { id: 'bb_kaufland', kind: 'roadside', priority: 2, label: 'Billboard · Obchodná zóna (Kaufland)', x: -92.0, z: -34.0, yOff: 4.5, rotY: -2.42, w: 6.2, h: 3.1, viewX: -112, viewZ: -52 },
  { id: 'bb_posta', kind: 'roadside', priority: 2, label: 'Billboard · Jánošíkova / Pošta 1', x: -458.0, z: -28.0, yOff: 4.4, rotY: -0.78, w: 5.8, h: 3.0, viewX: -474, viewZ: -12 },
  { id: 'bb_stanica', kind: 'roadside', priority: 3, label: 'Billboard · Autobusová stanica', x: 472.0, z: -124.0, yOff: 4.5, rotY: -0.61, w: 6.2, h: 3.1, viewX: 454, viewZ: -104 },
  { id: 'bb_cukrovarska', kind: 'roadside', priority: 3, label: 'Billboard · Cukrovarská (smer Sobôtka)', x: -1180.0, z: -220.0, yOff: 4.6, rotY: 0.25, w: 6.2, h: 3.1, viewX: -1165, viewZ: -196 },
  { id: 'bb_billa', kind: 'roadside', priority: 3, label: 'Billboard · Billa / Trhové námestie', x: 96.0, z: 248.0, yOff: 4.5, rotY: 2.02, w: 6.0, h: 3.0, viewX: 116, viewZ: 236 },
  { id: 'bb_skolska', kind: 'roadside', priority: 3, label: 'Billboard · Školská (STK & Mimesis)', x: 832.0, z: 896.0, yOff: 4.5, rotY: -0.76, w: 6.0, h: 3.0, viewX: 814, viewZ: 914 },
];

const DEFAULT_BRANDS = [
  {
    id: 'rsnet',
    name: 'RSNET & TeatrO',
    tagline: 'Optika, ktorá má rýchlejší štart ako Ferrari na Malohontskej',
    primary: '#0f2a6d',
    secondary: '#1d4ed8',
    accent: '#8dc63f',
    text: '#ffffff',
    style: 'futuristický neon-minimalizmus, čisté optické svetelné pruhy, mestská energia, prémiový moderný plagát',
    manualNotes: 'Modrá #1d4ed8 + limetková #8dc63f, čistá bezpätková typografia, hravý odvážny lokálny humor.',
    logoData: '',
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
    tagline: 'Úsmev a pleť na úrovni Hollywoodu priamo na Hatvaniho 2',
    primary: '#161b26',
    secondary: '#263042',
    accent: '#50c6dd',
    text: '#f8fafc',
    style: 'luxusný čistý editorial štýl, perleťový lesk, tyrkysové akcenty, vizuálne hravý moderný lifestyle plagát',
    manualNotes: 'Tmavá antracitová #161b26 + tyrkysová #50c6dd + biela, elegantné čisté plochy, sebavedomý vtipný tón.',
    logoData: '',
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
    tagline: 'Zdravie a energia bez zbytočných rečí',
    primary: '#0f5c30',
    secondary: '#15803d',
    accent: '#facc15',
    text: '#ffffff',
    style: 'svieži botanický pop-art, slnečné lúčne kvety margarétky, optimistický čistý dizajn, moderná lekáreň',
    manualNotes: 'Zelená #15803d + slnečná žltá #facc15 + biela, svieža prírodná estetika, milý uletený humor.',
    logoData: '',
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
    tagline: 'Interiéry, z ktorých sa ti nechce odísť',
    primary: '#231f1d',
    secondary: '#3f352e',
    accent: '#e08b36',
    text: '#faf6f0',
    style: 'architektonický teplý minimalizmus, dubové drevo, teplé medené akcenty, dizajnový magazín',
    manualNotes: 'Tmavé espresso #231f1d + teplý dub/jantár #e08b36 + krémová #faf6f0, dizajnová elegancia.',
    logoData: '',
    active: false,
    claims: [
      'GAUČ TAKÝ POHODLNÝ, ŽE ZRUŠÍŠ DOVOLENKU',
      'MIMESIS · INTERIÉR, KTORÝ TI POCHVÁLI AJ SVOKRA',
    ],
  },
  {
    id: 'stk_mysiak',
    name: 'STK u Myšiaka',
    tagline: 'Technická kontrola bez čakania na Školskej',
    primary: '#991b1b',
    secondary: '#dc2626',
    accent: '#fbbf24',
    text: '#ffffff',
    style: 'dynamický motorsport pop-poster, šachovnicové akcenty, čistý automobilový štýl, energia',
    manualNotes: 'Červená #dc2626 + čierna + žltá #fbbf24, výrazná čitateľná typografia, chytľavý vodičský humor.',
    logoData: '',
    active: false,
    claims: [
      'STK RÝCHLEJŠIA AKO ZASTÁVKA V BOXOCH F1',
      'STK U MYŠIAKA · BEZ STRESU A BEZ ČAKANIA',
    ],
  },
];

// Built-in AI Campaign Brain: generates witty, bold, Rimavská Sobota-flavored "uletené" Slovak campaign concepts & Higgsfield prompts
const WILD_CONCEPTS = [
  { angle: 'Mestská legenda', art: 'surreal floating giant glowing 3D object above a sunlit European avenue, bold pop-art editorial photography, ultra crisp studio lighting' },
  { angle: 'Vesmírny upgrade', art: 'retro-futuristic astronaut casually strolling with a vibrant glowing icon, high-fashion poster art, crisp graphic composition, vivid studio colors' },
  { angle: 'Turbo kontrast', art: 'playful miniature architectural diorama meets oversized glossy 3D product art, bold Swiss graphic design aesthetic, dramatic clean lighting' },
  { angle: 'Uletený pop-art', art: 'vibrant neo-pop advertising poster, stylized kinetic shapes, glossy reflections, humorous unexpected visual metaphor, magazine cover quality' },
];

function inventWildCampaign(brand, idx) {
  const name = (brand.name || 'Značka').trim();
  const up = name.toUpperCase();
  const presets = [
    `${up} · TAK DOBRÉ, ŽE AJ HOLUBY NA NÁMESTÍ TLIAPKAJÚ`,
    `KEĎ ${up}, TAK NAPLNO · RIMAVSKÁ SOBOTA VIE PREČO`,
    `STOP NUDE · ${up} DÁVA MESTU NOVÝ ŠTÝL`,
    `${up} · JEDINÝ DÔVOD, PREČO SPOMALIŤ NA MALOHONTSKEJ`,
    `LEVEL UP S ${up} · ULETENÝ ŠTANDARD BEZ KOMPROMISOV`,
    `${up} · AJ V SOBÔTKE POČUŤ, ŽE TO FUNGUJE`,
  ];
  const claim = presets[idx % presets.length];
  const concept = WILD_CONCEPTS[idx % WILD_CONCEPTS.length];
  return { claim, concept };
}

function buildHiggsfieldPrompt(brand, claim, slot, concept) {
  const orient = slot.h > slot.w ? 'vertical tall building gable megaboard poster (3:4 portrait)' : 'wide landscape outdoor highway billboard poster (16:9)';
  return [
    `Award-winning bold outdoor advertising ${orient} for "${brand.name}".`,
    `Creative direction: ${concept.art}.`,
    `Brand design manual palette: dominant ${brand.primary}, secondary ${brand.secondary}, vibrant accent ${brand.accent}, high-contrast clean layout.`,
    `Visual style from brand manual: ${brand.style || 'modern European agency poster design'}.`,
    brand.manualNotes ? `Brand rules: ${brand.manualNotes}.` : '',
    `Featured bold headline concept (clean graphic art without garbled small text): "${claim}".`,
    `Ultra-sharp commercial photography & 3D art direction, daylight crisp contrast, zero watermarks, zero ugly clutter.`,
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

// High-impact editorial agency billboard renderer (instant fallback & typography overlay on Higgsfield art!)
function renderBillboardCanvas(brand, claim, slot, bgImg = null, logoImg = null, conceptIdx = 0) {
  const portrait = slot.h > slot.w;
  const W = portrait ? 768 : 1024;
  const H = portrait ? 1024 : 512;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext('2d');

  // 1) Background: either Higgsfield AI generated artwork OR rich brand-manual graphic art direction
  if (bgImg) {
    const scale = Math.max(W / bgImg.width, H / bgImg.height);
    const dw = bgImg.width * scale, dh = bgImg.height * scale;
    ctx.drawImage(bgImg, (W - dw) * 0.5, (H - dh) * 0.5, dw, dh);
    // Clean bottom/top gradient scrim so brand typography & claim read razor-sharp from 80 m away
    const scrim = ctx.createLinearGradient(0, H * 0.42, 0, H);
    scrim.addColorStop(0, 'rgba(8,12,20,0.08)');
    scrim.addColorStop(0.55, 'rgba(8,12,20,0.68)');
    scrim.addColorStop(1, 'rgba(8,12,20,0.92)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, W, H);
  } else {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, brand.primary || '#111827');
    grad.addColorStop(1, brand.secondary || '#1e293b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Bold agency geometric art motifs matching design manual colors
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = brand.accent || '#facc15';
    if (conceptIdx % 3 === 0) {
      ctx.beginPath();
      ctx.arc(W * 0.84, H * 0.22, Math.min(W, H) * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(W * 0.14, H * 0.88, Math.min(W, H) * 0.32, 0, Math.PI * 2);
      ctx.fill();
    } else if (conceptIdx % 3 === 1) {
      ctx.translate(W * 0.72, -H * 0.15);
      ctx.rotate(0.42);
      ctx.fillRect(0, 0, W * 0.45, H * 1.45);
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-W * 0.12, 0, W * 0.06, H * 1.45);
    } else {
      for (let r = 0; r < 6; r++) {
        ctx.strokeStyle = brand.accent || '#facc15';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(W * 0.88, H * 0.5, 90 + r * 58, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Top accent bar
  ctx.fillStyle = brand.accent || '#facc15';
  ctx.fillRect(0, 0, W, portrait ? 18 : 14);

  // Brand badge + optional uploaded logo
  const pad = portrait ? 54 : 52;
  let headX = pad;
  const topY = portrait ? 68 : 54;
  if (logoImg) {
    const lh = portrait ? 78 : 64;
    const lw = Math.min(180, (logoImg.width / Math.max(1, logoImg.height)) * lh);
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    ctx.beginPath();
    ctx.roundRect(pad - 8, topY - 8, lw + 16, lh + 16, 12);
    ctx.fill();
    ctx.drawImage(logoImg, pad, topY, lw, lh);
    headX = pad + lw + 26;
  }

  // Brand pill label
  ctx.font = `800 ${portrait ? 34 : 28}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.fillStyle = brand.accent || '#facc15';
  ctx.textBaseline = 'top';
  ctx.fillText((brand.name || 'ZNAČKA').toUpperCase(), headX, topY + (logoImg ? 18 : 0));

  // Main punchy claim headline
  const claimSize = portrait ? 72 : 60;
  ctx.font = `900 ${claimSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.fillStyle = brand.text || '#ffffff';
  const lines = wrapText(ctx, claim.toUpperCase(), W - pad * 2, portrait ? 5 : 3);
  const lineH = claimSize * 1.14;
  const startY = bgImg
    ? H - pad - 56 - lines.length * lineH
    : (portrait ? H * 0.34 : H * 0.31);
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 14;
  lines.forEach((ln, i) => {
    ctx.fillText(ln, pad, startY + i * lineH);
  });
  ctx.shadowBlur = 0;

  // Footer tagline + Accent CTA strip
  const footY = H - pad - 34;
  ctx.fillStyle = brand.accent || '#facc15';
  ctx.fillRect(pad, footY - 14, 96, 6);
  ctx.font = `600 ${portrait ? 26 : 22}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  const tag = brand.tagline || 'Rimavská Sobota · AI Kampaň';
  ctx.fillText(tag.slice(0, 62), pad, footY);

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

export function createCampaignStudio90({ scene, dem, onTeleport, onToast }) {
  const root = new THREE.Group();
  root.name = 'CampaignStudio90';
  scene.add(root);

  let brands = loadBrands();
  let activeCampaign = loadCampaign();
  let selectedBrandId = brands[0]?.id || '';
  let busy = false;
  let modalEl = null;

  function loadBrands() {
    try {
      const raw = localStorage.getItem(BRANDS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch {}
    return DEFAULT_BRANDS.map((b) => ({ ...b, claims: [...b.claims] }));
  }

  function saveBrands() {
    try { localStorage.setItem(BRANDS_STORAGE_KEY, JSON.stringify(brands)); } catch {}
  }

  function loadCampaign() {
    try {
      const raw = localStorage.getItem(CAMPAIGN_STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return { enabled: false, density: 12, items: [] };
  }

  function saveCampaign() {
    try {
      // Persist metadata & lightweight references (avoid blowing up 5MB localStorage quota with huge base64s)
      const light = {
        enabled: activeCampaign.enabled,
        density: activeCampaign.density,
        items: (activeCampaign.items || []).map((it) => ({
          slotId: it.slotId,
          brandId: it.brandId,
          claim: it.claim,
          imageUrl: it.imageUrl && !it.imageUrl.startsWith('data:') ? it.imageUrl : '',
          conceptIdx: it.conceptIdx || 0,
        })),
      };
      localStorage.setItem(CAMPAIGN_STORAGE_KEY, JSON.stringify(light));
    } catch {}
  }

  function clearMeshes() {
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

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x222730, roughness: 0.45, metalness: 0.65 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x525a66, roughness: 0.5, metalness: 0.6 });

  async function mountCampaignIn3D() {
    clearMeshes();
    if (!activeCampaign.enabled || !activeCampaign.items?.length) return;

    const logoCache = new Map();
    for (const item of activeCampaign.items) {
      const slot = CURATED_CAMPAIGN_SLOTS.find((s) => s.id === item.slotId);
      const brand = brands.find((b) => b.id === item.brandId) || brands[0];
      if (!slot || !brand) continue;

      let logoImg = null;
      if (brand.logoData) {
        if (!logoCache.has(brand.id)) logoCache.set(brand.id, await loadImg(brand.logoData));
        logoImg = logoCache.get(brand.id);
      }
      const bgImg = item.imageUrl ? await loadImg(item.imageUrl) : null;
      const cv = renderBillboardCanvas(brand, item.claim, slot, bgImg, logoImg, item.conceptIdx || 0);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;

      const boardGroup = new THREE.Group();
      const gy = dem.heightAt(slot.x, slot.z);
      boardGroup.position.set(slot.x, gy + slot.yOff, slot.z);
      boardGroup.rotation.y = slot.rotY;

      const bw = slot.w, bh = slot.h;
      // Steel backing frame
      const frame = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.28, bh + 0.28, 0.20), frameMat);
      boardGroup.add(frame);

      // Printed/illuminated front artwork face
      const faceMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.36,
        metalness: 0.04,
        emissive: new THREE.Color('#ffffff'),
        emissiveMap: tex,
        emissiveIntensity: 0.22,
      });
      const face = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), faceMat);
      face.position.z = 0.115;
      boardGroup.add(face);

      if (slot.kind === 'roadside') {
        // Double-sided roadside billboard + single steel monopole standing solidly in ground
        const backFace = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), faceMat);
        backFace.position.z = -0.115;
        backFace.rotation.y = Math.PI;
        boardGroup.add(backFace);

        const poleH = Math.max(2.2, slot.yOff - bh * 0.5 + 0.45);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, poleH, 10), poleMat);
        pole.position.y = -bh * 0.5 - poleH * 0.5 + 0.15;
        boardGroup.add(pole);

        // Top spotlight arm brackets
        for (const sx of [-bw * 0.28, bw * 0.28]) {
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.08, 0.85), frameMat);
          arm.position.set(sx, bh * 0.5 + 0.18, 0.35);
          boardGroup.add(arm);
        }
      } else {
        // Panelák gable megaboard: sleek architectural steel surround + subtle top LED bar
        const ledBar = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.9, 0.12, 0.32), frameMat);
        ledBar.position.set(0, bh * 0.5 + 0.22, 0.20);
        boardGroup.add(ledBar);
      }

      root.add(boardGroup);
    }
  }

  function pickSlots(density) {
    const sorted = [...CURATED_CAMPAIGN_SLOTS].sort((a, b) => a.priority - b.priority);
    return sorted.slice(0, Math.min(sorted.length, Math.max(4, density)));
  }

  async function runCampaign({ useHiggsfield = false, autoInvent = false, hfKey = '', onProgress = null } = {}) {
    if (busy) return;
    const activeBrands = brands.filter((b) => b.active);
    if (!activeBrands.length) {
      onToast?.('Vyber aspoň jednu firmu (dizajnmanuál) pre kampaň.');
      return;
    }
    busy = true;
    const slots = pickSlots(activeCampaign.density || 12);
    const items = [];
    let hfSuccess = 0;
    let hfFallback = 0;

    try {
      for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        const brand = activeBrands[i % activeBrands.length];
        const concept = WILD_CONCEPTS[i % WILD_CONCEPTS.length];
        let claim = '';
        if (autoInvent || !brand.claims?.length) {
          claim = inventWildCampaign(brand, i).claim;
        } else {
          claim = brand.claims[Math.floor(i / activeBrands.length) % brand.claims.length];
        }

        let imageUrl = '';
        if (useHiggsfield) {
          onProgress?.(`Higgsfield AI generuje žizošku ${i + 1}/${slots.length}: ${brand.name} (${slot.label})…`);
          const prompt = buildHiggsfieldPrompt(brand, claim, slot, concept);
          const aspectRatio = slot.h > slot.w ? '3:4' : '16:9';
          try {
            const resp = await fetch('/api/higgsfield-billboard', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                ...(hfKey ? { 'X-Higgsfield-Key': hfKey } : {}),
              },
              body: JSON.stringify({ prompt, aspectRatio }),
            });
            const data = await resp.json().catch(() => ({}));
            if (resp.ok && data.imageUrl) {
              imageUrl = data.imageUrl;
              hfSuccess++;
            } else {
              hfFallback++;
              if (i === 0 && data.code === 'NO_KEY') {
                onProgress?.('Higgsfield API kľúč nie je nastavený na serveri — vykresľujem štúdiové vizuály podľa dizajnmanuálov…');
                useHiggsfield = false;
              }
            }
          } catch {
            hfFallback++;
          }
        } else {
          onProgress?.(`Pripravujem vizuál ${i + 1}/${slots.length}: ${brand.name}…`);
        }

        items.push({ slotId: slot.id, brandId: brand.id, claim, imageUrl, conceptIdx: i });
      }

      activeCampaign = { enabled: true, density: slots.length, items };
      saveCampaign();
      await mountCampaignIn3D();
      const msg = hfSuccess > 0
        ? `Kampaň nasadená na ${items.length} plôch (${hfSuccess}× Higgsfield AI${hfFallback ? `, ${hfFallback}× štúdiový vizuál` : ''})!`
        : `AI kampaň nasadená na ${items.length} plôch po celom meste (bočné steny činžiakov + billboardy)!`;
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
        background:rgba(10,14,22,0.58); backdrop-filter:blur(10px); -webkit-backdrop-filter:blur(10px); padding:16px; }
      #cs90-modal.hidden { display:none; }
      .cs90-card { width:min(920px, 96vw); max-height:88vh; overflow:hidden; display:flex; flex-direction:column;
        background:rgba(22,26,34,0.96); color:#f1f5f9; border:1px solid rgba(255,255,255,0.14);
        border-radius:18px; box-shadow:0 24px 64px rgba(0,0,0,0.55); font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif; }
      .cs90-head { display:flex; align-items:center; justify-content:space-between; padding:14px 18px; border-bottom:1px solid rgba(255,255,255,0.1); }
      .cs90-head h2 { margin:0; font-size:16px; font-weight:700; display:flex; align-items:center; gap:8px; }
      .cs90-close { background:rgba(255,255,255,0.1); color:#fff; border:none; border-radius:8px; width:30px; height:30px; cursor:pointer; font-size:15px; }
      .cs90-body { display:grid; grid-template-columns:255px 1fr; gap:0; overflow:auto; flex:1; }
      @media (max-width:740px) { .cs90-body { grid-template-columns:1fr; } }
      .cs90-side { border-right:1px solid rgba(255,255,255,0.1); padding:12px; display:flex; flex-direction:column; gap:8px; overflow:auto; }
      .cs90-main { padding:14px 18px; display:flex; flex-direction:column; gap:12px; overflow:auto; }
      .cs90-brand { display:flex; align-items:center; gap:8px; padding:8px 10px; border-radius:10px; cursor:pointer;
        background:rgba(255,255,255,0.04); border:1px solid transparent; font-size:13px; }
      .cs90-brand.sel { background:rgba(59,130,246,0.22); border-color:rgba(96,165,250,0.6); }
      .cs90-swatch { width:14px; height:14px; border-radius:4px; flex:none; border:1px solid rgba(255,255,255,0.3); }
      .cs90-row { display:grid; grid-template-columns:1fr 1fr; gap:10px; }
      .cs90-colors { display:grid; grid-template-columns:repeat(4,1fr); gap:8px; }
      .cs90-field { display:flex; flex-direction:column; gap:4px; font-size:12px; color:#cbd5e1; }
      .cs90-field input[type="text"], .cs90-field input[type="password"], .cs90-field textarea, .cs90-field select {
        background:rgba(255,255,255,0.07); color:#fff; border:1px solid rgba(255,255,255,0.15);
        border-radius:8px; padding:7px 9px; font-size:13px; font-family:inherit; }
      .cs90-field textarea { resize:vertical; min-height:66px; }
      .cs90-actions { display:flex; flex-wrap:wrap; gap:8px; align-items:center; padding:12px 18px; border-top:1px solid rgba(255,255,255,0.1); background:rgba(15,19,26,0.9); }
      .cs90-btn { border:none; border-radius:10px; padding:8px 13px; font-size:13px; font-weight:600; cursor:pointer; color:#fff; background:#2563eb; }
      .cs90-btn.hf { background:linear-gradient(135deg,#7c3aed,#ec4899); }
      .cs90-btn.ghost { background:rgba(255,255,255,0.1); }
      .cs90-btn.danger { background:#b91c1c; }
      .cs90-btn:disabled { opacity:0.5; cursor:not-allowed; }
      .cs90-slots { display:flex; flex-wrap:wrap; gap:6px; max-height:110px; overflow:auto; }
      .cs90-chip { font-size:11px; padding:4px 8px; border-radius:999px; background:rgba(255,255,255,0.09); border:1px solid rgba(255,255,255,0.12); color:#e2e8f0; cursor:pointer; }
      .cs90-chip:hover { background:rgba(59,130,246,0.35); }
      .cs90-drop { border:1.5px dashed rgba(148,163,184,0.45); border-radius:10px; padding:10px 12px; cursor:pointer;
        background:rgba(255,255,255,0.04); transition:border-color .15s, background .15s; display:flex; align-items:center; gap:10px; }
      .cs90-drop:hover, .cs90-drop.over { border-color:#60a5fa; background:rgba(59,130,246,0.16); }
      .cs90-pdf-card { display:flex; align-items:center; gap:10px; padding:8px 10px; border-radius:10px;
        background:rgba(34,197,94,0.12); border:1px solid rgba(74,222,128,0.35); font-size:12px; }
      .cs90-pdf-thumb { width:44px; height:58px; object-fit:cover; border-radius:6px; border:1px solid rgba(255,255,255,0.2); flex:none; background:#fff; }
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

    el.innerHTML = `
      <div class="cs90-card" role="dialog" aria-label="AI Kampaň a Higgsfield Billboardy">
        <div class="cs90-head">
          <h2>🎨 AI Kampaň &amp; Higgsfield Billboardy po meste</h2>
          <button class="cs90-close" id="cs90-close" title="Zavrieť">✕</button>
        </div>
        <div class="cs90-body">
          <div class="cs90-side">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#94a3b8;font-weight:700;">Dizajnmanuály firiem (zaškrtni pre kampaň)</div>
            <div id="cs90-brand-list" style="display:flex;flex-direction:column;gap:6px;">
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
                <span>Hustota po meste (nie prepálené)</span>
                <select id="cs90-density">
                  <option value="6" ${activeCampaign.density === 6 ? 'selected' : ''}>Jemná (6 kľúčových plôch)</option>
                  <option value="12" ${(activeCampaign.density || 12) === 12 ? 'selected' : ''}>Vyvážená (12 plôch · odporúčané)</option>
                  <option value="18" ${activeCampaign.density === 18 ? 'selected' : ''}>Plná (18 plôch · 8 štítov + 10 billboardov)</option>
                </select>
              </label>
              <label class="cs90-field">
                <span>Higgsfield API kľúč (voliteľné, ak nie je na Verceli)</span>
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
                  ${cur.logoData ? `<img src="${cur.logoData}" alt="Logo" style="height:34px;max-width:68px;object-fit:contain;background:#fff;padding:3px;border-radius:6px;">` : '<span style="font-size:20px;">🖼️</span>'}
                  <span style="flex:1;font-size:12px;color:#e2e8f0;">${cur.logoData ? 'Logo načítané · klikni pre zmenu' : 'Vybrať logo z disku'}</span>
                  <input type="file" id="cs90-logo" accept="image/png,image/jpeg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg" hidden>
                </label>
              </div>
              <div class="cs90-field">
                <span>Dizajnmanuál z disku (PDF / TXT / MD / JSON)</span>
                <label class="cs90-drop" id="cs90-manual-drop">
                  <span style="font-size:20px;">📄</span>
                  <span style="flex:1;font-size:12px;color:#e2e8f0;">Pretiahni sem PDF alebo klikni pre výber (aj viac PDF)</span>
                  <input type="file" id="cs90-manual-file" accept="application/pdf,.pdf,text/plain,.txt,.md,.json" multiple hidden>
                </label>
              </div>
            </div>
            ${cur.manualFileName ? `
              <div class="cs90-pdf-card">
                ${cur.manualPreview ? `<img class="cs90-pdf-thumb" src="${cur.manualPreview}" alt="Náhľad PDF">` : '<span style="font-size:24px;">📄</span>'}
                <div style="flex:1;min-width:0;">
                  <div style="font-weight:700;color:#bbf7d0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">✓ ${cur.manualFileName}</div>
                  <div style="color:#cbd5e1;margin-top:2px;">${cur.manualPages ? `${cur.manualPages} strán · ` : ''}Farby a pravidlá automaticky vytiahnuté do manuálu</div>
                </div>
                <button class="cs90-btn ghost" id="cs90-clear-manual" style="padding:5px 9px;font-size:11px;">Odstrániť</button>
              </div>
            ` : ''}
            <label class="cs90-field">
              <span>Pravidlá dizajnmanuálu &amp; vizuálny štýl (pre Higgsfield AI)</span>
              <textarea id="cs90-style" placeholder="Farby, typografia, nálada, zakázané prvky...">${(cur.manualNotes || '')}</textarea>
            </label>
            <label class="cs90-field">
              <span>Claimy kampane (každý na nový riadok — alebo nechaj AI vymyslieť uletené)</span>
              <textarea id="cs90-claims" style="min-height:86px;">${(cur.claims || []).join('\n')}</textarea>
            </label>
            <div style="display:flex;gap:8px;align-items:center;">
              <button class="cs90-btn ghost" id="cs90-ai-claims">✨ AI vymyslí uletené claimy</button>
              ${brands.length > 1 ? '<button class="cs90-btn ghost" id="cs90-del-brand" style="color:#fca5a5;">Zmazať firmu</button>' : ''}
            </div>
            ${activeCampaign.enabled && activeCampaign.items?.length ? `
              <div>
                <div style="font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:#94a3b8;margin-bottom:6px;">
                  Osadené plochy po meste (${activeCampaign.items.length}) — klikni pre teleport:
                </div>
                <div class="cs90-slots">
                  ${activeCampaign.items.map((it) => {
                    const sl = CURATED_CAMPAIGN_SLOTS.find((s) => s.id === it.slotId);
                    const br = brands.find((b) => b.id === it.brandId);
                    return sl ? `<button class="cs90-chip" data-tp="${sl.id}">${sl.kind === 'gable' ? '🏢' : '🛣️'} ${br?.name || ''} · ${sl.label}</button>` : '';
                  }).join('')}
                </div>
              </div>
            ` : ''}
          </div>
        </div>
        <div class="cs90-actions">
          <button class="cs90-btn hf" id="cs90-run-hf" ${busy ? 'disabled' : ''}>🚀 Higgsfield AI žizošky po meste</button>
          <button class="cs90-btn" id="cs90-run-fast" ${busy ? 'disabled' : ''}>⚡ Okamžitá AI kampaň po meste</button>
          <button class="cs90-btn danger" id="cs90-clear" ${busy || !activeCampaign.enabled ? 'disabled' : ''}>🧹 Vyčistiť plochy</button>
          <span class="cs90-status" id="cs90-status"></span>
        </div>
      </div>
    `;

    const bindBrandInputs = () => {
      cur.name = el.querySelector('#cs90-name').value.trim() || 'Značka';
      cur.tagline = el.querySelector('#cs90-tag').value.trim();
      cur.primary = el.querySelector('#cs90-c1').value;
      cur.secondary = el.querySelector('#cs90-c2').value;
      cur.accent = el.querySelector('#cs90-c3').value;
      cur.text = el.querySelector('#cs90-c4').value;
      cur.manualNotes = el.querySelector('#cs90-style').value.trim();
      cur.claims = el.querySelector('#cs90-claims').value.split('\n').map((s) => s.trim()).filter(Boolean);
      saveBrands();
    };

    el.querySelector('#cs90-close').onclick = close;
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
    el.querySelector('#cs90-density').onchange = (e) => {
      activeCampaign.density = Number(e.target.value) || 12;
      saveCampaign();
    };
    el.querySelector('#cs90-hfkey').onchange = (e) => {
      sessionStorage.setItem('gta_rs_hf_key', e.target.value.trim());
    };
    el.querySelector('#cs90-add-brand').onclick = () => {
      bindBrandInputs();
      const nid = 'brand_' + Date.now();
      brands.push({
        id: nid,
        name: 'Nová firma',
        tagline: 'Rimavská Sobota',
        primary: '#1e293b',
        secondary: '#334155',
        accent: '#f59e0b',
        text: '#ffffff',
        style: 'moderný sebavedomý plagát, odvážny vizuál',
        manualNotes: '',
        logoData: '',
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
        // Selecting multiple PDFs at once imports the 1st into current brand and creates new brands for the rest!
        if (idx > 0) {
          const nid = 'brand_' + Date.now() + '_' + idx;
          target = {
            id: nid,
            name: f.name.replace(/\.(pdf|txt|md|json)$/i, '').replace(/[_-]+/g, ' ').trim() || `Firma ${idx + 1}`,
            tagline: 'Rimavská Sobota',
            primary: '#1e293b',
            secondary: '#334155',
            accent: '#f59e0b',
            text: '#ffffff',
            style: 'moderný plagát podľa firemného dizajnmanuálu',
            manualNotes: '',
            logoData: '',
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
            if (parsed.fonts?.length) {
              target.style = `firemný štýl (${parsed.fonts.join(', ')}), farby ${parsed.colors.join(', ')}`;
            }
            if ((target.name === 'Nová firma' || idx > 0) && parsed.suggestedName) {
              target.name = parsed.suggestedName;
            }
            if (!target.claims?.length) {
              target.claims = [0, 1, 2].map((k) => inventWildCampaign(target, k).claim);
            }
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
          onToast?.(`Nepodarilo sa prečítať "${f.name}": ${err?.message || 'neznáma chyba'}`);
        }
      }
      saveBrands();
      renderModal();
    };

    const manualInput = el.querySelector('#cs90-manual-file');
    manualInput.onchange = (e) => {
      handleManualFiles(e.target.files);
      manualInput.value = '';
    };
    const manualDrop = el.querySelector('#cs90-manual-drop');
    const cardEl = el.querySelector('.cs90-card');
    for (const targetZone of [manualDrop, cardEl]) {
      targetZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.stopPropagation();
        manualDrop.classList.add('over');
      });
      targetZone.addEventListener('dragleave', () => manualDrop.classList.remove('over'));
      targetZone.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        manualDrop.classList.remove('over');
        if (e.dataTransfer?.files?.length) handleManualFiles(e.dataTransfer.files);
      });
    }
    el.querySelector('#cs90-ai-claims').onclick = () => {
      bindBrandInputs();
      cur.claims = [0, 1, 2, 3].map((k) => inventWildCampaign(cur, k + Math.floor(Math.random() * 6)).claim);
      saveBrands();
      renderModal();
    };
    el.querySelector('#cs90-run-fast').onclick = () => {
      bindBrandInputs();
      const st = el.querySelector('#cs90-status');
      runCampaign({ useHiggsfield: false, onProgress: (m) => { if (st) st.textContent = m; } });
    };
    el.querySelector('#cs90-run-hf').onclick = () => {
      bindBrandInputs();
      const st = el.querySelector('#cs90-status');
      const hfKey = el.querySelector('#cs90-hfkey').value.trim();
      if (hfKey) sessionStorage.setItem('gta_rs_hf_key', hfKey);
      runCampaign({ useHiggsfield: true, hfKey, onProgress: (m) => { if (st) st.textContent = m; } });
    };
    el.querySelector('#cs90-clear').onclick = () => {
      activeCampaign = { enabled: false, density: activeCampaign.density || 12, items: [] };
      saveCampaign();
      clearMeshes();
      renderModal();
      onToast?.('Kampaňové billboardy boli vyčistené.');
    };
    el.querySelectorAll('[data-tp]').forEach((btn) => {
      btn.onclick = () => {
        const sl = CURATED_CAMPAIGN_SLOTS.find((s) => s.id === btn.dataset.tp);
        if (sl) {
          close();
          onTeleport?.(sl.viewX, sl.viewZ, sl.x, sl.z, sl.label);
        }
      };
    });
  }

  function open() {
    renderModal();
    ensureModal().classList.remove('hidden');
  }

  function close() {
    modalEl?.classList.add('hidden');
  }

  // Restore any saved campaign automatically on boot
  if (activeCampaign.enabled && activeCampaign.items?.length) {
    mountCampaignIn3D();
  }

  return {
    open,
    close,
    runCampaign,
    clear: () => { activeCampaign.enabled = false; clearMeshes(); saveCampaign(); },
    getSlots: () => CURATED_CAMPAIGN_SLOTS,
    root,
  };
}

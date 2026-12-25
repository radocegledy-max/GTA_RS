/**
 * Reklamné plochy Rimavská Sobota — 100+ Real Surfaces, MP4 Video Ads & Admin Field Marker
 *
 * Zero AI campaign clutter. 100% focused on user-uploaded finished visuals (JPG, PNG, WebP, SVG, PDF)
 * and short commercial films (MP4, WebM, MOV):
 *  - 100 verified high-visibility city surfaces (činžiak blind gables + prime roadside Megaboards/LED)
 *  - Real live 3D street-view photos captured directly from the Three.js scene for every surface
 *  - STRICT 1:1 native aspect-ratio preservation in 3D (panel dynamically matches item.width/item.height inside wall bounds — ZERO stretching or cropping!)
 *  - Hardware-accelerated looping MP4 / WebM THREE.VideoTexture playback directly on 3D buildings
 *  - Admin Driving Mode: drive around Rimavská Sobota, click any building wall or roadside verge,
 *    auto-align & prepare it as a marketing surface, persist it, and assign visuals immediately.
 */

import * as THREE from 'three';
import { roadsideSlots, roadsidePanels } from './roadsideBoards.js';
import {
  listRealBillboards,
  saveRealBillboard,
  deleteRealBillboard,
  processRealBillboardFile,
} from './realBillboardsStore90.js';
import {
  fetchCloudAdsState,
  saveCloudAdsState,
  uploadBillboardMediaToCloud,
  deleteCloudMediaUrls,
  isCloudSyncedVisual,
  AdsAuthError,
  getAdminToken,
  setAdminToken,
  clearAdminToken,
  verifyAdminToken,
} from './cloudAdsSync90.js';

const LS_ASSIGNMENTS = 'gta_rs_surface_assignments_v3';
const LS_CUSTOM_SURFACES = 'gta_rs_custom_surfaces_v1';
const LS_SURFACE_OVERRIDES = 'gta_rs_surface_overrides_v1';
const LS_CLOUD_MIGRATED = 'gta_rs_cloud_migrated_v1';

const ADMIN_PRESETS = [
  { id: 'euro', label: 'Euroboard 5.1×2.4', w: 5.1, h: 2.4 },
  { id: 'mega', label: 'Megaboard 9.6×3.6', w: 9.6, h: 3.6 },
  { id: 'gable', label: 'Štít 10×7', w: 10.0, h: 7.0 },
  { id: 'tall', label: 'Vertikál 6×10', w: 6.0, h: 10.0 },
  { id: 'led169', label: 'LED 16:9 (8.8×5)', w: 8.8, h: 4.95 },
];

function escHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtDuration(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return '';
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {}
}

/**
 * Exact 1:1 native aspect-ratio fitting inside a surface's maximum bounding box.
 * NEVER distorts, NEVER stretches, NEVER crops!
 */
export function fitExactAspect(maxW, maxH, itemW, itemH) {
  const ratio = Math.max(0.15, Math.min(8.0, (itemW || 16) / Math.max(1, itemH || 9)));
  let w = maxW;
  let h = w / ratio;
  if (h > maxH) {
    h = maxH;
    w = h * ratio;
  }
  return {
    w: Math.round(w * 100) / 100,
    h: Math.round(h * 100) / 100,
    ratio,
    fillPct: Math.round(((w * h) / Math.max(0.01, maxW * maxH)) * 100),
  };
}

function isWallSurface(s) {
  return s.kind === 'gable' || s.kind === 'existing_gable' || s.kind === 'custom_wall';
}

function isRoadsideSurface(s) {
  return s.kind === 'roadside' || s.kind === 'existing_roadside' || s.kind === 'existing_totem' || s.kind === 'custom_roadside';
}

function surfaceCategoryLabel(s) {
  if (s.custom) return s.kind === 'custom_roadside' ? 'Vlastná pri ceste' : 'Vlastná stena';
  if (s.kind === 'existing_gable' || s.kind === 'gable') return 'Štít / fasáda';
  if (s.kind === 'existing_totem') return 'Totem';
  return 'Pri ceste / LED';
}

function injectStyles() {
  if (document.getElementById('ad-studio-v4292-css')) return;
  const st = document.createElement('style');
  st.id = 'ad-studio-v4292-css';
  st.textContent = `
#rs-ads-modal {
  position: fixed; inset: 0; z-index: 10060;
  display: flex; align-items: center; justify-content: center;
  background: rgba(8, 12, 22, 0.72);
  backdrop-filter: blur(18px) saturate(140%);
  -webkit-backdrop-filter: blur(18px) saturate(140%);
  padding: 18px;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Plus Jakarta Sans", sans-serif;
  color: #f5f7fa;
}
#rs-ads-modal.hidden { display: none !important; }
.rsa-shell {
  width: min(1420px, 100%); height: min(890px, calc(100dvh - 36px));
  background: #14171f;
  border: 1px solid rgba(255,255,255,0.11);
  border-radius: 18px;
  box-shadow: 0 32px 90px rgba(0,0,0,0.68);
  display: flex; flex-direction: column; overflow: hidden;
}
.rsa-topbar {
  height: 58px; flex: 0 0 58px;
  padding: 0 18px;
  background: rgba(24, 28, 38, 0.92);
  border-bottom: 1px solid rgba(255,255,255,0.08);
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
}
.rsa-title-wrap { display: flex; align-items: center; gap: 10px; min-width: 0; overflow: hidden; }
.rsa-title { font-size: 16px; font-weight: 700; letter-spacing: -0.015em; color: #fff; white-space: nowrap; }
.rsa-meta-pill {
  font-size: 12px; font-weight: 600; color: #a5b4fc;
  background: rgba(99, 102, 241, 0.14);
  border: 1px solid rgba(129, 140, 248, 0.25);
  border-radius: 999px; padding: 4px 10px; white-space: nowrap;
  min-width: 0; overflow: hidden; text-overflow: ellipsis;
}
.rsa-cloud-pill {
  font-size: 11.5px; font-weight: 600; flex-shrink: 0;
  border-radius: 999px; padding: 4px 10px; white-space: nowrap;
  display: inline-flex; align-items: center; gap: 6px;
  border: 1px solid rgba(255,255,255,0.14);
  background: rgba(255,255,255,0.06); color: #cbd5e1;
}
.rsa-cloud-pill.live {
  background: rgba(22, 163, 74, 0.16);
  border-color: rgba(74, 222, 128, 0.35);
  color: #86efac;
}
.rsa-cloud-pill.saving {
  background: rgba(10, 132, 255, 0.16);
  border-color: rgba(56, 189, 248, 0.38);
  color: #7dd3fc;
}
.rsa-cloud-pill.warn {
  background: rgba(245, 158, 11, 0.16);
  border-color: rgba(251, 191, 36, 0.42);
  color: #fde68a;
}
.rsa-cloud-banner {
  padding: 9px 16px;
  background: linear-gradient(90deg, rgba(245, 158, 11, 0.16), rgba(10, 132, 255, 0.14));
  border-bottom: 1px solid rgba(251, 191, 36, 0.32);
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  font-size: 12.5px; color: #fef3c7;
}
.rsa-cloud-banner.hidden { display: none; }
.rsa-top-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
.rsa-btn {
  appearance: none; border: 1px solid rgba(255,255,255,0.12);
  background: rgba(255,255,255,0.06); color: #eef2f8;
  border-radius: 9px; padding: 7px 12px;
  font-size: 12.5px; font-weight: 600; cursor: pointer;
  display: inline-flex; align-items: center; gap: 6px;
  transition: background 0.14s, border-color 0.14s, transform 0.1s;
  white-space: nowrap;
}
.rsa-btn:hover { background: rgba(255,255,255,0.12); border-color: rgba(255,255,255,0.22); }
.rsa-btn:active { transform: scale(0.98); }
.rsa-btn-primary {
  background: #0a84ff; border-color: #0a84ff; color: #fff;
}
.rsa-btn-primary:hover { background: #2693ff; border-color: #2693ff; }
.rsa-btn-green {
  background: #248a3d; border-color: #30d158; color: #fff;
}
.rsa-btn-green:hover { background: #2ca34a; }
.rsa-btn-danger {
  background: rgba(255, 69, 58, 0.14); border-color: rgba(255, 69, 58, 0.35); color: #ff6961;
}
.rsa-btn-danger:hover { background: rgba(255, 69, 58, 0.24); }
.rsa-btn-icon { width: 32px; height: 32px; padding: 0; justify-content: center; font-size: 15px; border-radius: 8px; }

.rsa-body {
  flex: 1; min-height: 0; display: grid; grid-template-columns: 336px 1fr;
}
@media (max-width: 900px) {
  .rsa-body { grid-template-columns: 1fr; grid-template-rows: 270px 1fr; }
}

/* LEFT RAIL: MY VISUALS & MP4s */
.rsa-rail {
  border-right: 1px solid rgba(255,255,255,0.08);
  background: #10131a;
  display: flex; flex-direction: column; min-height: 0;
}
.rsa-rail-head {
  padding: 12px 14px 10px;
  border-bottom: 1px solid rgba(255,255,255,0.07);
}
.rsa-section-label {
  font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em;
  color: #8b95a7; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center;
}
.rsa-dropzone {
  border: 1.5px dashed rgba(10, 132, 255, 0.45);
  background: rgba(10, 132, 255, 0.07);
  border-radius: 11px; padding: 12px 10px;
  text-align: center; cursor: pointer; transition: all 0.15s;
}
.rsa-dropzone:hover, .rsa-dropzone.drag {
  border-color: #0a84ff; background: rgba(10, 132, 255, 0.16);
}
.rsa-drop-title { font-size: 13px; font-weight: 700; color: #fff; }
.rsa-drop-sub { font-size: 11px; color: #9aa5b8; margin-top: 3px; }
.rsa-rail-list {
  flex: 1; min-height: 0; overflow-y: auto; padding: 10px 12px;
  display: flex; flex-direction: column; gap: 8px;
}
.rsa-visual-card {
  background: #181c26; border: 1.5px solid rgba(255,255,255,0.07);
  border-radius: 11px; padding: 8px; cursor: pointer;
  display: grid; grid-template-columns: 96px 1fr; gap: 10px; align-items: center;
  transition: border-color 0.14s, background 0.14s;
}
.rsa-visual-card:hover { background: #1e2330; border-color: rgba(255,255,255,0.18); }
.rsa-visual-card.selected {
  border-color: #0a84ff; background: rgba(10, 132, 255, 0.13);
  box-shadow: 0 0 0 1px rgba(10, 132, 255, 0.45);
}
.rsa-vthumb-box {
  width: 96px; height: 64px; border-radius: 7px; overflow: hidden;
  background: #0a0c10; border: 1px solid rgba(255,255,255,0.08);
  display: flex; align-items: center; justify-content: center; position: relative;
}
.rsa-vthumb-box img {
  max-width: 100%; max-height: 100%; width: auto; height: auto;
  object-fit: contain; display: block;
}
.rsa-vid-badge {
  position: absolute; bottom: 4px; left: 4px;
  background: rgba(10, 132, 255, 0.92); color: #fff;
  font-size: 9.5px; font-weight: 800; padding: 1.5px 5px; border-radius: 4px;
  letter-spacing: 0.02em;
}
.rsa-vinfo { min-width: 0; }
.rsa-vname {
  font-size: 12.5px; font-weight: 700; color: #f5f7fa;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.rsa-vsub { font-size: 11px; color: #94a3b8; margin-top: 2px; }
.rsa-vfoot { display: flex; align-items: center; justify-content: space-between; margin-top: 5px; gap: 6px; }
.rsa-vcount {
  font-size: 10.5px; font-weight: 700; padding: 2px 7px; border-radius: 999px;
  background: rgba(255,255,255,0.06); color: #9aa5b8;
}
.rsa-vcount.active { background: rgba(48, 209, 88, 0.18); color: #30d158; }
.rsa-vmini-btns { display: flex; gap: 4px; }
.rsa-vmini {
  background: rgba(255,255,255,0.07); border: none; color: #cbd5e1;
  width: 24px; height: 22px; border-radius: 6px; cursor: pointer; font-size: 11px;
  display: inline-flex; align-items: center; justify-content: center;
}
.rsa-vmini:hover { background: rgba(255,255,255,0.16); color: #fff; }
.rsa-vmini.del:hover { background: rgba(255, 69, 58, 0.3); color: #ff6961; }

.rsa-rail-foot {
  padding: 10px 12px; border-top: 1px solid rgba(255,255,255,0.08);
  display: flex; gap: 8px; flex-wrap: wrap;
}
.rsa-rail-foot .rsa-btn { flex: 1; justify-content: center; font-size: 12px; padding: 8px 8px; }

/* RIGHT MAIN AREA: 100+ REAL PHOTO SURFACES */
.rsa-main { display: flex; flex-direction: column; min-height: 0; background: #14171f; }
.rsa-filterbar {
  padding: 11px 16px; border-bottom: 1px solid rgba(255,255,255,0.08);
  display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
  background: rgba(20, 23, 31, 0.96);
}
.rsa-search {
  flex: 1; min-width: 190px; max-width: 290px;
  background: #0d1016; border: 1px solid rgba(255,255,255,0.12);
  border-radius: 9px; padding: 7px 11px; color: #fff; font-size: 12.5px; outline: none;
}
.rsa-search:focus { border-color: #0a84ff; }
.rsa-seg {
  display: inline-flex; background: #0d1016; padding: 3px; border-radius: 9px;
  border: 1px solid rgba(255,255,255,0.08); gap: 2px;
}
.rsa-seg-btn {
  appearance: none; border: none; background: transparent; color: #9aa5b8;
  font-size: 11.5px; font-weight: 600; padding: 5px 10px; border-radius: 7px; cursor: pointer;
}
.rsa-seg-btn.active { background: #262c3b; color: #fff; }
.rsa-check-pill {
  display: inline-flex; align-items: center; gap: 6px;
  font-size: 12px; font-weight: 600; color: #cbd5e1;
  background: #0d1016; border: 1px solid rgba(255,255,255,0.10);
  padding: 5px 10px; border-radius: 9px; cursor: pointer; user-select: none;
}
.rsa-check-pill input { accent-color: #0a84ff; margin: 0; }
.rsa-active-banner {
  padding: 8px 16px; background: rgba(10, 132, 255, 0.11);
  border-bottom: 1px solid rgba(10, 132, 255, 0.25);
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  font-size: 12.5px; color: #dbeafe;
}
.rsa-active-banner.hidden { display: none; }

.rsa-grid {
  flex: 1; min-height: 0; overflow-y: auto; padding: 14px 16px;
  display: grid; grid-template-columns: repeat(auto-fill, minmax(268px, 1fr));
  grid-auto-rows: max-content; align-items: start; align-content: start;
  gap: 14px;
}
.rsa-scard {
  background: #1a1e29; border: 1px solid rgba(255,255,255,0.08);
  border-radius: 13px; overflow: hidden; display: flex; flex-direction: column;
  transition: border-color 0.14s, transform 0.12s;
}
.rsa-scard:hover { border-color: rgba(255,255,255,0.2); }
.rsa-scard.assigned { border-color: rgba(48, 209, 88, 0.45); }
.rsa-sphoto-wrap {
  position: relative; width: 100%; height: 156px; flex: 0 0 156px;
  background: #0c0f15; overflow: hidden; cursor: pointer;
}
.rsa-sphoto-wrap img {
  width: 100%; height: 100%; object-fit: cover; display: block;
}
.rsa-sphoto-ph {
  width: 100%; height: 100%; display: flex; align-items: center; justify-content: center;
  color: #64748b; font-size: 11.5px; font-weight: 600;
}
.rsa-sbadges {
  position: absolute; top: 7px; left: 7px; right: 7px;
  display: flex; justify-content: space-between; gap: 6px; pointer-events: none;
}
.rsa-sbadge {
  background: rgba(12, 16, 24, 0.78); backdrop-filter: blur(8px);
  color: #e2e8f0; font-size: 10.5px; font-weight: 700;
  padding: 3px 7px; border-radius: 6px; border: 1px solid rgba(255,255,255,0.12);
}
.rsa-sbadge.ok { background: rgba(22, 163, 74, 0.88); color: #fff; border-color: rgba(134, 239, 172, 0.4); }
.rsa-sbadge.fit { background: rgba(10, 132, 255, 0.88); color: #fff; border-color: rgba(147, 197, 253, 0.4); }
.rsa-sbadge.custom { background: rgba(245, 158, 11, 0.9); color: #111; border-color: rgba(254, 240, 138, 0.5); }

.rsa-scard-body { padding: 10px 11px 11px; display: flex; flex-direction: column; gap: 7px; }
.rsa-stitle {
  font-size: 13px; font-weight: 700; color: #f8fafc;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.rsa-smeta {
  font-size: 11px; color: #94a3b8; display: flex; justify-content: space-between; gap: 6px;
}
.rsa-sfit-note {
  font-size: 11px; color: #7dd3fc; font-weight: 600;
}
.rsa-sactions { display: flex; gap: 6px; align-items: center; }
.rsa-select {
  flex: 1; min-width: 0;
  background: #0f131b; border: 1px solid rgba(255,255,255,0.13);
  color: #eef2f8; border-radius: 8px; padding: 6px 8px; font-size: 11.5px; outline: none;
}
.rsa-select:focus { border-color: #0a84ff; }
.rsa-btn-edit-on { background: #0a84ff !important; border-color: #38bdf8 !important; color: #fff !important; }
.rsa-btn-edited { border-color: rgba(250, 204, 21, 0.55) !important; color: #fde047 !important; }
.rsa-sedit-panel {
  margin-top: 4px; padding: 9px 9px 8px;
  background: #10131c; border: 1px solid rgba(56, 189, 248, 0.28);
  border-radius: 10px; display: flex; flex-direction: column; gap: 7px;
}
.rsa-sedit-row {
  display: grid; grid-template-columns: 78px 22px 1fr 22px 44px;
  align-items: center; gap: 5px; font-size: 11px; color: #cbd5e1;
}
.rsa-sedit-lbl { font-weight: 600; color: #94a3b8; white-space: nowrap; }
.rsa-sedit-val { font-variant-numeric: tabular-nums; text-align: right; color: #7dd3fc; font-weight: 700; font-size: 10.5px; }
.rsa-sedit-range { width: 100%; accent-color: #0a84ff; margin: 0; cursor: pointer; height: 14px; }
.rsa-sedit-step {
  width: 22px; height: 22px; border-radius: 6px; padding: 0;
  border: 1px solid rgba(255,255,255,0.12); background: rgba(255,255,255,0.06);
  color: #e2e8f0; font-size: 10px; font-weight: 700; cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center;
}
.rsa-sedit-step:hover { background: rgba(56, 189, 248, 0.24); border-color: #38bdf8; color: #fff; }
.rsa-sedit-dims {
  display: grid; grid-template-columns: 1fr 1fr auto; gap: 6px; align-items: end;
  padding-top: 3px; border-top: 1px solid rgba(255,255,255,0.07);
}
.rsa-sedit-dimf { display: flex; flex-direction: column; gap: 2px; font-size: 10px; color: #94a3b8; font-weight: 600; }
.rsa-sedit-num {
  background: #0a0d14; border: 1px solid rgba(255,255,255,0.13); color: #fff;
  border-radius: 6px; padding: 4px 6px; font-size: 11.5px; width: 100%; box-sizing: border-box;
  font-variant-numeric: tabular-nums; outline: none;
}
.rsa-sedit-num:focus { border-color: #38bdf8; }

/* LIGHTBOX PREVIEW (IMAGES + MP4 VIDEO) */
#rsa-lightbox {
  position: fixed; inset: 0; z-index: 10090;
  background: rgba(5, 8, 15, 0.90); backdrop-filter: blur(16px);
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: 24px;
}
#rsa-lightbox.hidden { display: none !important; }
.rsa-lb-media {
  max-width: 90vw; max-height: 76vh; border-radius: 12px;
  box-shadow: 0 24px 80px rgba(0,0,0,0.8); background: #000;
  object-fit: contain;
}
.rsa-lb-bar {
  margin-top: 14px; display: flex; align-items: center; gap: 12px;
  color: #e2e8f0; font-size: 13px; font-weight: 600;
}

/* ADMIN DRIVING SURFACE MARKER HUD */
#rsa-admin-hud {
  position: fixed; top: 64px; left: 50%; transform: translateX(-50%);
  z-index: 9500;
  background: rgba(16, 20, 28, 0.90);
  backdrop-filter: blur(16px) saturate(140%);
  -webkit-backdrop-filter: blur(16px) saturate(140%);
  border: 1px solid rgba(56, 189, 248, 0.45);
  box-shadow: 0 14px 40px rgba(0,0,0,0.55);
  border-radius: 999px; padding: 7px 12px 7px 16px;
  display: flex; align-items: center; gap: 10px;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif;
  color: #f8fafc; font-size: 12.5px; font-weight: 600;
  max-width: calc(100vw - 24px); flex-wrap: wrap; justify-content: center;
}
#rsa-admin-hud.hidden { display: none !important; }
.rsa-admin-dot {
  width: 9px; height: 9px; border-radius: 50%; background: #38bdf8;
  box-shadow: 0 0 10px #38bdf8;
}
#rsa-admin-pop {
  position: fixed; right: 18px; bottom: 22px; z-index: 9520;
  width: min(350px, calc(100vw - 36px));
  background: rgba(18, 22, 31, 0.96);
  backdrop-filter: blur(18px);
  border: 1px solid rgba(56, 189, 248, 0.45);
  border-radius: 16px; padding: 14px;
  box-shadow: 0 24px 64px rgba(0,0,0,0.68);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif;
  color: #f8fafc; display: flex; flex-direction: column; gap: 10px;
}
#rsa-admin-pop.hidden { display: none !important; }

/* ADMIN CODE DIALOG (v68) */
#rsa-code-dialog {
  position: fixed; inset: 0; z-index: 10090;
  display: flex; align-items: center; justify-content: center; padding: 16px;
  background: rgba(8, 12, 22, 0.66);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif;
}
#rsa-code-dialog.hidden { display: none !important; }
.rsa-code-card {
  width: min(400px, 100%); box-sizing: border-box;
  background: rgba(18, 22, 31, 0.98);
  border: 1px solid rgba(56, 189, 248, 0.45);
  border-radius: 16px; padding: 18px;
  box-shadow: 0 24px 64px rgba(0,0,0,0.68);
  color: #f8fafc; display: flex; flex-direction: column; gap: 10px;
}
.rsa-code-title { font-size: 15px; font-weight: 700; }
.rsa-code-text { margin: 0; font-size: 12.5px; line-height: 1.45; color: #cbd5e1; }
.rsa-code-msg { min-height: 16px; font-size: 12px; font-weight: 600; color: #fde68a; }
.rsa-code-actions { display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap; }
.rsa-code-note { font-size: 11px; color: #94a3b8; }
.rsa-pop-title { font-size: 14px; font-weight: 700; display: flex; justify-content: space-between; align-items: center; }
.rsa-pop-field { display: flex; flex-direction: column; gap: 4px; font-size: 11.5px; color: #94a3b8; font-weight: 600; }
.rsa-pop-input {
  background: #0d1118; border: 1px solid rgba(255,255,255,0.14); color: #fff;
  border-radius: 8px; padding: 7px 9px; font-size: 12.5px; outline: none; width: 100%; box-sizing: border-box;
}
.rsa-pop-input:focus { border-color: #38bdf8; }
.rsa-pop-row { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 7px; }
.rsa-preset-row { display: flex; flex-wrap: wrap; gap: 5px; }
.rsa-preset-chip {
  background: rgba(255,255,255,0.07); border: 1px solid rgba(255,255,255,0.11);
  color: #cbd5e1; border-radius: 7px; padding: 4px 7px; font-size: 11px; font-weight: 600; cursor: pointer;
}
.rsa-preset-chip:hover { background: rgba(56, 189, 248, 0.2); border-color: #38bdf8; color: #fff; }
`;
  document.head.appendChild(st);
}

export function createCampaignStudio90({
  scene,
  dem,
  renderer = null,
  camera = null,
  adStudio = null,
  surfaces = [],
  streetAt = null,
  onTeleport = () => {},
  onToast = () => {},
}) {
  injectStyles();

  // Persistent custom admin-marked surfaces + assignments + per-surface move/resize overrides
  let customSurfaces = loadJson(LS_CUSTOM_SURFACES, []);
  if (!Array.isArray(customSurfaces)) customSurfaces = [];
  let assignments = loadJson(LS_ASSIGNMENTS, {});
  if (!assignments || typeof assignments !== 'object') assignments = {};
  let surfaceOverrides = loadJson(LS_SURFACE_OVERRIDES, {});
  if (!surfaceOverrides || typeof surfaceOverrides !== 'object') surfaceOverrides = {};

  let visuals = []; // user-uploaded images + MP4 videos from IndexedDB
  let selectedVisualId = '';
  let editingSurfaceId = ''; // currently expanded move/resize drawer on a surface card
  let filterCat = 'all'; // all | wall | roadside | custom | assigned | free
  let filterSearch = '';
  let filterFitOnly = false;
  let modalOpen = false;
  let adminMode = false;

  const photoCache = new Map(); // surfaceId -> dataUrl
  const photoQueue = [];
  let photoPumpRunning = false;

  // 3D mounting roots & live video texture pool
  const mountRoot = new THREE.Group();
  mountRoot.name = 'MarketingSurfaces90';
  scene.add(mountRoot);

  const highlightMesh = new THREE.Group();
  highlightMesh.visible = false;
  scene.add(highlightMesh);

  const adminHoverGroup = new THREE.Group();
  adminHoverGroup.visible = false;
  scene.add(adminHoverGroup);

  const mountedTextures = [];
  const activeVideos = new Map(); // visualId -> { videoEl, url, isObjectUrl, tex }
  const hiddenExistingIds = new Set();

  // Global cloud sync state (shared across ALL visitors & devices via /api/ads-state + Vercel Blob CDN)
  let cloudStatus = 'loading'; // loading | live | saving | uploading | warn | offline
  let cloudStatusText = '☁️ Načítavam z cloudu…';
  let cloudConfigured = true;
  let cloudSnapshot = null; // last known cloud payload
  let cloudSaveTimer = 0;
  let cloudSaveChain = Promise.resolve();
  let cloudSyncInFlight = false;
  let hasPendingLocalOnly = false;
  let pendingLocalSummary = '';

  // Admin code (v68): only the holder of the code may change what all visitors see.
  const LOCKED_TEXT = '🔒 Len na tomto zariadení';
  let saveWaitingForCode = false; // an edit was made that the cloud has not received for lack of a code
  let codePromptDismissed = false; // ask by ourselves once per page load, then only on request

  function codeButtonLabel() {
    return getAdminToken() ? '🔓 Správca' : '🔑 Kód správcu';
  }

  function refreshCodeButtons() {
    document.querySelectorAll('[data-rsa-code-btn]').forEach((el) => { el.textContent = codeButtonLabel(); });
  }

  // Returns true when err was about the admin code and has been explained to the user.
  function handleAuthError(err, { ask = true } = {}) {
    if (!(err instanceof AdsAuthError)) return false;
    if (err.reason === 'server') {
      setCloudStatus('warn', '⚠️ Ukladanie pre všetkých je vypnuté');
      onToast(err.message, 7);
      return true;
    }
    if (err.reason === 'rejected') clearAdminToken();
    saveWaitingForCode = true;
    recomputePendingLocal();
    setCloudStatus('warn', LOCKED_TEXT);
    refreshCodeButtons();
    if (err.reason === 'rejected') {
      onToast(err.message, 6);
      openCodeDialog('Kód správcu nesedí alebo sa zmenil. Zadaj ho znova.');
    } else if (ask || !codePromptDismissed) {
      openCodeDialog();
    }
    return true;
  }

  function persistLocalCache() {
    saveJson(LS_ASSIGNMENTS, assignments);
    saveJson(LS_CUSTOM_SURFACES, customSurfaces);
    saveJson(LS_SURFACE_OVERRIDES, surfaceOverrides);
  }

  function setCloudStatus(status, text) {
    cloudStatus = status;
    cloudStatusText = text;
    const pill = modalEl?.querySelector('#rsa-cloud-pill');
    if (pill) {
      pill.className = `rsa-cloud-pill ${status === 'live' ? 'live' : (status === 'saving' || status === 'uploading' || status === 'loading') ? 'saving' : 'warn'}`;
      pill.textContent = text;
    }
    const hudSync = adminHud?.querySelector('#rsa-adm-sync');
    if (hudSync) hudSync.textContent = text;
  }

  function recomputePendingLocal() {
    const unsyncedVisuals = visuals.filter((v) => !isCloudSyncedVisual(v)).length;
    if (!cloudSnapshot || !cloudSnapshot.updatedAt) {
      const hasAny =
        unsyncedVisuals > 0 ||
        Object.keys(assignments).length > 0 ||
        customSurfaces.length > 0 ||
        Object.keys(surfaceOverrides).length > 0;
      hasPendingLocalOnly = hasAny;
      pendingLocalSummary = hasAny
        ? `${visuals.length} vizuálov, ${Object.keys(assignments).length} nasadených, ${customSurfaces.length} vlastných plôch`
        : '';
      return;
    }
    const cloudMediaIds = new Set((cloudSnapshot.media || []).map((m) => m.id));
    const localOnlyVis = visuals.filter((v) => !isCloudSyncedVisual(v) && !cloudMediaIds.has(v.id)).length;
    const cloudCustomIds = new Set((cloudSnapshot.customSurfaces || []).map((c) => c.id));
    const localOnlyCustom = customSurfaces.filter((c) => !cloudCustomIds.has(c.id)).length;
    const localOnlyAssign = Object.entries(assignments).filter(
      ([sid, vid]) => cloudSnapshot.assignments?.[sid] !== vid
    ).length;
    hasPendingLocalOnly = localOnlyVis > 0 || localOnlyCustom > 0 || localOnlyAssign > 0;
    const parts = [];
    if (localOnlyVis > 0) parts.push(`${localOnlyVis} vizuálov`);
    if (localOnlyAssign > 0) parts.push(`${localOnlyAssign} nasadení`);
    if (localOnlyCustom > 0) parts.push(`${localOnlyCustom} vlastných plôch`);
    pendingLocalSummary = parts.join(', ');
  }

  function mergeVisualLists(cloudMedia, localVisuals) {
    const localById = new Map((localVisuals || []).map((v) => [v.id, v]));
    const seen = new Set();
    const merged = [];

    for (const cm of (cloudMedia || [])) {
      if (!cm?.id || seen.has(cm.id)) continue;
      seen.add(cm.id);
      const loc = localById.get(cm.id);
      merged.push({
        ...(loc || {}),
        ...cm,
        // Keep fast local dataUrl/videoBlob if present on this device; otherwise use public HTTPS CDN URLs
        dataUrl: loc?.dataUrl || cm.posterUrl || (cm.kind === 'image' ? cm.mediaUrl : ''),
        videoBlob: loc?.videoBlob || null,
        mediaUrl: cm.mediaUrl,
        posterUrl: cm.posterUrl || (cm.kind === 'image' ? cm.mediaUrl : ''),
        cloudSynced: true,
      });
    }

    // Keep any local-only visuals that haven't been uploaded to cloud yet so user NEVER loses laptop work!
    for (const lv of (localVisuals || [])) {
      if (!lv?.id || seen.has(lv.id)) continue;
      if (!isCloudSyncedVisual(lv)) {
        seen.add(lv.id);
        merged.push(lv);
      }
    }

    merged.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    return merged;
  }

  async function ensureVisualsUploaded(listToUpload = visuals) {
    const unsynced = listToUpload.filter((v) => !isCloudSyncedVisual(v));
    if (!unsynced.length) return 0;
    let uploadedCount = 0;
    for (let i = 0; i < unsynced.length; i++) {
      const item = unsynced[i];
      setCloudStatus('uploading', `☁️ Nahrávam ${i + 1}/${unsynced.length}…`);
      try {
        const synced = await uploadBillboardMediaToCloud(item, (pct) => {
          setCloudStatus('uploading', `☁️ Nahrávam ${i + 1}/${unsynced.length} (${pct} %)…`);
        });
        // Update in visuals array & local IndexedDB cache
        const idx = visuals.findIndex((v) => v.id === item.id);
        if (idx >= 0) visuals[idx] = synced;
        try { await saveRealBillboard(synced); } catch {}
        uploadedCount++;
      } catch (err) {
        console.warn('[campaignStudio90] Cloud media upload failed:', item.name, err);
        throw err;
      }
    }
    return uploadedCount;
  }

  function scheduleCloudSave(immediate = false) {
    if (!cloudConfigured) return;
    clearTimeout(cloudSaveTimer);
    if (!getAdminToken()) {
      // The edit stays on this device; nothing is sent, so the server is not asked in vain.
      handleAuthError(new AdsAuthError('missing'), { ask: false });
      return;
    }
    setCloudStatus('saving', '⏳ Ukladám pre všetkých…');
    const run = () => {
      cloudSaveChain = cloudSaveChain.then(async () => {
        cloudSyncInFlight = true;
        try {
          await ensureVisualsUploaded(visuals);
          const saved = await saveCloudAdsState({
            assignments,
            customSurfaces,
            surfaceOverrides,
            media: visuals,
          });
          cloudSnapshot = saved;
          saveWaitingForCode = false;
          try { localStorage.setItem(LS_CLOUD_MIGRATED, '1'); } catch {}
          recomputePendingLocal();
          setCloudStatus('live', '☁️ Live pre všetkých');
          if (modalOpen) {
            const banner = modalEl.querySelector('#rsa-cloud-banner');
            if (banner) banner.classList.toggle('hidden', !hasPendingLocalOnly);
          }
        } catch (err) {
          console.warn('[campaignStudio90] Cloud save failed:', err);
          recomputePendingLocal();
          if (!handleAuthError(err)) setCloudStatus('warn', '⚠️ Neuložené do cloudu');
        } finally {
          cloudSyncInFlight = false;
        }
      });
      return cloudSaveChain;
    };
    if (immediate) {
      run();
    } else {
      cloudSaveTimer = setTimeout(run, 480);
    }
  }

  async function syncAllLocalToCloud({ silent = false } = {}) {
    if (cloudSyncInFlight) return;
    if (!getAdminToken()) {
      handleAuthError(new AdsAuthError('missing'), { ask: !silent });
      return;
    }
    cloudSyncInFlight = true;
    try {
      setCloudStatus('uploading', '☁️ Publikujem do cloudu…');
      const uploaded = await ensureVisualsUploaded(visuals);
      const saved = await saveCloudAdsState({
        assignments,
        customSurfaces,
        surfaceOverrides,
        media: visuals,
      });
      cloudSnapshot = saved;
      saveWaitingForCode = false;
      persistLocalCache();
      try { localStorage.setItem(LS_CLOUD_MIGRATED, '1'); } catch {}
      recomputePendingLocal();
      setCloudStatus('live', '☁️ Live pre všetkých');
      if (!silent) {
        onToast(
          `☁️ Publikované pre všetkých (${visuals.length} vizuálov, ${Object.keys(assignments).length} nasadených plôch${uploaded ? `, nahraných ${uploaded} súborov` : ''}).`
        );
      }
      if (modalOpen) renderModal();
    } catch (err) {
      if (!handleAuthError(err, { ask: !silent })) {
        setCloudStatus('warn', '⚠️ Chyba nahrávania');
        if (!silent) onToast(`Chyba pri publikovaní do cloudu: ${err?.message || 'skús znova'}`);
      }
      if (modalOpen) renderModal();
    } finally {
      cloudSyncInFlight = false;
    }
  }

  async function hydrateFromCloud({ initial = false, silent = true } = {}) {
    if (cloudSyncInFlight) return;
    try {
      setCloudStatus('loading', '☁️ Synchronizujem…');
      const localVisuals = await listRealBillboards();
      const cloud = await fetchCloudAdsState();
      cloudConfigured = cloud.configured !== false;
      cloudSnapshot = cloud;

      const hasLocalData =
        localVisuals.length > 0 ||
        Object.keys(assignments).length > 0 ||
        customSurfaces.length > 0 ||
        Object.keys(surfaceOverrides).length > 0;

      if (!cloudConfigured) {
        visuals = localVisuals;
        setCloudStatus('warn', '⚠️ Iba lokálne (bez cloudu)');
        if (Object.keys(assignments).length && visuals.length) await mountAllAssignments();
        if (modalOpen) renderModal();
        return;
      }

      if (cloud.updatedAt === 0 && hasLocalData) {
        // First-time seamless migration from Ceco's laptop (cloud empty, local browser has saved billboards!)
        visuals = localVisuals;
        if (Object.keys(assignments).length && visuals.length) {
          await mountAllAssignments();
        }
        recomputePendingLocal();
        if (modalOpen) renderModal();
        if (getAdminToken()) {
          onToast('☁️ Zistené tvoje lokálne reklamné plochy — automaticky publikujem do cloudu pre všetkých…');
          await syncAllLocalToCloud({ silent: false });
        } else {
          // A visitor's own try-outs are never published by themselves; only the admin can do that.
          setCloudStatus('warn', LOCKED_TEXT);
        }
        return;
      }

      // Cloud has live published state (or both are empty)
      let alreadyMigrated = false;
      try { alreadyMigrated = localStorage.getItem(LS_CLOUD_MIGRATED) === '1'; } catch {}
      const localUnsynced = localVisuals.filter((v) => !isCloudSyncedVisual(v));
      const cloudMediaIds = new Set((cloud.media || []).map((m) => m.id));
      const hasLegacyUnsynced =
        localUnsynced.some((v) => !cloudMediaIds.has(v.id)) ||
        (!alreadyMigrated && hasLocalData);

      visuals = mergeVisualLists(cloud.media, localVisuals);

      if (hasLegacyUnsynced) {
        // Keep local-only legacy laptop surfaces/assignments merged alongside cloud so NOTHING is lost;
        // banner will let user publish them with 1 click!
        const mergedCustom = [...(cloud.customSurfaces || [])];
        const seenCid = new Set(mergedCustom.map((c) => c.id));
        for (const lc of customSurfaces) {
          if (lc?.id && !seenCid.has(lc.id)) {
            seenCid.add(lc.id);
            mergedCustom.push(lc);
          }
        }
        customSurfaces = mergedCustom;
        assignments = { ...assignments, ...(cloud.assignments || {}) };
        surfaceOverrides = { ...surfaceOverrides, ...(cloud.surfaceOverrides || {}) };
      } else {
        // Clean global adoption — additions, edits, AND deletions from any device sync 1:1!
        customSurfaces = Array.isArray(cloud.customSurfaces) ? cloud.customSurfaces : [];
        assignments = cloud.assignments && typeof cloud.assignments === 'object' ? { ...cloud.assignments } : {};
        surfaceOverrides = cloud.surfaceOverrides && typeof cloud.surfaceOverrides === 'object' ? { ...cloud.surfaceOverrides } : {};
        persistLocalCache();
        try { localStorage.setItem(LS_CLOUD_MIGRATED, '1'); } catch {}
      }

      // Refresh cached base surfaces & invalidate stale card photos
      baseSurfaceMap.clear();
      photoCache.clear();
      await mountAllAssignments();

      recomputePendingLocal();
      if (!hasPendingLocalOnly) saveWaitingForCode = false;
      setCloudStatus('live', hasPendingLocalOnly ? '⚠️ Čaká lokálna zmena' : '☁️ Live pre všetkých');
      if (!selectedVisualId && visuals.length) selectedVisualId = visuals[0].id;
      if (modalOpen) renderModal();
      if (!silent && !initial) {
        onToast(`☁️ Načítané z cloudu (${visuals.length} vizuálov, ${Object.keys(assignments).length} nasadených plôch).`);
      }
    } catch (err) {
      console.warn('[campaignStudio90] Cloud hydrate fallback to local:', err);
      visuals = await listRealBillboards();
      if (Object.keys(assignments).length && visuals.length) {
        await mountAllAssignments();
      }
      setCloudStatus('warn', '⚠️ Offline · lokálna pamäť');
      if (modalOpen) renderModal();
    }
  }

  // Unlock muted MP4 billboard autoplay on first user gesture (Safari/Chrome policy safeguard)
  function unlockAllBillboardVideos() {
    for (const v of activeVideos.values()) {
      if (v?.videoEl && v.videoEl.paused) {
        v.videoEl.play().catch(() => {});
      }
    }
  }
  window.addEventListener('pointerdown', unlockAllBillboardVideos, { passive: true });
  window.addEventListener('keydown', unlockAllBillboardVideos, { passive: true });

  // Immutable base coordinates/dimensions per surface so dx/dy/scale/reset are always exact
  const baseSurfaceMap = new Map();
  function ensureBaseSurface(s) {
    if (!baseSurfaceMap.has(s.id)) {
      baseSurfaceMap.set(s.id, {
        x: s.x,
        z: s.z,
        yOff: s.yOff || 6.0,
        w: s.w,
        h: s.h,
      });
    }
    return baseSurfaceMap.get(s.id);
  }

  function applySurfaceOverride(s) {
    const base = ensureBaseSurface(s);
    const ov = surfaceOverrides[s.id];
    const rotY = s.rotY || 0;
    const nx = Math.sin(rotY);
    const nz = Math.cos(rotY);
    // Right vector when viewer faces the wall (camera forward = -normal, right = forward x up = (cos, -sin))
    const rx = Math.cos(rotY);
    const rz = -Math.sin(rotY);
    const dx = Number.isFinite(ov?.dx) ? ov.dx : 0;
    const dy = Number.isFinite(ov?.dy) ? ov.dy : 0;
    const w = Number.isFinite(ov?.w) ? Math.max(1.2, Math.min(24, ov.w)) : base.w;
    const h = Number.isFinite(ov?.h) ? Math.max(1.0, Math.min(18, ov.h)) : base.h;
    const x = Math.round((base.x + rx * dx) * 100) / 100;
    const z = Math.round((base.z + rz * dx) * 100) / 100;
    const yOff = Math.round(Math.max(1.2, Math.min(36, base.yOff + dy)) * 100) / 100;
    s.x = x;
    s.z = z;
    s.yOff = yOff;
    s.w = Math.round(w * 100) / 100;
    s.h = Math.round(h * 100) / 100;
    s.viewX = Math.round((x + nx * 22) * 10) / 10;
    s.viewZ = Math.round((z + nz * 22) * 10) / 10;
    s._baseX = base.x;
    s._baseZ = base.z;
    s._baseYOff = base.yOff;
    s._baseW = base.w;
    s._baseH = base.h;
    s._dx = Math.round(dx * 100) / 100;
    s._dy = Math.round(dy * 100) / 100;
    s._edited = !!(ov && (Math.abs(dx) > 0.01 || Math.abs(dy) > 0.01 || Math.abs(w - base.w) > 0.02 || Math.abs(h - base.h) > 0.02));
    return s;
  }

  function allSurfaces() {
    const list = [...customSurfaces, ...surfaces];
    for (const s of list) applySurfaceOverride(s);
    return list;
  }

  function surfaceById(id) {
    const raw = customSurfaces.find((s) => s.id === id) || surfaces.find((s) => s.id === id) || null;
    return raw ? applySurfaceOverride(raw) : null;
  }

  function visualById(id) {
    return visuals.find((v) => v.id === id) || null;
  }

  // ---------------------------------------------------------------------------
  // 1. LIVE 3D SURFACE PHOTOGRAPHER (captures crisp real 3D street photo per spot)
  // ---------------------------------------------------------------------------
  function buildCyanFrame(w, h) {
    const grp = new THREE.Group();
    const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, 0.14));
    const lineMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, linewidth: 2 });
    grp.add(new THREE.LineSegments(edgeGeo, lineMat));
    const fillMat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), fillMat);
    grp.add(plane);
    return grp;
  }

  function captureSurfacePhoto(slot) {
    if (!renderer || !camera || !slot) return '';
    const glCanvas = renderer.domElement;
    if (!glCanvas || !glCanvas.width || !glCanvas.height) return '';

    const savedPos = camera.position.clone();
    const savedQuat = camera.quaternion.clone();
    const savedFov = camera.fov;
    const savedAspect = camera.aspect;
    const prevShadow = renderer.shadowMap.enabled;
    const prevPR = renderer.getPixelRatio();
    const prevSize = new THREE.Vector2();
    renderer.getSize(prevSize);

    const nx = Math.sin(slot.rotY || 0);
    const nz = Math.cos(slot.rotY || 0);
    // Anchor photo camera to building wall's base center so when user shifts dx/dy the building stays steady and billboard visibly glides!
    const anchorX = slot._baseX ?? slot.x;
    const anchorZ = slot._baseZ ?? slot.z;
    const anchorGround = dem.heightAt(anchorX, anchorZ);
    const anchorY = anchorGround + (slot._baseYOff ?? slot.yOff ?? 6.0);
    const baseY = dem.heightAt(slot.x, slot.z);
    const targetY = baseY + (slot.yOff || 6.0);

    // Pull camera back slightly if shifted far along wall so whole shifted surface stays cleanly in frame
    const shiftSpan = Math.max(Math.abs(slot._dx || 0) * 1.4, Math.abs(slot._dy || 0) * 1.2);
    const dist = Math.max(15, Math.min(40, Math.max(slot.w, slot.h, slot._baseW || slot.w, slot._baseH || slot.h) * 2.15 + 6.5 + shiftSpan));
    const camX = anchorX + nx * dist;
    const camZ = anchorZ + nz * dist;
    const camGround = dem.heightAt(camX, camZ);
    const camY = Math.max(camGround + 2.6, Math.min(anchorY - 0.8, camGround + 6.5));

    // Show cyan target frame ONLY if unassigned so user sees the exact placement spot on the building!
    const isAssigned = !!assignments[slot.id];
    highlightMesh.clear();
    if (!isAssigned) {
      const f = buildCyanFrame(slot.w, slot.h);
      highlightMesh.add(f);
      highlightMesh.position.set(slot.x + nx * 0.14, targetY, slot.z + nz * 0.14);
      highlightMesh.rotation.set(0, slot.rotY || 0, 0);
      highlightMesh.visible = true;
    } else {
      highlightMesh.visible = false;
    }

    const prevAdminVis = adminHoverGroup.visible;
    adminHoverGroup.visible = false;

    let dataUrl = '';
    try {
      renderer.shadowMap.enabled = false;
      renderer.setPixelRatio(1);
      renderer.setSize(448, 252, false);
      camera.aspect = 448 / 252;
      camera.fov = 46;
      camera.updateProjectionMatrix();
      camera.position.set(camX, camY, camZ);
      camera.lookAt(anchorX, anchorY, anchorZ);
      renderer.render(scene, camera);
      dataUrl = glCanvas.toDataURL('image/jpeg', 0.80);
    } catch {
      dataUrl = '';
    } finally {
      highlightMesh.visible = false;
      highlightMesh.clear();
      adminHoverGroup.visible = prevAdminVis;
      renderer.shadowMap.enabled = prevShadow;
      renderer.setPixelRatio(prevPR);
      renderer.setSize(prevSize.x, prevSize.y, false);
      camera.position.copy(savedPos);
      camera.quaternion.copy(savedQuat);
      camera.fov = savedFov;
      camera.aspect = savedAspect;
      camera.updateProjectionMatrix();
    }

    if (dataUrl) photoCache.set(slot.id, dataUrl);
    return dataUrl;
  }

  function schedulePhotoCapture(slotId) {
    if (photoCache.has(slotId) || photoQueue.includes(slotId)) return;
    photoQueue.push(slotId);
    if (!photoPumpRunning) pumpPhotos(140);
  }

  function pumpPhotos(delayMs = 45) {
    if (!modalOpen || !photoQueue.length) {
      photoPumpRunning = false;
      try { if (renderer && camera) renderer.render(scene, camera); } catch {}
      return;
    }
    photoPumpRunning = true;
    setTimeout(() => {
      if (!modalOpen || !photoQueue.length) {
        photoPumpRunning = false;
        try { if (renderer && camera) renderer.render(scene, camera); } catch {}
        return;
      }
      const sid = photoQueue.shift();
      if (sid && !photoCache.has(sid)) {
        const slot = surfaceById(sid);
        if (slot) {
          const url = captureSurfacePhoto(slot);
          if (url) {
            const img = modalEl.querySelector(`img[data-sphoto="${CSS.escape(sid)}"]`);
            if (img) {
              img.src = url;
              img.style.display = 'block';
              const ph = img.parentElement?.querySelector('.rsa-sphoto-ph');
              if (ph) ph.style.display = 'none';
            }
          }
        }
      }
      if (photoQueue.length && modalOpen) pumpPhotos(45);
      else {
        photoPumpRunning = false;
        try { if (renderer && camera) renderer.render(scene, camera); } catch {}
      }
    }, delayMs);
  }

  // ---------------------------------------------------------------------------
  // 2. EXACT 1:1 ASPECT-RATIO 3D MOUNTING + HARDWARE MP4 VIDEO PLAYBACK
  // ---------------------------------------------------------------------------
  function clearMounted3D() {
    while (mountRoot.children.length) {
      const ch = mountRoot.children[0];
      mountRoot.remove(ch);
      ch.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material && o.material !== sharedFrameMat && o.material !== sharedPoleMat && o.material !== sharedBackMat) {
          if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
          else o.material.dispose();
        }
      });
    }
    for (const tex of mountedTextures) {
      try { tex.dispose(); } catch {}
    }
    mountedTextures.length = 0;

    for (const v of activeVideos.values()) {
      try { v.videoEl.pause(); v.videoEl.src = ''; } catch {}
      try { v.tex.dispose(); } catch {}
      if (v.isObjectUrl) {
        try { URL.revokeObjectURL(v.url); } catch {}
      }
    }
    activeVideos.clear();

    // Restore any hidden existing adStudio meshes if cleared
    if (adStudio?.setSlotHidden) {
      for (const id of hiddenExistingIds) adStudio.setSlotHidden(id, false);
    }
    hiddenExistingIds.clear();
  }

  function getOrCreateVideoTexture(item) {
    if (activeVideos.has(item.id)) return activeVideos.get(item.id).tex;
    const isObjectUrl = !!item.videoBlob;
    const url = isObjectUrl ? URL.createObjectURL(item.videoBlob) : (item.mediaUrl || '');
    if (!url) return null;
    const vid = document.createElement('video');
    // MUST set crossOrigin BEFORE src so WebGL canvas stays untainted for 3D screenshots!
    vid.crossOrigin = 'anonymous';
    vid.loop = true;
    vid.muted = true;
    vid.playsInline = true;
    vid.autoplay = true;
    vid.preload = 'auto';
    vid.setAttribute('playsinline', '');
    vid.setAttribute('muted', '');
    vid.setAttribute('crossorigin', 'anonymous');
    vid.src = url;
    vid.play().catch(() => {});
    const tex = new THREE.VideoTexture(vid);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    activeVideos.set(item.id, { videoEl: vid, url, isObjectUrl, tex });
    return tex;
  }

  const imageCache = new Map(); // cacheKey -> Promise<HTMLImageElement>
  function loadVisualImage(item) {
    const src = item?.dataUrl || item?.mediaUrl || item?.posterUrl || '';
    if (!src) return Promise.resolve(null);
    const key = `${item.id}|${src.slice(0, 64)}`;
    if (imageCache.has(key)) return imageCache.get(key);
    const p = new Promise((resolve) => {
      const img = new Image();
      if (!src.startsWith('data:')) {
        img.crossOrigin = 'anonymous';
      }
      img.onload = () => resolve(img);
      img.onerror = () => {
        imageCache.delete(key);
        resolve(null);
      };
      img.src = src;
    });
    imageCache.set(key, p);
    return p;
  }

  const sharedFrameMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.42, metalness: 0.58 });
  const sharedPoleMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.45, metalness: 0.68 });
  const sharedBackMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.72, metalness: 0.25 });

  async function mountSingleSlot(slotId, visualId) {
    const slot = surfaceById(slotId);
    const item = visualById(visualId);
    if (!slot || !item) return;

    // Exact native aspect ratio fitted strictly inside wall/frame max box (0% stretching, 0% cropping!)
    const fit = fitExactAspect(slot.w, slot.h, item.width, item.height);
    const pw = fit.w;
    const ph = fit.h;

    let tex = null;
    let isVideo = false;
    if (item.kind === 'video' && (item.videoBlob || item.mediaUrl)) {
      tex = getOrCreateVideoTexture(item);
      isVideo = true;
    } else {
      const img = await loadVisualImage(item);
      if (!img) return;
      tex = new THREE.Texture(img);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      tex.needsUpdate = true;
      mountedTextures.push(tex);
    }
    if (!tex) return;

    // v67: a modelled roadside board (V megaboard, double-sided board, totem, panel) carries the
    // artwork on its real printed faces. Before, one flat plane was hung in the middle of the
    // structure, which for the V board faced neither road and left both panels blank.
    const board = roadsideSlots.find((r) => r.id === (slot.existingSlotId || slot.id));
    if (board) {
      const fitB = fitExactAspect(Math.min(slot.w, board.w), Math.min(slot.h, board.h), item.width, item.height);
      const grp = new THREE.Group();
      grp.userData.slotId = slotId;
      grp.userData.replacesSlotId = board.id;
      grp.position.set(board.x, dem.heightAt(board.x, board.z) + board.yOff, board.z);
      grp.rotation.y = board.rotY;
      const faceMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: isVideo ? 0.22 : 0.42,
        metalness: 0.04,
        emissive: new THREE.Color(0xffffff),
        emissiveMap: tex,
        emissiveIntensity: isVideo ? 0.42 : 0.10,
      });
      for (const p of roadsidePanels(board, board.w)) {
        for (const yaw of p.reverse ? [p.yaw, p.yaw + Math.PI] : [p.yaw]) {
          const face = new THREE.Mesh(new THREE.PlaneGeometry(fitB.w, fitB.h), faceMat);
          const out = p.depth / 2 + 0.03; // just in front of the board's own (blank) print
          face.position.set(p.u + Math.sin(yaw) * out, 0, Math.cos(yaw) * out);
          face.rotation.y = yaw;
          Object.assign(face.userData, { adSlotId: slotId, adVisualId: visualId, adLabel: slot.label || '', adSource: 'campaign' });
          grp.add(face);
        }
      }
      mountRoot.add(grp);
      return;
    }

    // Hide underlying fixed-aspect placeholder slot if this overrides an existing adStudio billboard
    if (slot.existingSlotId && adStudio?.setSlotHidden) {
      adStudio.setSlotHidden(slot.existingSlotId, true);
      hiddenExistingIds.add(slot.existingSlotId);
    }

    const grp = new THREE.Group();
    grp.userData.slotId = slotId;
    grp.userData.replacesSlotId = slot.existingSlotId || ''; // v67 measurement: this board stands in for that fixed slot
    const baseY = dem.heightAt(slot.x, slot.z);
    const cy = baseY + (slot.yOff || 6.0);
    const nx = Math.sin(slot.rotY || 0);
    const nz = Math.cos(slot.rotY || 0);
    grp.position.set(slot.x + nx * 0.06, cy, slot.z + nz * 0.06);
    grp.rotation.y = slot.rotY || 0;

    // Sleek matte-black architectural / LED cabinet bezel
    const pad = isVideo ? 0.16 : 0.12;
    const depth = isVideo ? 0.16 : 0.10;
    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(pw + pad * 2, ph + pad * 2, depth), sharedFrameMat);
    cabinet.position.z = -depth * 0.5;
    cabinet.castShadow = true;
    grp.add(cabinet);

    // Exact 1:1 unstretched visual/video face
    const faceMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: isVideo ? 0.22 : 0.42,
      metalness: 0.04,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: tex,
      emissiveIntensity: isVideo ? 0.42 : 0.10,
    });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), faceMat);
    face.position.z = 0.015;
    // v67 measurement (adMetrics67.js) finds ad faces by these tags
    Object.assign(face.userData, { adSlotId: slotId, adVisualId: visualId, adLabel: slot.label || '', adSource: 'campaign' });
    grp.add(face);

    // Freestanding roadside billboard steel support poles anchored cleanly into terrain
    if (isRoadsideSurface(slot)) {
      const backPlate = new THREE.Mesh(new THREE.PlaneGeometry(pw + pad * 2, ph + pad * 2), sharedBackMat);
      backPlate.rotation.y = Math.PI;
      backPlate.position.z = -depth - 0.01;
      grp.add(backPlate);

      const poleH = Math.max(1.2, (slot.yOff || 4.0) - ph * 0.5 + 0.65);
      const poleGeo = new THREE.CylinderGeometry(0.11, 0.13, poleH, 10);
      const legOff = Math.max(0.7, pw * 0.34);
      for (const sx of [-legOff, legOff]) {
        const pole = new THREE.Mesh(poleGeo, sharedPoleMat);
        pole.position.set(sx, -ph * 0.5 - poleH * 0.5 + 0.15, -depth * 0.5);
        pole.castShadow = true;
        grp.add(pole);
      }
    }

    mountRoot.add(grp);
  }

  async function remountSingleSlot(slotId) {
    // Remove ONLY this slot's 3D group (preserving all playing MP4 VideoTextures without restart!)
    for (let i = mountRoot.children.length - 1; i >= 0; i--) {
      const ch = mountRoot.children[i];
      if (ch.userData?.slotId !== slotId) continue;
      mountRoot.remove(ch);
      ch.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material && o.material !== sharedFrameMat && o.material !== sharedPoleMat && o.material !== sharedBackMat) {
          if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
          else o.material.dispose();
        }
      });
    }
    const visualId = assignments[slotId];
    if (visualId) await mountSingleSlot(slotId, visualId);
  }

  let livePhotoTimer = 0;
  async function updateSurfaceTransformLive(slotId, patch, fullRerender = false) {
    const slot = surfaceById(slotId);
    if (!slot) return;
    const prev = surfaceOverrides[slotId] || {
      dx: 0,
      dy: 0,
      w: slot._baseW,
      h: slot._baseH,
    };
    const next = {
      dx: Math.max(-14, Math.min(14, Math.round(((patch.dx !== undefined ? patch.dx : prev.dx) || 0) * 100) / 100)),
      dy: Math.max(-10, Math.min(12, Math.round(((patch.dy !== undefined ? patch.dy : prev.dy) || 0) * 100) / 100)),
      w: Math.max(1.2, Math.min(24, Math.round((patch.w !== undefined ? patch.w : prev.w) * 100) / 100)),
      h: Math.max(1.0, Math.min(18, Math.round((patch.h !== undefined ? patch.h : prev.h) * 100) / 100)),
    };
    surfaceOverrides[slotId] = next;
    saveJson(LS_SURFACE_OVERRIDES, surfaceOverrides);
    scheduleCloudSave(false);
    const updated = surfaceById(slotId);
    await remountSingleSlot(slotId);

    // Update card text readouts in place so sliders stay silky smooth without DOM rebuild!
    const card = modalEl.querySelector(`.rsa-scard[data-sid="${CSS.escape(slotId)}"]`);
    if (card && updated) {
      const maxSpan = card.querySelector('[data-smax]');
      if (maxSpan) maxSpan.textContent = `Max ${updated.w.toFixed(1)} × ${updated.h.toFixed(1)} m`;
      const dimBadge = card.querySelector('[data-sbadge-dim]');
      if (dimBadge) dimBadge.textContent = `${updated.w.toFixed(1)}×${updated.h.toFixed(1)} m`;
      const curVis = visualById(assignments[slotId] || '');
      const selVis = visualById(selectedVisualId);
      const fitNote = card.querySelector('[data-sfit]');
      if (fitNote && curVis) {
        const fitCur = fitExactAspect(updated.w, updated.h, curVis.width, curVis.height);
        fitNote.textContent = `1:1 osadené: ${fitCur.w} × ${fitCur.h} m · ${curVis.name}`;
      } else if (fitNote && selVis) {
        const fitSel = fitExactAspect(updated.w, updated.h, selVis.width, selVis.height);
        fitNote.textContent = `Osadí sa presne 1:1 ako ${fitSel.w} × ${fitSel.h} m`;
      }
      const dxVal = card.querySelector('[data-edval="dx"]');
      if (dxVal) dxVal.textContent = `${updated._dx >= 0 ? '+' : ''}${updated._dx.toFixed(1)} m`;
      const dyVal = card.querySelector('[data-edval="dy"]');
      if (dyVal) dyVal.textContent = `${updated.yOff.toFixed(1)} m`;
      const scPct = Math.round(((updated.w / Math.max(0.1, updated._baseW) + updated.h / Math.max(0.1, updated._baseH)) * 50));
      const scVal = card.querySelector('[data-edval="scale"]');
      if (scVal) scVal.textContent = `${scPct} %`;
      const dxInp = card.querySelector('[data-ed="dx"]');
      if (dxInp && document.activeElement !== dxInp) dxInp.value = String(updated._dx);
      const dyInp = card.querySelector('[data-ed="dy"]');
      if (dyInp && document.activeElement !== dyInp) dyInp.value = String(updated._dy);
      const scInp = card.querySelector('[data-ed="scale"]');
      if (scInp && document.activeElement !== scInp) scInp.value = String(Math.max(30, Math.min(160, scPct)));
      const wInp = card.querySelector('[data-ed="w"]');
      if (wInp && document.activeElement !== wInp) wInp.value = String(updated.w);
      const hInp = card.querySelector('[data-ed="h"]');
      if (hInp && document.activeElement !== hInp) hInp.value = String(updated.h);
    }

    // Re-snap live 3D street photo (throttled ~55ms) so billboard visibly glides & resizes in the card!
    clearTimeout(livePhotoTimer);
    livePhotoTimer = setTimeout(() => {
      photoCache.delete(slotId);
      const fresh = surfaceById(slotId);
      if (!fresh) return;
      const url = captureSurfacePhoto(fresh);
      if (url) {
        const img = modalEl.querySelector(`img[data-sphoto="${CSS.escape(slotId)}"]`);
        if (img) { img.src = url; img.style.display = 'block'; }
      }
      if (fullRerender) renderModal();
    }, 55);
  }

  async function resetSurfaceTransform(slotId) {
    delete surfaceOverrides[slotId];
    saveJson(LS_SURFACE_OVERRIDES, surfaceOverrides);
    scheduleCloudSave(true);
    await remountSingleSlot(slotId);
    photoCache.delete(slotId);
    const fresh = surfaceById(slotId);
    if (fresh) captureSurfacePhoto(fresh);
    renderModal();
    onToast('Poloha a veľkosť plochy vrátené na pôvodné hodnoty (uložené pre všetkých).');
  }

  async function mountAllAssignments() {
    clearMounted3D();
    const entries = Object.entries(assignments);
    for (const [slotId, visualId] of entries) {
      await mountSingleSlot(slotId, visualId);
    }

    // Also show subtle permanent markers for custom admin-marked empty surfaces while in Admin Mode
    if (adminMode) renderAdminMarkers();
  }

  function renderAdminMarkers() {
    // Kept lightweight: custom surfaces show up via hover & highlight when editing
  }

  // ---------------------------------------------------------------------------
  // 3. ADMIN DRIVING SURFACE MARKER MODE (Drive + Click Any Wall / Verge!)
  // ---------------------------------------------------------------------------
  let adminLockedHit = null; // { x, z, yOff, rotY, isWall, w, h, label, district }
  let adminHoverHit = null;
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  const adminHud = document.createElement('div');
  adminHud.id = 'rsa-admin-hud';
  adminHud.className = 'hidden';
  document.body.appendChild(adminHud);

  const adminPop = document.createElement('div');
  adminPop.id = 'rsa-admin-pop';
  adminPop.className = 'hidden';
  document.body.appendChild(adminPop);

  function updateAdminHud() {
    adminHud.innerHTML = `
      <span class="rsa-admin-dot"></span>
      <span>Admin plochy · Klikni na stenu alebo krajnicu</span>
      <span style="color:#7dd3fc;">Vlastné: ${customSurfaces.length}</span>
      <span id="rsa-adm-sync" style="color:#86efac;font-size:11.5px;">${escHtml(cloudStatusText)}</span>
      <button class="rsa-btn" id="rsa-adm-code" data-rsa-code-btn style="padding:4px 9px;font-size:11.5px;" title="Bez kódu správcu ostanú plochy len na tomto zariadení">${codeButtonLabel()}</button>
      <button class="rsa-btn rsa-btn-primary" id="rsa-adm-open-studio" style="padding:4px 10px;font-size:11.5px;">Štúdio</button>
      <button class="rsa-btn" id="rsa-adm-export" style="padding:4px 9px;font-size:11.5px;">Export JSON</button>
      <button class="rsa-btn rsa-btn-danger" id="rsa-adm-exit" style="padding:4px 10px;font-size:11.5px;">Ukončiť</button>
    `;
    adminHud.querySelector('#rsa-adm-open-studio')?.addEventListener('click', () => {
      setAdminMode(false);
      open();
    });
    adminHud.querySelector('#rsa-adm-code')?.addEventListener('click', () => openCodeDialog());
    adminHud.querySelector('#rsa-adm-export')?.addEventListener('click', exportCustomSurfacesJson);
    adminHud.querySelector('#rsa-adm-exit')?.addEventListener('click', () => setAdminMode(false));
  }

  function exportCustomSurfacesJson() {
    const blob = new Blob([JSON.stringify(customSurfaces, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rimavska-sobota-vlastne-plochy-${customSurfaces.length}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    onToast(`Exportovaných ${customSurfaces.length} vlastných plôch do JSON.`);
  }

  function updateAdminPreviewMesh(hit) {
    adminHoverGroup.clear();
    if (!hit) {
      adminHoverGroup.visible = false;
      return;
    }
    const baseY = dem.heightAt(hit.x, hit.z);
    const frame = buildCyanFrame(hit.w, hit.h);
    adminHoverGroup.add(frame);
    adminHoverGroup.position.set(hit.x, baseY + hit.yOff, hit.z);
    adminHoverGroup.rotation.set(0, hit.rotY, 0);
    adminHoverGroup.visible = true;
  }

  function inferDistrict(x, z) {
    if (x < -1400) return 'Sobôtka';
    if (x < -820 && z > 100) return 'Západ · L. Svobodu';
    if (x < -480 && z > -260 && z < 480) return 'Sídlisko Západ';
    if (x > -460 && x < 240 && z > 180 && z < 900) return 'Sídlisko Rimava';
    if (x > 340 && z > 340) return 'Školská / Priemyselná';
    if (x > 260 && z > -180 && z <= 340) return 'Obchodná zóna';
    if (z < -300) return 'Chrenovisko / Sever';
    return 'Centrum';
  }

  function raycastCitySurface(clientX, clientY) {
    if (!renderer || !camera) return null;
    const rect = renderer.domElement.getBoundingClientRect();
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);

    const hits = raycaster.intersectObjects(scene.children, true);
    for (const h of hits) {
      const obj = h.object;
      if (!obj.visible || h.distance < 2.0 || h.distance > 190) continue;
      // Skip preview/mount/sky/helper/vehicle meshes
      let skip = false;
      let cur = obj;
      while (cur) {
        const nm = String(cur.name || '');
        if (
          cur === adminHoverGroup ||
          cur === highlightMesh ||
          cur === mountRoot ||
          /sky|cloud|vehicle|car|ped|wheel|catalog|greenery|fence/i.test(nm)
        ) {
          skip = true;
          break;
        }
        // v67: an existing board is already a surface of its own. A click on it must not fall
        // through and create a second, free-floating one behind or in front of it.
        if (nm === 'AdStudioRoot') return null;
        cur = cur.parent;
      }
      if (skip || !h.face) continue;

      const nWorld = h.face.normal.clone().transformDirection(obj.matrixWorld).normalize();
      const pt = h.point;
      const baseY = dem.heightAt(pt.x, pt.z);
      const isWall = Math.abs(nWorld.y) < 0.38;

      if (isWall) {
        // Vertical facade / činžiak gable wall
        const nLen = Math.hypot(nWorld.x, nWorld.z) || 1;
        let nx = nWorld.x / nLen, nz = nWorld.z / nLen;
        // Ensure normal points toward camera
        if ((camera.position.x - pt.x) * nx + (camera.position.z - pt.z) * nz < 0) {
          nx = -nx; nz = -nz;
        }
        const w = 9.0, hSize = 5.4;
        const yOff = Math.max(hSize * 0.5 + 1.8, pt.y - baseY);
        const stName = streetAt ? (streetAt(pt.x, pt.z) || '') : '';
        const dist = inferDistrict(pt.x, pt.z);
        return {
          x: Math.round((pt.x + nx * 0.22) * 100) / 100,
          z: Math.round((pt.z + nz * 0.22) * 100) / 100,
          yOff: Math.round(yOff * 100) / 100,
          rotY: Math.round(Math.atan2(nx, nz) * 10000) / 10000,
          w, h: hSize,
          isWall: true,
          district: dist,
          label: `${stName || dist} · Vlastná stena #${customSurfaces.length + 1}`,
        };
      } else if (nWorld.y > 0.72) {
        // Freestanding roadside spot facing camera
        const dx = camera.position.x - pt.x;
        const dz = camera.position.z - pt.z;
        const rotY = Math.round(Math.atan2(dx, dz) * 10000) / 10000;
        const w = 6.4, hSize = 3.2;
        const stName = streetAt ? (streetAt(pt.x, pt.z) || '') : '';
        const dist = inferDistrict(pt.x, pt.z);
        return {
          x: Math.round(pt.x * 100) / 100,
          z: Math.round(pt.z * 100) / 100,
          yOff: 3.8,
          rotY,
          w, h: hSize,
          isWall: false,
          district: dist,
          label: `${stName || dist} · Vlastná plocha pri ceste #${customSurfaces.length + 1}`,
        };
      }
    }
    return null;
  }

  function renderAdminPopover() {
    if (!adminLockedHit) {
      adminPop.classList.add('hidden');
      return;
    }
    const h = adminLockedHit;
    const visOpts = [
      `<option value="">— Pridať ako voľnú plochu —</option>`,
      ...visuals.map((v) => `<option value="${escHtml(v.id)}" ${v.id === selectedVisualId ? 'selected' : ''}>${v.kind === 'video' ? '▶ MP4: ' : '🖼 '}${escHtml(v.name)} (${v.width}×${v.height})</option>`),
    ].join('');

    adminPop.innerHTML = `
      <div class="rsa-pop-title">
        <span>📍 ${h.isWall ? 'Nová plocha na stene budovy' : 'Nová plocha pri ceste'}</span>
        <button class="rsa-btn rsa-btn-icon" id="rsa-pop-close" title="Zrušiť">✕</button>
      </div>
      <label class="rsa-pop-field">
        Názov miesta (ulica / popis)
        <input class="rsa-pop-input" id="rsa-pop-name" value="${escHtml(h.label)}" />
      </label>
      <div class="rsa-preset-row">
        ${ADMIN_PRESETS.map((p) => `<button class="rsa-preset-chip" data-pw="${p.w}" data-ph="${p.h}">${p.label}</button>`).join('')}
      </div>
      <div class="rsa-pop-row">
        <label class="rsa-pop-field">Šírka (m)<input class="rsa-pop-input" type="number" step="0.2" min="1.2" max="24" id="rsa-pop-w" value="${h.w}" /></label>
        <label class="rsa-pop-field">Výška (m)<input class="rsa-pop-input" type="number" step="0.2" min="1.0" max="18" id="rsa-pop-h" value="${h.h}" /></label>
        <label class="rsa-pop-field">Výška od zeme<input class="rsa-pop-input" type="number" step="0.3" min="1.5" max="34" id="rsa-pop-y" value="${h.yOff}" /></label>
      </div>
      <div style="display:flex;gap:5px;">
        <button class="rsa-btn" data-popnudge="left" style="flex:1;justify-content:center;padding:5px 6px;font-size:11px;">◀ Vľavo</button>
        <button class="rsa-btn" data-popnudge="right" style="flex:1;justify-content:center;padding:5px 6px;font-size:11px;">Vpravo ▶</button>
        <button class="rsa-btn" data-popnudge="down" style="flex:1;justify-content:center;padding:5px 6px;font-size:11px;">▼ Dole</button>
        <button class="rsa-btn" data-popnudge="up" style="flex:1;justify-content:center;padding:5px 6px;font-size:11px;">Hore ▲</button>
      </div>
      <label class="rsa-pop-field">
        Voliteľne hneď nasadiť vizuál / MP4
        <select class="rsa-select" id="rsa-pop-vis">${visOpts}</select>
      </label>
      <div style="display:flex;gap:8px;">
        <button class="rsa-btn rsa-btn-green" id="rsa-pop-save" style="flex:1;justify-content:center;">✓ Pripraviť a pridať do marketingu</button>
      </div>
    `;
    adminPop.classList.remove('hidden');

    const syncLive = () => {
      h.label = adminPop.querySelector('#rsa-pop-name').value.trim() || h.label;
      h.w = Math.max(1.2, Math.min(24, parseFloat(adminPop.querySelector('#rsa-pop-w').value) || h.w));
      h.h = Math.max(1.0, Math.min(18, parseFloat(adminPop.querySelector('#rsa-pop-h').value) || h.h));
      h.yOff = Math.max(1.5, Math.min(34, parseFloat(adminPop.querySelector('#rsa-pop-y').value) || h.yOff));
      updateAdminPreviewMesh(h);
    };
    adminPop.querySelectorAll('input').forEach((inp) => inp.addEventListener('input', syncLive));
    adminPop.querySelectorAll('.rsa-preset-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        adminPop.querySelector('#rsa-pop-w').value = btn.dataset.pw;
        adminPop.querySelector('#rsa-pop-h').value = btn.dataset.ph;
        syncLive();
      });
    });
    adminPop.querySelectorAll('[data-popnudge]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dir = btn.dataset.popnudge;
        const rx = Math.cos(h.rotY || 0), rz = -Math.sin(h.rotY || 0);
        if (dir === 'left') { h.x = Math.round((h.x - rx * 0.5) * 100) / 100; h.z = Math.round((h.z - rz * 0.5) * 100) / 100; }
        if (dir === 'right') { h.x = Math.round((h.x + rx * 0.5) * 100) / 100; h.z = Math.round((h.z + rz * 0.5) * 100) / 100; }
        if (dir === 'down') { h.yOff = Math.max(1.5, Math.round((h.yOff - 0.4) * 100) / 100); adminPop.querySelector('#rsa-pop-y').value = h.yOff; }
        if (dir === 'up') { h.yOff = Math.min(34, Math.round((h.yOff + 0.4) * 100) / 100); adminPop.querySelector('#rsa-pop-y').value = h.yOff; }
        syncLive();
      });
    });
    adminPop.querySelector('#rsa-pop-close')?.addEventListener('click', () => {
      adminLockedHit = null;
      adminPop.classList.add('hidden');
      updateAdminPreviewMesh(null);
    });
    adminPop.querySelector('#rsa-pop-save')?.addEventListener('click', async () => {
      syncLive();
      const nx = Math.sin(h.rotY), nz = Math.cos(h.rotY);
      const id = 'custom_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      const newSurf = {
        id,
        label: h.label,
        district: h.district,
        kind: h.isWall ? 'custom_wall' : 'custom_roadside',
        custom: true,
        x: h.x,
        z: h.z,
        yOff: h.yOff,
        rotY: h.rotY,
        w: h.w,
        h: h.h,
        viewX: Math.round((h.x + nx * 22) * 10) / 10,
        viewZ: Math.round((h.z + nz * 22) * 10) / 10,
        priority: 1,
        existingSlotId: '',
      };
      customSurfaces.unshift(newSurf);
      saveJson(LS_CUSTOM_SURFACES, customSurfaces);

      const pickVis = adminPop.querySelector('#rsa-pop-vis')?.value || '';
      if (pickVis) {
        assignments[id] = pickVis;
        saveJson(LS_ASSIGNMENTS, assignments);
        await mountAllAssignments();
      }
      scheduleCloudSave(true);
      // Capture its authentic 3D photo right away!
      captureSurfacePhoto(newSurf);

      adminLockedHit = null;
      adminPop.classList.add('hidden');
      updateAdminPreviewMesh(null);
      updateAdminHud();
      onToast(`✓ Plocha „${newSurf.label}“ pridaná a publikovaná pre všetkých (celkom ${allSurfaces().length} plôch).`);
    });
  }

  let dragStart = null;
  function onCanvasPointerMove(e) {
    if (!adminMode || modalOpen || adminLockedHit) return;
    const hit = raycastCitySurface(e.clientX, e.clientY);
    adminHoverHit = hit;
    updateAdminPreviewMesh(hit);
  }
  function onCanvasPointerDown(e) {
    if (!adminMode || modalOpen || e.button !== 0) return;
    dragStart = { x: e.clientX, y: e.clientY };
  }
  function onCanvasPointerUp(e) {
    if (!adminMode || modalOpen || !dragStart || e.button !== 0) return;
    const moved = Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y);
    dragStart = null;
    if (moved > 6) return; // Ignore camera drag, only register deliberate click!
    const hit = raycastCitySurface(e.clientX, e.clientY);
    if (!hit) return;
    adminLockedHit = hit;
    updateAdminPreviewMesh(hit);
    renderAdminPopover();
  }

  function setAdminMode(on) {
    adminMode = !!on;
    const gl = renderer?.domElement;
    if (adminMode) {
      close();
      updateAdminHud();
      adminHud.classList.remove('hidden');
      if (gl) {
        gl.style.cursor = 'crosshair';
        gl.addEventListener('pointermove', onCanvasPointerMove);
        gl.addEventListener('pointerdown', onCanvasPointerDown);
        gl.addEventListener('pointerup', onCanvasPointerUp);
      }
      onToast('Admin režim zapnutý — jazdi po meste a klikni na ľubovoľnú stenu budovy alebo krajnicu.');
      // Marking surfaces for the whole city needs the admin code; ask for it right at the start.
      if (cloudConfigured && !getAdminToken() && !codePromptDismissed) openCodeDialog();
    } else {
      adminLockedHit = null;
      adminHoverHit = null;
      adminHud.classList.add('hidden');
      adminPop.classList.add('hidden');
      updateAdminPreviewMesh(null);
      if (gl) {
        gl.style.cursor = '';
        gl.removeEventListener('pointermove', onCanvasPointerMove);
        gl.removeEventListener('pointerdown', onCanvasPointerDown);
        gl.removeEventListener('pointerup', onCanvasPointerUp);
      }
    }
    const tbBtn = document.getElementById('tb-admin-ads');
    if (tbBtn) tbBtn.classList.toggle('active', adminMode);
  }

  // ---------------------------------------------------------------------------
  // 4. APPLE-HIG MODAL UI (Left: My Visuals & MP4s | Right: 100+ Photo Surfaces)
  // ---------------------------------------------------------------------------
  const modalEl = document.createElement('div');
  modalEl.id = 'rs-ads-modal';
  modalEl.className = 'hidden';
  document.body.appendChild(modalEl);

  const lightboxEl = document.createElement('div');
  lightboxEl.id = 'rsa-lightbox';
  lightboxEl.className = 'hidden';
  document.body.appendChild(lightboxEl);

  // Admin code dialog (v68). The code is checked against the server before it is kept, and it is
  // kept in sessionStorage only (cloudAdsSync90.js), so closing the tab forgets it.
  const codeDialogEl = document.createElement('div');
  codeDialogEl.id = 'rsa-code-dialog';
  codeDialogEl.className = 'hidden';
  codeDialogEl.setAttribute('role', 'dialog');
  codeDialogEl.setAttribute('aria-modal', 'true');
  codeDialogEl.setAttribute('aria-labelledby', 'rsa-code-title');
  document.body.appendChild(codeDialogEl);
  let codeDialogBusy = false;

  function closeCodeDialog({ dismissed = false } = {}) {
    if (codeDialogEl.classList.contains('hidden')) return;
    codeDialogEl.classList.add('hidden');
    codeDialogEl.innerHTML = '';
    if (dismissed) {
      codePromptDismissed = true;
      if (!getAdminToken()) onToast('Bez kódu správcu platia úpravy len na tomto zariadení, nikto iný ich neuvidí.', 4.5);
    }
  }

  function openCodeDialog(message = '') {
    // Already open with nothing new to say: keep what the user is typing.
    if (!codeDialogEl.classList.contains('hidden') && !message) return;
    const hasCode = !!getAdminToken();
    codeDialogBusy = false;
    codeDialogEl.innerHTML = `
      <form class="rsa-code-card" id="rsa-code-form" autocomplete="off">
        <div class="rsa-code-title" id="rsa-code-title">🔑 Kód správcu reklám</div>
        <p class="rsa-code-text">Reklamy, ktoré vidia všetci návštevníci, môže meniť len správca. Bez kódu si úpravy môžeš vyskúšať len u seba: nikto iný ich neuvidí a po obnovení stránky ich môže nahradiť zverejnený stav.</p>
        <input class="rsa-pop-input" id="rsa-code-input" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${hasCode ? 'Kód je zadaný. Nový kód…' : 'Kód správcu'}" aria-label="Kód správcu" />
        <div class="rsa-code-msg" id="rsa-code-msg" role="alert">${escHtml(message)}</div>
        <div class="rsa-code-actions">
          ${hasCode ? '<button type="button" class="rsa-btn rsa-btn-danger" id="rsa-code-forget">Zabudnúť kód</button>' : ''}
          <button type="button" class="rsa-btn" id="rsa-code-cancel">Teraz nie</button>
          <button type="submit" class="rsa-btn rsa-btn-primary" id="rsa-code-ok">Overiť kód</button>
        </div>
        <div class="rsa-code-note">Kód sa pamätá len do zatvorenia tejto karty prehliadača.</div>
      </form>
    `;
    codeDialogEl.classList.remove('hidden');
    const input = codeDialogEl.querySelector('#rsa-code-input');
    const msg = codeDialogEl.querySelector('#rsa-code-msg');
    const okBtn = codeDialogEl.querySelector('#rsa-code-ok');
    setTimeout(() => input?.focus(), 30);

    codeDialogEl.querySelector('#rsa-code-cancel')?.addEventListener('click', () => closeCodeDialog({ dismissed: true }));
    codeDialogEl.querySelector('#rsa-code-forget')?.addEventListener('click', () => {
      clearAdminToken();
      refreshCodeButtons();
      closeCodeDialog();
      onToast('Kód správcu je zabudnutý. Úpravy odteraz ostávajú len na tomto zariadení.', 4.5);
    });
    codeDialogEl.querySelector('#rsa-code-form')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (codeDialogBusy) return;
      const typed = (input?.value || '').trim();
      if (!typed) {
        msg.textContent = 'Zadaj kód správcu.';
        return;
      }
      codeDialogBusy = true;
      okBtn.disabled = true;
      msg.textContent = 'Overujem…';
      const verdict = await verifyAdminToken(typed);
      codeDialogBusy = false;
      if (codeDialogEl.classList.contains('hidden')) return; // closed while we waited
      okBtn.disabled = false;
      if (verdict === 'ok') {
        setAdminToken(typed);
        refreshCodeButtons();
        closeCodeDialog();
        if (saveWaitingForCode) {
          onToast('Kód správcu sedí. Ukladám úpravy pre všetkých…', 4);
          scheduleCloudSave(true);
        } else {
          onToast('Kód správcu sedí. Úpravy sa odteraz ukladajú pre všetkých.', 4);
        }
        return;
      }
      msg.textContent =
        verdict === 'rejected'
          ? 'Kód nesedí. Skontroluj ho a skús znova.'
          : verdict === 'server'
            ? 'Na serveri nie je nastavený ADS_ADMIN_TOKEN, takže kód zatiaľ nemá čo overiť. Treba ho nastaviť vo Verceli.'
            : 'Server sa nepodarilo zastihnúť. Skús to o chvíľu znova.';
      input?.select();
    });
  }

  codeDialogEl.addEventListener('click', (e) => {
    if (e.target === codeDialogEl) closeCodeDialog({ dismissed: true });
  });
  // Keys typed into the code must not drive the car or close the studio behind the dialog.
  codeDialogEl.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') closeCodeDialog({ dismissed: true });
  });

  function openLightbox(item) {
    if (!item) return;
    const isVid = item.kind === 'video' && (item.videoBlob || item.mediaUrl);
    let objUrl = '';
    if (isVid) {
      const src = item.videoBlob ? (objUrl = URL.createObjectURL(item.videoBlob)) : item.mediaUrl;
      lightboxEl.innerHTML = `
        <video class="rsa-lb-media" src="${escHtml(src)}" crossorigin="anonymous" controls autoplay loop playsinline></video>
        <div class="rsa-lb-bar">
          <span>▶ ${escHtml(item.name)} · ${item.width}×${item.height} (${escHtml(item.formatLabel)})</span>
          <button class="rsa-btn" id="rsa-lb-close">Zavrieť</button>
        </div>
      `;
    } else {
      const src = item.mediaUrl || item.dataUrl || '';
      lightboxEl.innerHTML = `
        <img class="rsa-lb-media" src="${escHtml(src)}" crossorigin="anonymous" alt="${escHtml(item.name)}" />
        <div class="rsa-lb-bar">
          <span>🖼 ${escHtml(item.name)} · ${item.width}×${item.height} (${escHtml(item.formatLabel)})</span>
          <button class="rsa-btn" id="rsa-lb-close">Zavrieť</button>
        </div>
      `;
    }
    lightboxEl.classList.remove('hidden');
    const closeLb = () => {
      lightboxEl.classList.add('hidden');
      lightboxEl.innerHTML = '';
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
    lightboxEl.querySelector('#rsa-lb-close')?.addEventListener('click', closeLb);
    lightboxEl.onclick = (e) => { if (e.target === lightboxEl) closeLb(); };
  }

  let cardObserver = null;

  function filteredSurfaces() {
    const q = filterSearch.trim().toLowerCase();
    const selVis = visualById(selectedVisualId);
    return allSurfaces().filter((s) => {
      if (filterCat === 'wall' && !isWallSurface(s)) return false;
      if (filterCat === 'roadside' && !isRoadsideSurface(s)) return false;
      if (filterCat === 'custom' && !s.custom) return false;
      if (filterCat === 'assigned' && !assignments[s.id]) return false;
      if (filterCat === 'free' && assignments[s.id]) return false;
      if (q) {
        const hay = `${s.label} ${s.district} ${s.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filterFitOnly && selVis) {
        const fit = fitExactAspect(s.w, s.h, selVis.width, selVis.height);
        if (fit.fillPct < 58) return false;
      }
      return true;
    });
  }

  async function handleFileUploads(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    let added = 0;
    let lastId = '';
    let publishing = cloudConfigured && !!getAdminToken();
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      try {
        setCloudStatus('uploading', `☁️ Spracovávam ${i + 1}/${files.length}…`);
        let item = await processRealBillboardFile(f);
        await saveRealBillboard(item);
        visuals.unshift(item);
        selectedVisualId = item.id;
        lastId = item.id;
        added++;
        if (modalOpen) renderModal();

        // Upload straight to Vercel Blob CDN so every visitor sees it immediately!
        if (publishing) {
          setCloudStatus('uploading', `☁️ Nahrávam do cloudu (${i + 1}/${files.length})…`);
          try {
            const synced = await uploadBillboardMediaToCloud(item, (pct) => {
              setCloudStatus('uploading', `☁️ Nahrávam ${f.name.slice(0, 18)} (${pct} %)`);
            });
            const idx = visuals.findIndex((v) => v.id === item.id);
            if (idx >= 0) visuals[idx] = synced;
            await saveRealBillboard(synced);
            item = synced;
          } catch (uploadErr) {
            if (handleAuthError(uploadErr)) {
              publishing = false; // the rest stays on this device until the code is right
            } else {
              onToast(`Vizuál „${f.name}“ uložený lokálne, cloud upload zlyhal: ${uploadErr?.message || 'skús Publikovať'}`);
            }
          }
        }
      } catch (err) {
        onToast(`Chyba pri „${f.name}“: ${err?.message || 'neplatný súbor'}`);
      }
    }
    if (added > 0) {
      selectedVisualId = lastId;
      recomputePendingLocal();
      scheduleCloudSave(true);
      const noun = added === 1 ? 'vizuál' : added < 5 ? 'vizuály' : 'vizuálov';
      onToast(
        publishing
          ? `Nahraných ${added} ${noun} do cloudu pre všetkých (pomer 1:1).`
          : `Nahraných ${added} ${noun} len na tomto zariadení. Pre všetkých ich uloží až kód správcu.`,
        publishing ? undefined : 5
      );
      renderModal();
    }
  }

  async function assignVisualToSurface(slotId, visualId) {
    if (!visualId) {
      delete assignments[slotId];
    } else {
      assignments[slotId] = visualId;
    }
    saveJson(LS_ASSIGNMENTS, assignments);
    scheduleCloudSave(true);
    await mountAllAssignments();
    // If an MP4 video was just mounted, wait up to 700ms for frame 0 so the refreshed card photo shows live video content!
    const vidEntry = visualId ? activeVideos.get(visualId) : null;
    if (vidEntry?.videoEl && vidEntry.videoEl.readyState < 2) {
      await new Promise((res) => {
        const done = () => res();
        vidEntry.videoEl.addEventListener('loadeddata', done, { once: true });
        setTimeout(done, 700);
      });
    }
    // Refresh this surface's real 3D photo so it immediately shows the mounted visual/video!
    photoCache.delete(slotId);
    const slot = surfaceById(slotId);
    if (slot) captureSurfacePhoto(slot);
    renderModal();
  }

  async function autoDistributeVisuals() {
    if (!visuals.length) {
      onToast('Najprv nahraj aspoň 1 vlastný vizuál alebo MP4 video.');
      return;
    }
    const list = allSurfaces();
    let count = 0;
    // Match each surface to the best aspect-ratio uploaded visual (round-robin across all uploaded visuals!)
    const usedCounts = new Map(visuals.map((v) => [v.id, 0]));
    for (const s of list) {
      if (assignments[s.id]) continue;
      // Pick visual with best fill ratio balanced with least-used count
      let bestV = null, bestScore = -1e9;
      for (const v of visuals) {
        const fit = fitExactAspect(s.w, s.h, v.width, v.height);
        const sc = fit.fillPct - (usedCounts.get(v.id) || 0) * 18;
        if (sc > bestScore) { bestScore = sc; bestV = v; }
      }
      if (bestV) {
        assignments[s.id] = bestV.id;
        usedCounts.set(bestV.id, (usedCounts.get(bestV.id) || 0) + 1);
        photoCache.delete(s.id);
        count++;
      }
    }
    saveJson(LS_ASSIGNMENTS, assignments);
    scheduleCloudSave(true);
    await mountAllAssignments();
    onToast(`Nasadených ${count} plôch po meste a publikovaných pre všetkých (100 % presný pomer strán).`);
    renderModal();
  }

  async function clearAllAssignments() {
    assignments = {};
    saveJson(LS_ASSIGNMENTS, assignments);
    scheduleCloudSave(true);
    photoCache.clear();
    await mountAllAssignments();
    onToast('Všetky plochy v meste boli vyčistené pre všetkých (nahrané vizuály ostali v knižnici).');
    renderModal();
  }

  function renderModal() {
    if (!modalOpen) return;
    recomputePendingLocal();
    const all = allSurfaces();
    const assignedCount = Object.keys(assignments).filter((id) => surfaceById(id) && visualById(assignments[id])).length;
    const wallCount = all.filter(isWallSurface).length;
    const roadCount = all.filter(isRoadsideSurface).length;
    const selVis = visualById(selectedVisualId);
    const visibleSurfaces = filteredSurfaces();

    // Count how many surfaces each visual is mounted on
    const usageByVisual = new Map();
    for (const [sid, vid] of Object.entries(assignments)) {
      if (surfaceById(sid)) usageByVisual.set(vid, (usageByVisual.get(vid) || 0) + 1);
    }

    const scrollTopRail = modalEl.querySelector('.rsa-rail-list')?.scrollTop || 0;
    const scrollTopGrid = modalEl.querySelector('.rsa-grid')?.scrollTop || 0;
    const cloudPillCls =
      cloudStatus === 'live'
        ? 'live'
        : cloudStatus === 'saving' || cloudStatus === 'uploading' || cloudStatus === 'loading'
          ? 'saving'
          : 'warn';

    modalEl.innerHTML = `
      <div class="rsa-shell">
        <div class="rsa-topbar">
          <div class="rsa-title-wrap">
            <span class="rsa-title">Reklamné plochy Rimavská Sobota</span>
            <span class="rsa-meta-pill">${visuals.length} vizuálov · ${all.length} plôch · ${assignedCount} nasadených</span>
            <span class="rsa-cloud-pill ${cloudPillCls}" id="rsa-cloud-pill" title="Všetky reklamy sa automaticky zobrazujú všetkým návštevníkom na každom zariadení">${escHtml(cloudStatusText)}</span>
          </div>
          <div class="rsa-top-actions">
            <button class="rsa-btn" id="rsa-btn-refresh" title="Načítať aktuálny stav z cloudu">↻ Obnoviť</button>
            <button class="rsa-btn" id="rsa-btn-code" data-rsa-code-btn title="Bez kódu správcu ostanú úpravy len na tomto zariadení">${codeButtonLabel()}</button>
            <button class="rsa-btn rsa-btn-primary" id="rsa-btn-admin-drive">📍 Admin režim: Označiť plochy z auta</button>
            <button class="rsa-btn rsa-btn-icon" id="rsa-btn-close" title="Zavrieť (Esc)">✕</button>
          </div>
        </div>

        <div class="rsa-cloud-banner ${hasPendingLocalOnly && cloudConfigured ? '' : 'hidden'}" id="rsa-cloud-banner">
          <span>
            ☁️ Na tomto zariadení máš lokálne dáta (${escHtml(pendingLocalSummary || 'vizuály / plochy')}), ktoré ešte nie sú publikované pre všetkých používateľov.
          </span>
          <button class="rsa-btn rsa-btn-green" id="rsa-btn-publish-local" style="padding:5px 11px;font-size:12px;">☁️ Publikovať do cloudu pre všetkých</button>
        </div>

        <div class="rsa-body">
          <!-- LEFT RAIL: MY UPLOADED VISUALS & MP4 VIDEOS -->
          <div class="rsa-rail">
            <div class="rsa-rail-head">
              <div class="rsa-section-label">
                <span>1. Moje vizuály & MP4 videá</span>
                <span>1:1 bez deformácie</span>
              </div>
              <div class="rsa-dropzone" id="rsa-dropzone">
                <div class="rsa-drop-title">+ Nahrať obrázky, PDF alebo MP4</div>
                <div class="rsa-drop-sub">JPG · PNG · WebP · SVG · PDF · MP4 · WebM</div>
                <input type="file" id="rsa-file-input" multiple accept="image/*,.pdf,video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov,.m4v" style="display:none;" />
              </div>
            </div>

            <div class="rsa-rail-list">
              ${visuals.length === 0 ? `
                <div style="padding:26px 12px;text-align:center;color:#64748b;font-size:12.5px;line-height:1.5;">
                  Zatiaľ nemáš nahrané žiadne vizuály.<br/>Pretiahni sem hotové billboardy alebo krátke MP4 videá.
                </div>
              ` : visuals.map((v) => {
                const cnt = usageByVisual.get(v.id) || 0;
                const isSel = v.id === selectedVisualId;
                const dur = v.kind === 'video' ? fmtDuration(v.duration) : '';
                const thumbSrc = v.posterUrl || v.dataUrl || (v.kind === 'image' ? v.mediaUrl : '');
                const synced = isCloudSyncedVisual(v);
                return `
                  <div class="rsa-visual-card ${isSel ? 'selected' : ''}" data-vid="${escHtml(v.id)}">
                    <div class="rsa-vthumb-box">
                      ${thumbSrc ? `<img src="${escHtml(thumbSrc)}" crossorigin="anonymous" alt="${escHtml(v.name)}" />` : `<span style="font-size:20px;">🎬</span>`}
                      ${v.kind === 'video' ? `<span class="rsa-vid-badge">▶ MP4 ${dur}</span>` : ''}
                    </div>
                    <div class="rsa-vinfo">
                      <div class="rsa-vname" title="${escHtml(v.name)}">${escHtml(v.name)}</div>
                      <div class="rsa-vsub">${v.width}×${v.height} · ${escHtml(v.formatLabel || '')} · ${synced ? '☁️ Live' : 'lokálne'}</div>
                      <div class="rsa-vfoot">
                        <span class="rsa-vcount ${cnt > 0 ? 'active' : ''}">${cnt > 0 ? `Na ${cnt} plochách` : 'Nenasadený'}</span>
                        <div class="rsa-vmini-btns">
                          <button class="rsa-vmini" data-vpreview="${escHtml(v.id)}" title="Náhľad / Prehrať">👁</button>
                          <button class="rsa-vmini del" data-vdel="${escHtml(v.id)}" title="Odstrániť">🗑</button>
                        </div>
                      </div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>

            <div class="rsa-rail-foot">
              <button class="rsa-btn rsa-btn-green" id="rsa-btn-auto" title="Smart rozmiestnenie nahraných vizuálov podľa pomeru strán">⚡ Rozmiestniť (${all.length})</button>
              <button class="rsa-btn rsa-btn-danger" id="rsa-btn-clear">Vyčistiť mesto</button>
            </div>
          </div>

          <!-- RIGHT MAIN AREA: 100+ SURFACES WITH REAL 3D STREET PHOTOS -->
          <div class="rsa-main">
            <div class="rsa-filterbar">
              <input class="rsa-search" id="rsa-search" placeholder="Hľadať ulicu, štvrť (napr. Jánošíkova, Malohontská)…" value="${escHtml(filterSearch)}" />
              <div class="rsa-seg">
                <button class="rsa-seg-btn ${filterCat === 'all' ? 'active' : ''}" data-fcat="all">Všetky (${all.length})</button>
                <button class="rsa-seg-btn ${filterCat === 'wall' ? 'active' : ''}" data-fcat="wall">Činžiaky (${wallCount})</button>
                <button class="rsa-seg-btn ${filterCat === 'roadside' ? 'active' : ''}" data-fcat="roadside">Pri cestách (${roadCount})</button>
                ${customSurfaces.length ? `<button class="rsa-seg-btn ${filterCat === 'custom' ? 'active' : ''}" data-fcat="custom">Moje (${customSurfaces.length})</button>` : ''}
                <button class="rsa-seg-btn ${filterCat === 'assigned' ? 'active' : ''}" data-fcat="assigned">Obsadené (${assignedCount})</button>
                <button class="rsa-seg-btn ${filterCat === 'free' ? 'active' : ''}" data-fcat="free">Voľné</button>
              </div>
              <label class="rsa-check-pill">
                <input type="checkbox" id="rsa-fit-only" ${filterFitOnly ? 'checked' : ''} />
                <span>Iba vhodný pomer</span>
              </label>
            </div>

            <div class="rsa-active-banner ${selVis ? '' : 'hidden'}">
              <span>
                Vybraný vizuál: <strong>${selVis ? escHtml(selVis.name) : ''}</strong>
                ${selVis ? `(${selVis.width}×${selVis.height}${selVis.kind === 'video' ? ' · MP4 video' : ''}) — klikni <strong>Nasadiť sem</strong> na ľubovoľnej fotke plochy nižšie.` : ''}
              </span>
              <button class="rsa-btn" id="rsa-deselect-vis" style="padding:4px 9px;font-size:11.5px;">Zrušiť výber</button>
            </div>

            <div class="rsa-grid">
              ${visibleSurfaces.map((s) => {
                const curVid = assignments[s.id] || '';
                const curVis = visualById(curVid);
                const cachedUrl = photoCache.get(s.id) || '';
                const fitSel = selVis ? fitExactAspect(s.w, s.h, selVis.width, selVis.height) : null;
                const fitCur = curVis ? fitExactAspect(s.w, s.h, curVis.width, curVis.height) : null;
                const opts = [
                  `<option value="">— Voľná plocha —</option>`,
                  ...visuals.map((v) => `<option value="${escHtml(v.id)}" ${v.id === curVid ? 'selected' : ''}>${v.kind === 'video' ? '▶ MP4: ' : ''}${escHtml(v.name)}</option>`),
                ].join('');
                return `
                  <div class="rsa-scard ${curVis ? 'assigned' : ''}" data-sid="${escHtml(s.id)}">
                    <div class="rsa-sphoto-wrap" data-steleport="${escHtml(s.id)}" title="Klikni pre teleport priamo pred túto plochu v meste">
                      <img data-sphoto="${escHtml(s.id)}" src="${cachedUrl}" style="${cachedUrl ? 'display:block;' : 'display:none;'}" alt="${escHtml(s.label)}" />
                      <div class="rsa-sphoto-ph" style="${cachedUrl ? 'display:none;' : ''}">Fotím reálny pohľad z ulice…</div>
                      <div class="rsa-sbadges">
                        <span class="rsa-sbadge ${s.custom ? 'custom' : ''}">${escHtml(surfaceCategoryLabel(s))}</span>
                        ${curVis
                          ? `<span class="rsa-sbadge ok">${curVis.kind === 'video' ? '▶ MP4 živé' : '✓ Nasadené'}</span>`
                          : (fitSel && fitSel.fillPct >= 70 ? `<span class="rsa-sbadge fit">✓ Ideálny pomer</span>` : `<span class="rsa-sbadge" data-sbadge-dim>${s.w.toFixed(1)}×${s.h.toFixed(1)} m</span>`)}
                      </div>
                    </div>
                    <div class="rsa-scard-body">
                      <div class="rsa-stitle" title="${escHtml(s.label)}">${escHtml(s.label)}</div>
                      <div class="rsa-smeta">
                        <span>${escHtml(s.district || 'Rimavská Sobota')}</span>
                        <span data-smax>Max ${s.w.toFixed(1)} × ${s.h.toFixed(1)} m</span>
                      </div>
                      ${curVis
                        ? `<div class="rsa-sfit-note" data-sfit style="color:#86efac;">1:1 osadené: ${fitCur.w} × ${fitCur.h} m · ${escHtml(curVis.name)}</div>`
                        : (fitSel ? `<div class="rsa-sfit-note" data-sfit>Osadí sa presne 1:1 ako ${fitSel.w} × ${fitSel.h} m</div>` : '')}
                      <div class="rsa-sactions">
                        ${selVis ? `<button class="rsa-btn ${curVid === selVis.id ? 'rsa-btn-danger' : 'rsa-btn-primary'}" data-sassign="${escHtml(s.id)}" style="padding:6px 9px;font-size:11.5px;">${curVid === selVis.id ? 'Odstrániť' : 'Nasadiť sem'}</button>` : ''}
                        <select class="rsa-select" data-sselect="${escHtml(s.id)}">${opts}</select>
                        <button class="rsa-btn rsa-btn-icon ${editingSurfaceId === s.id ? 'rsa-btn-edit-on' : (s._edited ? 'rsa-btn-edited' : '')}" data-sedit="${escHtml(s.id)}" title="Premiestniť na stene & zmeniť veľkosť">⤢</button>
                        <button class="rsa-btn rsa-btn-icon" data-steleport="${escHtml(s.id)}" title="Pozrieť v meste">📍</button>
                        ${s.custom ? `<button class="rsa-btn rsa-btn-icon rsa-btn-danger" data-sdelcustom="${escHtml(s.id)}" title="Zmazať vlastnú plochu">🗑</button>` : ''}
                      </div>
                      ${editingSurfaceId === s.id ? (() => {
                        const scPct = Math.round(((s.w / Math.max(0.1, s._baseW) + s.h / Math.max(0.1, s._baseH)) * 50));
                        const scClamped = Math.max(30, Math.min(160, scPct));
                        return `
                        <div class="rsa-sedit-panel" data-sedit-panel="${escHtml(s.id)}">
                          <div class="rsa-sedit-row">
                            <span class="rsa-sedit-lbl">Vľavo / Vpravo</span>
                            <button class="rsa-sedit-step" data-edstep="${escHtml(s.id)}" data-field="dx" data-delta="-0.25" title="Posunúť vľavo">◀</button>
                            <input class="rsa-sedit-range" type="range" min="-10" max="10" step="0.1" value="${s._dx}" data-ed="dx" data-sid="${escHtml(s.id)}" />
                            <button class="rsa-sedit-step" data-edstep="${escHtml(s.id)}" data-field="dx" data-delta="0.25" title="Posunúť vpravo">▶</button>
                            <span class="rsa-sedit-val" data-edval="dx">${s._dx >= 0 ? '+' : ''}${s._dx.toFixed(1)} m</span>
                          </div>
                          <div class="rsa-sedit-row">
                            <span class="rsa-sedit-lbl">Hore / Dole</span>
                            <button class="rsa-sedit-step" data-edstep="${escHtml(s.id)}" data-field="dy" data-delta="-0.25" title="Posunúť nižšie">▼</button>
                            <input class="rsa-sedit-range" type="range" min="-6" max="8" step="0.1" value="${s._dy}" data-ed="dy" data-sid="${escHtml(s.id)}" />
                            <button class="rsa-sedit-step" data-edstep="${escHtml(s.id)}" data-field="dy" data-delta="0.25" title="Posunúť vyššie">▲</button>
                            <span class="rsa-sedit-val" data-edval="dy">${s.yOff.toFixed(1)} m</span>
                          </div>
                          <div class="rsa-sedit-row">
                            <span class="rsa-sedit-lbl">Veľkosť</span>
                            <button class="rsa-sedit-step" data-edstep="${escHtml(s.id)}" data-field="scale" data-delta="-5" title="Zmenšiť">−</button>
                            <input class="rsa-sedit-range" type="range" min="30" max="160" step="2" value="${scClamped}" data-ed="scale" data-sid="${escHtml(s.id)}" />
                            <button class="rsa-sedit-step" data-edstep="${escHtml(s.id)}" data-field="scale" data-delta="5" title="Zväčšiť">+</button>
                            <span class="rsa-sedit-val" data-edval="scale">${scPct} %</span>
                          </div>
                          <div class="rsa-sedit-dims">
                            <label class="rsa-sedit-dimf">Šírka (m)
                              <input class="rsa-sedit-num" type="number" step="0.2" min="1.2" max="24" value="${s.w}" data-ed="w" data-sid="${escHtml(s.id)}" />
                            </label>
                            <label class="rsa-sedit-dimf">Výška (m)
                              <input class="rsa-sedit-num" type="number" step="0.2" min="1.0" max="18" value="${s.h}" data-ed="h" data-sid="${escHtml(s.id)}" />
                            </label>
                            <button class="rsa-btn" data-edreset="${escHtml(s.id)}" style="padding:5px 8px;font-size:11px;" title="Vrátiť pôvodnú polohu a veľkosť">↺ Pôvodné</button>
                          </div>
                        </div>`;
                      })() : ''}
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    // Restore scroll positions cleanly
    const railEl = modalEl.querySelector('.rsa-rail-list');
    const gridEl = modalEl.querySelector('.rsa-grid');
    if (railEl) railEl.scrollTop = scrollTopRail;
    if (gridEl) gridEl.scrollTop = scrollTopGrid;

    // Wire events
    modalEl.querySelector('#rsa-btn-close')?.addEventListener('click', close);
    modalEl.querySelector('#rsa-btn-admin-drive')?.addEventListener('click', () => setAdminMode(true));
    modalEl.querySelector('#rsa-btn-refresh')?.addEventListener('click', () => {
      hydrateFromCloud({ initial: false, silent: false });
    });
    modalEl.querySelector('#rsa-btn-code')?.addEventListener('click', () => openCodeDialog());
    modalEl.querySelector('#rsa-btn-publish-local')?.addEventListener('click', () => {
      syncAllLocalToCloud({ silent: false });
    });

    const dropzone = modalEl.querySelector('#rsa-dropzone');
    const fileInput = modalEl.querySelector('#rsa-file-input');
    dropzone?.addEventListener('click', () => fileInput?.click());
    dropzone?.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('drag'); });
    dropzone?.addEventListener('dragleave', () => dropzone.classList.remove('drag'));
    dropzone?.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('drag');
      handleFileUploads(e.dataTransfer?.files);
    });
    fileInput?.addEventListener('change', (e) => handleFileUploads(e.target.files));

    modalEl.querySelectorAll('.rsa-visual-card').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        const vid = card.dataset.vid;
        selectedVisualId = selectedVisualId === vid ? '' : vid;
        renderModal();
      });
    });
    modalEl.querySelectorAll('[data-vpreview]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openLightbox(visualById(btn.dataset.vpreview));
      });
    });
    modalEl.querySelectorAll('[data-vdel]').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const vid = btn.dataset.vdel;
        const victim = visualById(vid);
        try { await deleteRealBillboard(vid); } catch {}
        visuals = visuals.filter((v) => v.id !== vid);
        if (selectedVisualId === vid) selectedVisualId = '';
        for (const [sid, cur] of Object.entries(assignments)) {
          if (cur === vid) {
            delete assignments[sid];
            photoCache.delete(sid);
          }
        }
        saveJson(LS_ASSIGNMENTS, assignments);
        scheduleCloudSave(true);
        if (victim) {
          const urls = [victim.mediaUrl, victim.posterUrl].filter(Boolean);
          if (urls.length) deleteCloudMediaUrls(urls);
        }
        await mountAllAssignments();
        renderModal();
      });
    });

    modalEl.querySelector('#rsa-btn-auto')?.addEventListener('click', autoDistributeVisuals);
    modalEl.querySelector('#rsa-btn-clear')?.addEventListener('click', clearAllAssignments);
    modalEl.querySelector('#rsa-deselect-vis')?.addEventListener('click', () => { selectedVisualId = ''; renderModal(); });

    const searchInp = modalEl.querySelector('#rsa-search');
    searchInp?.addEventListener('input', (e) => {
      filterSearch = e.target.value;
      const pos = e.target.selectionStart;
      renderModal();
      const ni = modalEl.querySelector('#rsa-search');
      if (ni) { ni.focus(); ni.setSelectionRange(pos, pos); }
    });
    modalEl.querySelectorAll('[data-fcat]').forEach((btn) => {
      btn.addEventListener('click', () => { filterCat = btn.dataset.fcat; renderModal(); });
    });
    modalEl.querySelector('#rsa-fit-only')?.addEventListener('change', (e) => {
      filterFitOnly = !!e.target.checked;
      renderModal();
    });

    modalEl.querySelectorAll('[data-sassign]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sid = btn.dataset.sassign;
        if (assignments[sid] === selectedVisualId) assignVisualToSurface(sid, '');
        else assignVisualToSurface(sid, selectedVisualId);
      });
    });
    modalEl.querySelectorAll('[data-sselect]').forEach((sel) => {
      sel.addEventListener('change', () => assignVisualToSurface(sel.dataset.sselect, sel.value));
    });
    modalEl.querySelectorAll('[data-sedit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sid = btn.dataset.sedit;
        editingSurfaceId = editingSurfaceId === sid ? '' : sid;
        renderModal();
      });
    });
    modalEl.querySelectorAll('[data-ed]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const sid = inp.dataset.sid;
        const field = inp.dataset.ed;
        const s = surfaceById(sid);
        if (!s) return;
        const val = parseFloat(inp.value);
        if (!Number.isFinite(val)) return;
        if (field === 'dx') updateSurfaceTransformLive(sid, { dx: val });
        else if (field === 'dy') updateSurfaceTransformLive(sid, { dy: val });
        else if (field === 'scale') {
          const f = Math.max(0.3, Math.min(1.8, val / 100));
          updateSurfaceTransformLive(sid, { w: s._baseW * f, h: s._baseH * f });
        } else if (field === 'w') updateSurfaceTransformLive(sid, { w: val });
        else if (field === 'h') updateSurfaceTransformLive(sid, { h: val });
      });
    });
    modalEl.querySelectorAll('[data-edstep]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sid = btn.dataset.edstep;
        const field = btn.dataset.field;
        const delta = parseFloat(btn.dataset.delta);
        const s = surfaceById(sid);
        if (!s || !Number.isFinite(delta)) return;
        if (field === 'dx') updateSurfaceTransformLive(sid, { dx: s._dx + delta });
        else if (field === 'dy') updateSurfaceTransformLive(sid, { dy: s._dy + delta });
        else if (field === 'scale') {
          const curPct = Math.round(((s.w / Math.max(0.1, s._baseW) + s.h / Math.max(0.1, s._baseH)) * 50));
          const nextPct = Math.max(30, Math.min(160, curPct + delta));
          const f = nextPct / 100;
          updateSurfaceTransformLive(sid, { w: s._baseW * f, h: s._baseH * f });
        }
      });
    });
    modalEl.querySelectorAll('[data-edreset]').forEach((btn) => {
      btn.addEventListener('click', () => resetSurfaceTransform(btn.dataset.edreset));
    });
    modalEl.querySelectorAll('[data-steleport]').forEach((el) => {
      el.addEventListener('click', () => {
        const s = surfaceById(el.dataset.steleport);
        if (!s) return;
        close();
        onTeleport(s.viewX, s.viewZ, s.x, s.z, s.label);
      });
    });
    modalEl.querySelectorAll('[data-sdelcustom]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const sid = btn.dataset.sdelcustom;
        customSurfaces = customSurfaces.filter((c) => c.id !== sid);
        saveJson(LS_CUSTOM_SURFACES, customSurfaces);
        delete assignments[sid];
        saveJson(LS_ASSIGNMENTS, assignments);
        delete surfaceOverrides[sid];
        saveJson(LS_SURFACE_OVERRIDES, surfaceOverrides);
        if (editingSurfaceId === sid) editingSurfaceId = '';
        photoCache.delete(sid);
        scheduleCloudSave(true);
        await mountAllAssignments();
        renderModal();
        onToast('Vlastná plocha odstránená pre všetkých.');
      });
    });

    // Observe visible surface cards so real 3D photos stream in instantly (~3ms each) as you scroll!
    if (cardObserver) cardObserver.disconnect();
    if (typeof IntersectionObserver !== 'undefined' && gridEl) {
      cardObserver = new IntersectionObserver((entries) => {
        for (const en of entries) {
          if (en.isIntersecting) {
            const sid = en.target.dataset.sid;
            if (sid) schedulePhotoCapture(sid);
            cardObserver.unobserve(en.target);
          }
        }
      }, { root: gridEl, rootMargin: '220px' });
      modalEl.querySelectorAll('.rsa-scard').forEach((card) => {
        if (!photoCache.has(card.dataset.sid)) cardObserver.observe(card);
      });
    } else {
      visibleSurfaces.slice(0, 12).forEach((s) => schedulePhotoCapture(s.id));
    }
  }

  // Click backdrop to close
  modalEl.addEventListener('click', (e) => {
    if (e.target === modalEl) close();
  });

  async function open() {
    if (adminMode) setAdminMode(false);
    modalOpen = true;
    modalEl.classList.remove('hidden');
    renderModal();
    // Edits that still wait for the admin code are kept on screen; "Obnoviť" reloads on request.
    if (!cloudSyncInFlight && !saveWaitingForCode) {
      await hydrateFromCloud({ initial: false, silent: true });
    }
    if (!selectedVisualId && visuals.length) selectedVisualId = visuals[0].id;
    if (modalOpen) renderModal();
  }

  function close() {
    modalOpen = false;
    modalEl.classList.add('hidden');
    if (cardObserver) cardObserver.disconnect();
    photoQueue.length = 0;
    photoPumpRunning = false;
  }

  // Hydrate global published billboards & videos immediately on startup for EVERY visitor!
  hydrateFromCloud({ initial: true, silent: true });

  return {
    open,
    close,
    isOpen: () => modalOpen,
    setAdminMode,
    toggleAdminMode: () => setAdminMode(!adminMode),
    isAdminMode: () => adminMode,
    getSurfacesCount: () => allSurfaces().length,
    getCustomSurfaces: () => customSurfaces,
    getVisuals: () => visuals,
    handleFileUploads,
    assignVisualToSurface,
    updateSurfaceTransformLive,
    resetSurfaceTransform,
    hydrateFromCloud,
    syncAllLocalToCloud,
  };
}

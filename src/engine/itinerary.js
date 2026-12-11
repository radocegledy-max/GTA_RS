/**
 * GTA: Rimavská Sobota Edition — Video-Game Itinerary, 3D Checkpoints,
 * Overhead GPS Compass Arrow, Hands-Free Autopilot & Infographic Guide (v27)
 */
import * as THREE from 'three';

const ITIN_STORAGE_KEY = 'gta_rs_itinerary_v1';

export const ITINERARY_STOPS = [
  {
    id: 'hlavne_srdce',
    num: '01',
    title: 'Hlavné námestie & Historické kostoly',
    shortTitle: 'Hlavné námestie',
    x: -334.0,
    z: -78.0,
    lookX: -312.0,
    lookZ: -90.0,
    lookY: 9.0,
    camDx: -16.0,
    camDz: 12.0,
    img: '/textures/itinerary/stop_01.jpg?v=27',
    adSlotId: 'radnica',
    xp: 150,
    zone: 'Zóna A • Pešie korzo',
    laymanWhat:
      'Historické srdce Rimavskej Soboty s kamennou fontánou, barokovým katolíckym kostolom a radnicou. Presne tu sa začína tvoja jazda mestom.',
    metrics: [
      { icon: '👣', label: 'Pohyb ľudí na námestí', value: '12 000 / deň', pct: 98 },
      { icon: '📸', label: 'Detailnosť pohľadu', value: 'Reálne foto 2026', pct: 95 },
      { icon: '⏱️', label: 'Trvanie trasy', value: 'Štart (0 s)', pct: 100 },
    ],
    quickAction: { id: 'cycle_mood', label: '🌅 Vyskúšať západ slnka / večer' },
  },
  {
    id: 'hekschov_imm',
    num: '02',
    title: 'Hekschov roh & Kliniky IMM / microDENT / iSkin',
    shortTitle: 'Hekschov roh & IMM',
    x: -396.0,
    z: -100.0,
    lookX: -421.3,
    lookZ: -129.9,
    lookY: 5.0,
    camDx: 12.0,
    camDz: 12.0,
    img: '/textures/itinerary/stop_02.jpg?v=27',
    adSlotId: 'hatvaniho_imm',
    xp: 150,
    zone: 'Zóna A • Vstup na námestie',
    laymanWhat:
      'Najznámejšie historické nárožie pri vstupe na námestie a susedná Hatvaniho ulica s modernými klinikami microDENT a iSkin.',
    metrics: [
      { icon: '👀', label: 'Viditeľnosť z áut aj pešo', value: '96 % zásah', pct: 96 },
      { icon: '💡', label: 'Typ ukážkovej tabule', value: 'Svetelný štít', pct: 90 },
      { icon: '⏱️', label: 'Presun autom z predchádzajúcej', value: '~15 sekúnd', pct: 85 },
    ],
    quickAction: { id: 'try_ad', slotId: 'hatvaniho_imm', label: '🎨 Viac farieb a štýlov' },
  },
  {
    id: 'cierny_orol_korzo',
    num: '03',
    title: 'Čierny orol, Kníhkupectvo & Sklenený pavilón',
    shortTitle: 'Čierny orol & Korzo',
    x: -376.0,
    z: -64.0,
    lookX: -394.0,
    lookZ: -76.0,
    lookY: 5.5,
    camDx: 15.0,
    camDz: 8.0,
    img: '/textures/itinerary/stop_03.jpg?v=27',
    adSlotId: 'cierny_orol',
    xp: 150,
    zone: 'Zóna A • Západná promenáda',
    laymanWhat:
      'Meštianske domy prenesené do 3D priamo z reálneho 2026 nafotenia mesta — rozpoznáš tu skutočné výklady Kvety Virág, Kníhkupectvo aj Čierny orol.',
    metrics: [
      { icon: '🔬', label: 'Zdroj fasád', value: 'Verné foto 2026', pct: 100 },
      { icon: '☕', label: 'Atmosféra zóny', value: 'Kaviarne & obchody', pct: 92 },
      { icon: '⏱️', label: 'Presun autom z predchádzajúcej', value: '~12 sekúnd', pct: 90 },
    ],
    quickAction: { id: 'toggle_lidar', label: '🔭 Prepnúť bodový 3D pohľad' },
  },
  {
    id: 'posta_malohontska',
    num: '04',
    title: 'Slovenská pošta, Malohontská & Sídlisko Západ',
    shortTitle: 'Pošta & Malohontská',
    x: -464.0,
    z: -25.0,
    lookX: -451.7,
    lookZ: -12.2,
    lookY: 6.2,
    camDx: -12.0,
    camDz: -12.0,
    img: '/textures/itinerary/stop_04.jpg?v=27',
    adSlotId: 'posta',
    xp: 150,
    zone: 'Zóna B • Hlavný dopravný ťah',
    laymanWhat:
      'Dôležitá mestská tepna spájajúca centrum s Malohontskou ulicou a Sídliskom Západ — denne tadiaľto prejdú tisíce áut aj chodcov.',
    metrics: [
      { icon: '🚗', label: 'Denná premávka áut', value: '9 400 áut / deň', pct: 88 },
      { icon: '🏢', label: 'Okolitá zástavba', value: 'Pošta & bytovky', pct: 84 },
      { icon: '⏱️', label: 'Presun autom z predchádzajúcej', value: '~25 sekúnd', pct: 78 },
    ],
    quickAction: { id: 'try_ad', slotId: 'posta', label: '🎨 Viac farieb a štýlov' },
  },
  {
    id: 'dom_kultury',
    num: '05',
    title: 'Dom kultúry & Obchodné centrum mesta',
    shortTitle: 'Dom kultúry',
    x: -221.0,
    z: 97.0,
    lookX: -180.3,
    lookZ: 83.9,
    lookY: 8.2,
    camDx: -14.0,
    camDz: 8.0,
    img: '/textures/itinerary/stop_05.jpg?v=27',
    adSlotId: 'dom_kultury',
    xp: 150,
    zone: 'Zóna B • Kultúra & Nákupy',
    laymanWhat:
      'Centrum kultúry s kinom, divadlom a koncertmi hneď vedľa obchodnej zóny. Ideálne miesto pre veľkú strešnú pozvánku alebo eventový pútač.',
    metrics: [
      { icon: '🎭', label: 'Veľkosť hlavnej plochy', value: '12 × 3 m štít', pct: 100 },
      { icon: '🛒', label: 'Návštevnosť lokality', value: '11 000 ľudí / deň', pct: 93 },
      { icon: '⏱️', label: 'Presun autom z predchádzajúcej', value: '~35 sekúnd', pct: 72 },
    ],
    quickAction: { id: 'try_ad', slotId: 'dom_kultury', label: '🎨 Viac farieb a štýlov' },
  },
  {
    id: 'muzeum_zupny',
    num: '06',
    title: 'Gemersko-malohontské múzeum & Župný dom',
    shortTitle: 'Múzeum & Župný dom',
    x: -66.0,
    z: -140.0,
    lookX: -47.1,
    lookZ: -159.9,
    lookY: 8.5,
    camDx: -14.0,
    camDz: 12.0,
    img: '/textures/itinerary/stop_06.jpg?v=27',
    adSlotId: 'muzeum',
    xp: 150,
    zone: 'Zóna B • Historické pamiatky',
    laymanWhat:
      'Piaty najstarší múzejný ústav na Slovensku založený v roku 1882 na Námestí M. Tompu — pôsobivá architektúra v deň aj pod nočným osvetlením.',
    metrics: [
      { icon: '🏛️', label: 'História pamiatky', value: 'Od roku 1882', pct: 95 },
      { icon: '🌳', label: 'Prostredie', value: 'Parkové námestie', pct: 86 },
      { icon: '⏱️', label: 'Presun autom z predchádzajúcej', value: '~35 sekúnd', pct: 74 },
    ],
    quickAction: { id: 'cycle_mood', label: '🌙 Zapnúť večerné osvetlenie' },
  },
  {
    id: 'teatrium_rsnet',
    num: '07',
    title: 'Teátrium — Centrála RSNET, TeatrO & Správcovia',
    shortTitle: 'Teátrium (RSNET)',
    x: -80.0,
    z: 442.0,
    lookX: -93.8,
    lookZ: 428.8,
    lookY: 4.5,
    camDx: 12.0,
    camDz: 12.0,
    img: '/textures/itinerary/stop_07.jpg?v=27',
    adSlotId: 'teatrium_rsnet',
    xp: 150,
    zone: 'Zóna B • Moderné služby',
    laymanWhat:
      'Moderná budova Teátria na ulici P. Hostinského — sídlo regionálneho optického internetu RSNET, televízie TeatrO a správy budov.',
    metrics: [
      { icon: '⚡', label: 'Pokrytie siete', value: 'Gemer & Malohont', pct: 94 },
      { icon: '🔗', label: 'Klikateľný 3D web', value: 'Áno — jedným ťukom', pct: 100 },
      { icon: '⏱️', label: 'Presun autom z predchádzajúcej', value: '~45 sekúnd', pct: 68 },
    ],
    quickAction: { id: 'try_ad', slotId: 'teatrium_rsnet', label: '🎨 Viac farieb a štýlov' },
  },
  {
    id: 'skolska_mimesis_stk',
    num: '08',
    title: 'Školská — Dizajn MIMESIS & STK u Myšiaka',
    shortTitle: 'MIMESIS & STK Školská',
    x: 786.0,
    z: 690.0,
    lookX: 808.5,
    lookZ: 676.6,
    lookY: 5.2,
    camDx: -14.0,
    camDz: 8.0,
    img: '/textures/itinerary/stop_08.jpg?v=27',
    adSlotId: 'mimesis_skolska',
    xp: 150,
    zone: 'Zóna B • Priemysel & Dizajn',
    laymanWhat:
      'Finálna zastávka poznávacieho okruhu na Školskej ulici — dizajnové štúdio a výroba nábytku na mieru MIMESIS a hneď oproti areál STK u Myšiaka.',
    metrics: [
      { icon: '🪑', label: 'Štúdio & Výroba', value: 'Nábytok na mieru', pct: 92 },
      { icon: '🔧', label: 'Susedný areál', value: 'STK u Myšiaka', pct: 90 },
      { icon: '🏆', label: 'Odmena za celý okruh', value: '+150 XP & Pohár', pct: 100 },
    ],
    quickAction: { id: 'jump_stk', label: '🚗 Pozrieť aj areál STK u Myšiaka' },
  },
];

const SANDBOX_BUILDINGS = [
  { id: 'hekschov', label: 'Hekschov roh' },
  { id: 'hatvaniho_imm', label: 'Hatvaniho 2 (IMM)' },
  { id: 'radnica', label: 'Radnica (Korzo)' },
  { id: 'cierny_orol', label: 'Čierny orol' },
  { id: 'dom_kultury', label: 'Dom kultúry' },
  { id: 'muzeum', label: 'Gemerské múzeum' },
  { id: 'posta', label: 'Pošta centrum' },
  { id: 'teatrium_rsnet', label: 'Teátrium RSNET' },
  { id: 'mimesis_skolska', label: 'MIMESIS Školská' },
];

const SANDBOX_TEMPLATES = [
  { id: 'cafe', label: '☕ Kaviareň & Terasa', title: 'LETNÁ TERASA • KÁVA & ZÁKUSKY', sub: 'Otvorené denne 8:00 – 22:00 • Hlavné námestie', bg: '#78350f', fg: '#fef3c7' },
  { id: 'clinic', label: '🦷 Súkromná klinika', title: 'MICRODENT • MODERNÁ STOMATOLÓGIA', sub: 'Bezbolestné ošetrenie • Objednajte sa online', bg: '#0f172a', fg: '#38bdf8' },
  { id: 'sale', label: '🛍️ Obchodná akcia', title: 'VEĽKÝ VÍKENDOVÝ VÝPREDAJ −30 %', sub: 'Platí iba tento piatok a sobotu • Centrum RS', bg: '#dc2626', fg: '#ffffff' },
  { id: 'event', label: '🎸 Koncert / Event', title: 'HUDOBNÝ VEČER POD HVIEZDAMI', sub: 'Vstup voľný od 19:00 • Pozývame celé mesto', bg: '#1e1b4b', fg: '#facc15' },
];

const SANDBOX_COLORS = [
  { name: 'Zlatá & Tmavá', bg: '#111827', fg: '#facc15' },
  { name: 'Kráľovská modrá', bg: '#1d4ed8', fg: '#ffffff' },
  { name: 'Akčná červená', bg: '#dc2626', fg: '#ffffff' },
  { name: 'Smaragdová', bg: '#15803d', fg: '#ffffff' },
  { name: 'Svetlá minimalistická', bg: '#f8fafc', fg: '#0f172a' },
];

export function createItineraryEngine({
  scene,
  camera,
  dem,
  sound,
  adStudio,
  onTeleport,
  onToast,
  onCycleMood,
  onToggleLidar,
  onOpenAdStudio,
  onEnsureCarForAutopilot,
  onModalToggle,
}) {
  // Persisted player quest progress
  let visitedIds = new Set();
  let activeIndex = 0;
  let questActive = true;
  let cleanMode = false;
  let hudCollapsed = false;
  let modalOpen = false;
  let activeTab = 'route';
  let currentPopupStopId = null;
  let lastTriggerCoolId = null;

  // Live 5-second ad sandbox state (layperson-friendly tab 2)
  let sbSlotId = 'hekschov';
  let sbTitle = SANDBOX_TEMPLATES[0].title;
  let sbSub = SANDBOX_TEMPLATES[0].sub;
  let sbBg = SANDBOX_TEMPLATES[0].bg;
  let sbFg = SANDBOX_TEMPLATES[0].fg;

  // Autopilot state
  let autopilotActive = false;
  let autopilotPaused = false;
  let autopilotPhase = 'idle'; // 'fly' | 'dwell'
  let autopilotTimer = 0;
  const autopilotFrom = new THREE.Vector3();
  const autopilotTo = new THREE.Vector3();
  const autopilotLookFrom = new THREE.Vector3();
  const autopilotLookTo = new THREE.Vector3();
  const tmpCamLook = new THREE.Vector3();

  function loadProgress() {
    try {
      const raw = localStorage.getItem(ITIN_STORAGE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw);
      if (Array.isArray(d.visitedIds)) {
        visitedIds = new Set(d.visitedIds.filter((id) => ITINERARY_STOPS.some((s) => s.id === id)));
      }
      if (typeof d.activeIndex === 'number' && d.activeIndex >= 0 && d.activeIndex < ITINERARY_STOPS.length) {
        activeIndex = d.activeIndex;
      }
      if (typeof d.questActive === 'boolean') questActive = d.questActive;
    } catch {
      // Ignore storage parse error
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem(
        ITIN_STORAGE_KEY,
        JSON.stringify({
          visitedIds: Array.from(visitedIds),
          activeIndex,
          questActive,
        })
      );
    } catch {
      // Ignore quota errors
    }
  }

  loadProgress();

  // =========================================================================
  // 1. 3D VIDEO-GAME CHECKPOINTS & OVERHEAD GOLDEN GPS ARROW (Zero Colliders!)
  // =========================================================================
  const rootGroup = new THREE.Group();
  rootGroup.name = 'Itinerary3DLayer';
  scene.add(rootGroup);

  const ringGeo = new THREE.RingGeometry(4.1, 5.05, 42);
  ringGeo.rotateX(-Math.PI / 2);
  const beamGeo = new THREE.CylinderGeometry(4.35, 4.35, 9.2, 28, 1, true);
  const gemGeo = new THREE.OctahedronGeometry(1.1, 0);

  const stopMarkers = ITINERARY_STOPS.map((st, idx) => {
    const g = new THREE.Group();
    const gy = dem.surfaceAt(st.x, st.z);
    g.position.set(st.x, gy + 0.08, st.z);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    g.add(ringMesh);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.position.y = 4.6;
    g.add(beamMesh);

    const gemMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.45,
    });
    const gemMesh = new THREE.Mesh(gemGeo, gemMat);
    gemMesh.position.y = 6.2;
    g.add(gemMesh);

    rootGroup.add(g);
    return { idx, st, group: g, ringMesh, ringMat, beamMesh, beamMat, gemMesh, gemMat, baseY: gy + 0.08 };
  });

  // Overhead 3D Golden GPS Compass Arrow above player/car
  const gpsGroup = new THREE.Group();
  gpsGroup.name = 'ItineraryGPSArrow';
  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.65,
    roughness: 0.25,
    metalness: 0.4,
  });
  const arrowStem = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.72), arrowMat);
  arrowStem.position.z = -0.18;
  const arrowTip = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.68, 12), arrowMat);
  arrowTip.rotation.x = Math.PI * 0.5;
  arrowTip.position.z = 0.42;
  gpsGroup.add(arrowStem, arrowTip);
  gpsGroup.visible = false;
  scene.add(gpsGroup);

  function getRankTitle(count = visitedIds.size) {
    if (count >= ITINERARY_STOPS.length) return '🏆 Legenda Rimavskej Soboty';
    if (count >= 6) return '🌟 Znalec mesta';
    if (count >= 3) return '🧭 Objaviteľ Rimavy';
    if (count >= 1) return '🚗 Mestský vodič';
    return '👋 Nový objaviteľ';
  }

  function getXp() {
    return visitedIds.size * 150;
  }

  // =========================================================================
  // 2. DOM REFERENCES
  // =========================================================================
  const questCardEl = document.getElementById('quest-hud-card');
  const questToggleBtn = document.getElementById('quest-hud-toggle');
  const questThumbEl = document.getElementById('quest-hud-thumb');
  const questStepEl = document.getElementById('quest-hud-step');
  const questTitleEl = document.getElementById('quest-hud-title');
  const questDistEl = document.getElementById('quest-hud-dist');
  const questXpFillEl = document.getElementById('quest-hud-xp-fill');
  const questXpLabelEl = document.getElementById('quest-hud-xp-label');

  const stopPopupEl = document.getElementById('itin-stop-popup');
  const stopPopImg = document.getElementById('itin-pop-img');
  const stopPopBadge = document.getElementById('itin-pop-badge');
  const stopPopTitle = document.getElementById('itin-pop-title');
  const stopPopDesc = document.getElementById('itin-pop-desc');
  const stopPopMetrics = document.getElementById('itin-pop-metrics');
  const stopPopQuickBtn = document.getElementById('itin-pop-quick');
  const stopPopAdBox = document.getElementById('itin-pop-adbox');
  const stopPopAdInput = document.getElementById('itin-pop-adinput');
  const stopPopAdApply = document.getElementById('itin-pop-adapply');
  const stopPopNextBtn = document.getElementById('itin-pop-next');

  const autoBannerEl = document.getElementById('autopilot-banner');
  const autoLabelEl = document.getElementById('autopilot-label');
  const autoBarEl = document.getElementById('autopilot-progress-fill');
  const autoPauseBtn = document.getElementById('autopilot-pause');

  const modalEl = document.getElementById('itinerary-modal');
  const heroProgressRing = document.getElementById('itin-ring-progress');
  const heroCountEl = document.getElementById('itin-hero-count');
  const heroXpEl = document.getElementById('itin-hero-xp');
  const heroRankEl = document.getElementById('itin-hero-rank');
  const heroAutoBtn = document.getElementById('itin-btn-autopilot');
  const timelineWrap = document.getElementById('itin-timeline-list');
  const trophyBannerWrap = document.getElementById('itin-trophy-banner');
  const sandboxBuildingsWrap = document.getElementById('sb-buildings');
  const sandboxTemplatesWrap = document.getElementById('sb-templates');
  const sandboxColorsWrap = document.getElementById('sb-colors');
  const sandboxTitleInput = document.getElementById('sb-title-input');
  const sandboxSubInput = document.getElementById('sb-sub-input');
  const sandboxPreviewCard = document.getElementById('sb-live-preview');

  function formatDirArrow(px, pz, tx, tz, heading) {
    const dx = tx - px;
    const dz = tz - pz;
    const targetAng = Math.atan2(dx, dz);
    let rel = targetAng - heading;
    while (rel > Math.PI) rel -= Math.PI * 2;
    while (rel < -Math.PI) rel += Math.PI * 2;
    const absR = Math.abs(rel);
    if (absR < 0.4) return '↑';
    if (absR > 2.7) return '↓';
    if (rel > 0) return absR < 1.9 ? '↖' : '↙';
    return absR < 1.9 ? '↗' : '↘';
  }

  function updateQuestHudUI(curPos, heading = 0) {
    if (!questCardEl) return;
    const st = ITINERARY_STOPS[activeIndex] || ITINERARY_STOPS[0];
    if (questThumbEl && questThumbEl.dataset.src !== st.img) {
      questThumbEl.src = st.img;
      questThumbEl.dataset.src = st.img;
    }
    const done = visitedIds.size;
    const maxXp = ITINERARY_STOPS.length * 150;
    const curXp = getXp();
    const isAllDone = done >= ITINERARY_STOPS.length;

    if (questStepEl) {
      questStepEl.textContent = isAllDone
        ? `🏆 DOKONČENÉ (${done}/${ITINERARY_STOPS.length})`
        : `ZASTÁVKA ${activeIndex + 1} / ${ITINERARY_STOPS.length} • ${st.zone.split('•')[0].trim()}`;
    }
    if (questTitleEl) questTitleEl.textContent = st.shortTitle;
    if (questDistEl && curPos) {
      const dist = Math.round(Math.hypot(st.x - curPos.x, st.z - curPos.z));
      const arrow = formatDirArrow(curPos.x, curPos.z, st.x, st.z, heading);
      questDistEl.textContent = dist > 999 ? `${(dist / 1000).toFixed(1)} km ${arrow}` : `${dist} m ${arrow}`;
    }
    if (questXpFillEl) questXpFillEl.style.width = `${Math.round((curXp / maxXp) * 100)}%`;
    if (questXpLabelEl) {
      questXpLabelEl.textContent = `${curXp.toLocaleString('sk')} / ${maxXp.toLocaleString('sk')} XP • ${getRankTitle(done)}`;
    }
    questCardEl.classList.toggle('collapsed', hudCollapsed);
  }

  function renderTimelineAndHeader() {
    const done = visitedIds.size;
    const total = ITINERARY_STOPS.length;
    const xp = getXp();
    const maxXp = total * 150;

    if (heroProgressRing) {
      const r = 34;
      const circ = 2 * Math.PI * r;
      heroProgressRing.style.strokeDasharray = `${circ.toFixed(1)}`;
      heroProgressRing.style.strokeDashoffset = `${(circ * (1 - done / total)).toFixed(1)}`;
    }
    if (heroCountEl) heroCountEl.textContent = `${done} / ${total} zastávok`;
    if (heroXpEl) heroXpEl.textContent = `${xp.toLocaleString('sk')} / ${maxXp.toLocaleString('sk')} XP`;
    if (heroRankEl) heroRankEl.textContent = getRankTitle(done);
    if (heroAutoBtn) {
      heroAutoBtn.textContent = autopilotActive ? '⏹ Zastaviť prehliadku' : '🎥 Spustiť prehliadku';
    }
    if (trophyBannerWrap) {
      trophyBannerWrap.classList.toggle('hidden', done < total);
    }

    if (!timelineWrap) return;
    timelineWrap.innerHTML = '';
    ITINERARY_STOPS.forEach((st, idx) => {
      const isVisited = visitedIds.has(st.id);
      const isCurrent = idx === activeIndex;
      const card = document.createElement('article');
      card.className = `itin-stop-card ${isVisited ? 'is-done' : ''} ${isCurrent ? 'is-active' : ''}`;
      card.innerHTML = `
        <div class="itin-stop-rail">
          <div class="itin-stop-badge">${isVisited ? '✓' : st.num}</div>
          ${idx < total - 1 ? '<div class="itin-rail-line"></div>' : ''}
        </div>
        <div class="itin-stop-main">
          <div class="itin-stop-media">
            <img src="${st.img}" alt="${st.title}" loading="lazy" />
            <span class="itin-zone-chip">${st.zone}</span>
            <span class="itin-xp-chip">${isVisited ? '✓ Splnené' : `+${st.xp} XP`}</span>
          </div>
          <div class="itin-stop-content">
            <div class="itin-stop-head">
              <h4>${st.num}. ${st.title}</h4>
            </div>
            <p class="itin-stop-desc">${st.laymanWhat}</p>
            <div class="itin-bars">
              ${st.metrics
                .map(
                  (m) => `
                <div class="itin-bar-row">
                  <div class="itin-bar-labels">
                    <span>${m.icon} ${m.label}</span>
                    <strong>${m.value}</strong>
                  </div>
                  <div class="itin-bar-track"><div class="itin-bar-fill" style="width:${m.pct}%"></div></div>
                </div>`
                )
                .join('')}
            </div>
            <div class="itin-stop-actions">
              <button type="button" class="itin-btn-secondary" data-try-ad="${st.adSlotId || ''}" ${st.adSlotId ? '' : 'style="display:none"'}>✏️ Vyskúšať tu 3D nápis</button>
              <button type="button" class="itin-btn-primary" data-go-stop="${idx}">🎯 Presunúť sa</button>
            </div>
          </div>
        </div>
      `;
      card.querySelector('[data-go-stop]')?.addEventListener('click', () => {
        sound?.playUiTap?.();
        setModalOpen(false);
        goToStop(idx, true);
      });
      card.querySelector('[data-try-ad]')?.addEventListener('click', () => {
        if (!st.adSlotId) return;
        sound?.playUiTap?.();
        sbSlotId = st.adSlotId;
        switchTab('ads');
        renderSandbox();
      });
      timelineWrap.appendChild(card);
    });
  }

  function renderSandbox() {
    if (!sandboxBuildingsWrap) return;
    sandboxBuildingsWrap.innerHTML = '';
    for (const b of SANDBOX_BUILDINGS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `sb-chip ${sbSlotId === b.id ? 'active' : ''}`;
      btn.textContent = b.label;
      btn.addEventListener('click', () => {
        sound?.playUiTap?.();
        sbSlotId = b.id;
        renderSandbox();
      });
      sandboxBuildingsWrap.appendChild(btn);
    }

    if (sandboxTemplatesWrap) {
      sandboxTemplatesWrap.innerHTML = '';
      for (const t of SANDBOX_TEMPLATES) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sb-tpl-chip';
        btn.textContent = t.label;
        btn.addEventListener('click', () => {
          sound?.playUiTap?.();
          sbTitle = t.title;
          sbSub = t.sub;
          sbBg = t.bg;
          sbFg = t.fg;
          if (sandboxTitleInput) sandboxTitleInput.value = sbTitle;
          if (sandboxSubInput) sandboxSubInput.value = sbSub;
          renderSandbox();
        });
        sandboxTemplatesWrap.appendChild(btn);
      }
    }

    if (sandboxColorsWrap) {
      sandboxColorsWrap.innerHTML = '';
      for (const c of SANDBOX_COLORS) {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = `sb-color-dot ${sbBg === c.bg && sbFg === c.fg ? 'active' : ''}`;
        dot.title = c.name;
        dot.style.background = c.bg;
        dot.style.color = c.fg;
        dot.textContent = 'Aa';
        dot.addEventListener('click', () => {
          sound?.playUiTap?.();
          sbBg = c.bg;
          sbFg = c.fg;
          renderSandbox();
        });
        sandboxColorsWrap.appendChild(dot);
      }
    }

    if (sandboxTitleInput && sandboxTitleInput.value !== sbTitle) sandboxTitleInput.value = sbTitle;
    if (sandboxSubInput && sandboxSubInput.value !== sbSub) sandboxSubInput.value = sbSub;

    if (sandboxPreviewCard) {
      sandboxPreviewCard.style.background = sbBg;
      sandboxPreviewCard.style.color = sbFg;
      const tEl = sandboxPreviewCard.querySelector('.sb-prev-title');
      const sEl = sandboxPreviewCard.querySelector('.sb-prev-sub');
      if (tEl) tEl.textContent = sbTitle || 'VÁŠ NÁPIS NA BUDOVE';
      if (sEl) sEl.textContent = sbSub || 'Rimavská Sobota • 3D náhľad';
    }
  }

  function applySandboxTo3D(slotId, title, subtitle, bg, fg) {
    if (!adStudio) return;
    adStudio.enableSlot(slotId, {
      mode: 'text',
      title: (title || 'VAŠA FIRMA V 3D').toUpperCase(),
      subtitle: subtitle || 'Rimavská Sobota • Vytvorené v hre',
      bg: bg || '#111827',
      fg: fg || '#facc15',
      glow: true,
      scheduleEnabled: false,
    });
    const slot = adStudio.getSlots().find((s) => s.id === slotId);
    setModalOpen(false);
    hideStopPopup();
    if (slot) {
      const vx = slot.viewX ?? (slot.x + Math.sin(slot.rotY) * 14);
      const vz = slot.viewZ ?? (slot.z + Math.cos(slot.rotY) * 14);
      const heading = Math.atan2(slot.x - vx, slot.z - vz);
      onTeleport?.(vx, vz, `Živý 3D nápis: ${slot.label}`, heading);
      const gy = dem.surfaceAt(slot.x, slot.z);
      camera.position.set(vx, dem.surfaceAt(vx, vz) + 3.0, vz);
      camera.lookAt(slot.x, gy + (slot.yOff || 4.0), slot.z);
    }
    onToast?.('✨ Hotovo! Tvoj nápis už svieti priamo na skutočnej budove v meste!', 4.0);
  }

  function switchTab(tabId) {
    activeTab = tabId;
    document.querySelectorAll('.itin-tab-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tabId);
    });
    document.getElementById('itin-tab-route')?.classList.toggle('hidden', tabId !== 'route');
    document.getElementById('itin-tab-ads')?.classList.toggle('hidden', tabId !== 'ads');
    document.getElementById('itin-tab-controls')?.classList.toggle('hidden', tabId !== 'controls');
    if (tabId === 'route') renderTimelineAndHeader();
    if (tabId === 'ads') renderSandbox();
  }

  function setModalOpen(flag, tabOverride = null) {
    modalOpen = !!flag;
    if (modalEl) modalEl.classList.toggle('hidden', !modalOpen);
    document.getElementById('tb-itinerary')?.classList.toggle('active-pill', modalOpen);
    if (modalOpen) {
      if (tabOverride) switchTab(tabOverride);
      else {
        renderTimelineAndHeader();
        renderSandbox();
      }
    }
    onModalToggle?.(modalOpen);
  }

  function hideStopPopup() {
    currentPopupStopId = null;
    stopPopupEl?.classList.add('hidden');
  }

  function runQuickAction(st) {
    const qa = st.quickAction;
    if (!qa) return;
    sound?.playUiTap?.();
    if (qa.id === 'cycle_mood') {
      onCycleMood?.();
    } else if (qa.id === 'toggle_lidar') {
      onToggleLidar?.();
    } else if (qa.id === 'try_ad') {
      stopAutopilot(true);
      hideStopPopup();
      sbSlotId = qa.slotId || st.adSlotId || 'hekschov';
      setModalOpen(true, 'ads');
    } else if (qa.id === 'jump_stk') {
      stopAutopilot(true);
      hideStopPopup();
      adStudio?.enableSlot('stk_skolska');
      onTeleport?.(856, 874, 'STK u Myšiaka (Školská 38/A)');
    }
  }

  function triggerStopArrival(idx, { fromAutopilot = false } = {}) {
    const st = ITINERARY_STOPS[idx];
    if (!st) return;
    const wasNew = !visitedIds.has(st.id);
    visitedIds.add(st.id);
    activeIndex = idx;
    saveProgress();

    // Illuminate relevant showcase building sign automatically when arriving!
    if (st.adSlotId && adStudio) {
      adStudio.enableSlot(st.adSlotId);
    }
    if (st.id === 'skolska_mimesis_stk' && adStudio) {
      adStudio.enableSlot('stk_skolska');
    }

    if (visitedIds.size === ITINERARY_STOPS.length && wasNew) {
      sound?.playTrophyFanfare?.();
      onToast?.('🏆 Gratulujeme! Objavil si celú Rimavskú Sobotu (8/8 zastávok • 1 200 XP)!', 4.5);
    } else if (wasNew) {
      sound?.playCheckpointChime?.();
    }

    currentPopupStopId = st.id;
    lastTriggerCoolId = st.id;
    document.getElementById('ad-offer-card')?.classList.add('hidden');
    if (stopPopupEl) {
      if (stopPopImg) stopPopImg.src = st.img;
      if (stopPopBadge) {
        stopPopBadge.textContent = wasNew
          ? `✨ ZASTÁVKA ${st.num} / 8 OBJAVENÁ • +${st.xp} XP`
          : `ZASTÁVKA ${st.num} / 8 • ${st.zone}`;
      }
      if (stopPopTitle) stopPopTitle.textContent = st.title;
      if (stopPopDesc) stopPopDesc.textContent = st.laymanWhat;
      if (stopPopMetrics) {
        stopPopMetrics.innerHTML = st.metrics
          .map(
            (m) => `
          <div class="itin-pop-metric">
            <div class="itin-pop-mrow"><span>${m.icon} ${m.label}</span><strong>${m.value}</strong></div>
            <div class="itin-bar-track"><div class="itin-bar-fill" style="width:${m.pct}%"></div></div>
          </div>`
          )
          .join('');
      }
      if (stopPopQuickBtn) {
        if (st.quickAction) {
          stopPopQuickBtn.textContent = st.quickAction.label;
          stopPopQuickBtn.classList.remove('hidden');
          stopPopQuickBtn.onclick = () => runQuickAction(st);
        } else {
          stopPopQuickBtn.classList.add('hidden');
        }
      }
      if (stopPopAdBox && stopPopAdInput && stopPopAdApply) {
        if (st.adSlotId) {
          stopPopAdBox.classList.remove('hidden');
          const curSlot = adStudio?.getSlots().find((s) => s.id === st.adSlotId);
          stopPopAdInput.value = '';
          stopPopAdInput.placeholder = `Napr. ${curSlot?.title || 'MOJA FIRMA TU'}`;
          const applyPopAd = () => {
            sound?.playUiTap?.();
            stopAutopilot(true);
            const txt = stopPopAdInput.value.trim() || 'VAŠA ZNAČKA • RIMAVSKÁ SOBOTA';
            applySandboxTo3D(st.adSlotId, txt, `${st.shortTitle} • Vlastný 3D nápis`, '#111827', '#facc15');
          };
          stopPopAdApply.onclick = applyPopAd;
          stopPopAdInput.onkeydown = (ev) => {
            if (ev.key === 'Enter') {
              ev.preventDefault();
              applyPopAd();
            }
          };
        } else {
          stopPopAdBox.classList.add('hidden');
        }
      }
      if (stopPopNextBtn) {
        const nextIdx = (idx + 1) % ITINERARY_STOPS.length;
        const allDone = visitedIds.size >= ITINERARY_STOPS.length;
        stopPopNextBtn.textContent =
          allDone && !fromAutopilot ? '🏆 Zobraziť pohár & prehľad' : `Ďalšia zastávka (${ITINERARY_STOPS[nextIdx].num}) →`;
      }
      stopPopupEl.classList.remove('hidden');
    }

    updateQuestHudUI(new THREE.Vector3(st.x, 0, st.z), 0);
    if (modalOpen) renderTimelineAndHeader();
  }

  function advanceToNextStop({ triggerImmediately = false } = {}) {
    const nextIdx = (activeIndex + 1) % ITINERARY_STOPS.length;
    if (visitedIds.size >= ITINERARY_STOPS.length && !triggerImmediately && !autopilotActive) {
      hideStopPopup();
      setModalOpen(true, 'route');
      return;
    }
    goToStop(nextIdx, triggerImmediately);
  }

  function goToStop(idx, triggerArrivalNow = true) {
    if (idx < 0 || idx >= ITINERARY_STOPS.length) return;
    if (!questActive) {
      questActive = true;
      questCardEl?.classList.remove('hidden');
    }
    activeIndex = idx;
    saveProgress();
    const st = ITINERARY_STOPS[idx];
    const heading = Math.atan2(st.lookX - st.x, st.lookZ - st.z);
    onTeleport?.(st.x, st.z, `${st.num}. ${st.shortTitle}`, heading);
    const camX = st.x + (st.camDx || -12);
    const camZ = st.z + (st.camDz || 10);
    const camY = dem.surfaceAt(camX, camZ) + 4.0;
    const lookGy = dem.surfaceAt(st.lookX, st.lookZ);
    camera.position.set(camX, camY, camZ);
    camera.lookAt(st.lookX, lookGy + st.lookY, st.lookZ);
    updateQuestHudUI(new THREE.Vector3(st.x, 0, st.z), heading);
    if (triggerArrivalNow) {
      triggerStopArrival(idx, { fromAutopilot: false });
    }
  }

  function beginFlyToStop(idx) {
    activeIndex = idx;
    saveProgress();
    const st = ITINERARY_STOPS[idx];
    autopilotPhase = 'fly';
    autopilotTimer = 0;
    autopilotFrom.copy(camera.position);
    const dstX = st.x + (st.camDx || -14);
    const dstZ = st.z + (st.camDz || 12);
    autopilotTo.set(dstX, dem.surfaceAt(dstX, dstZ) + 4.4, dstZ);

    // Current look direction approx 20m forward
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    autopilotLookFrom.copy(camera.position).addScaledVector(fwd, 22);
    autopilotLookTo.set(st.lookX, dem.surfaceAt(st.lookX, st.lookZ) + st.lookY, st.lookZ);

    const heading = Math.atan2(st.lookX - st.x, st.lookZ - st.z);
    onEnsureCarForAutopilot?.(st.x, st.z, heading);
    hideStopPopup();
    if (autoLabelEl) autoLabelEl.textContent = `🎬 Letíme na zastávku ${st.num}/8: ${st.shortTitle}`;
    if (autoBarEl) autoBarEl.style.width = '12%';
  }

  function startAutopilot(startIdx = activeIndex) {
    setModalOpen(false);
    autopilotActive = true;
    autopilotPaused = false;
    document.body.classList.add('autopilot-on');
    autoBannerEl?.classList.remove('hidden');
    if (autoPauseBtn) autoPauseBtn.textContent = '⏸ Pozastaviť';
    beginFlyToStop(startIdx % ITINERARY_STOPS.length);
  }

  function stopAutopilot(silent = false) {
    if (!autopilotActive) return;
    autopilotActive = false;
    autopilotPaused = false;
    autopilotPhase = 'idle';
    document.body.classList.remove('autopilot-on');
    autoBannerEl?.classList.add('hidden');
    if (!silent) {
      onToast?.('🚗 Prevzal si riadenie — choď podľa zlatej šípky nad autom!');
    }
  }

  // Bind UI Listeners
  questToggleBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    hudCollapsed = !hudCollapsed;
    questCardEl?.classList.toggle('collapsed', hudCollapsed);
  });
  document.getElementById('quest-btn-open')?.addEventListener('click', () => {
    sound?.playUiTap?.();
    setModalOpen(true, 'route');
  });
  document.getElementById('quest-btn-go')?.addEventListener('click', () => {
    sound?.playUiTap?.();
    goToStop(activeIndex, true);
  });
  document.getElementById('quest-btn-auto')?.addEventListener('click', () => {
    sound?.playUiTap?.();
    if (autopilotActive) stopAutopilot(false);
    else startAutopilot(activeIndex);
  });

  document.getElementById('itin-btn-close')?.addEventListener('click', () => setModalOpen(false));
  modalEl?.addEventListener('click', (e) => {
    if (e.target === modalEl) setModalOpen(false);
  });
  document.querySelectorAll('.itin-tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound?.playUiTap?.();
      switchTab(btn.dataset.tab);
    });
  });
  heroAutoBtn?.addEventListener('click', () => {
    sound?.playUiTap?.();
    if (autopilotActive) {
      stopAutopilot(false);
      renderTimelineAndHeader();
    } else {
      startAutopilot(activeIndex);
    }
  });
  document.getElementById('itin-btn-reset')?.addEventListener('click', () => {
    visitedIds.clear();
    activeIndex = 0;
    lastTriggerCoolId = null;
    saveProgress();
    renderTimelineAndHeader();
    onToast?.('Postup prehliadky resetovaný (0 / 8)');
  });

  document.getElementById('itin-pop-close')?.addEventListener('click', hideStopPopup);
  stopPopNextBtn?.addEventListener('click', () => {
    sound?.playUiTap?.();
    if (autopilotActive) {
      beginFlyToStop((activeIndex + 1) % ITINERARY_STOPS.length);
    } else {
      advanceToNextStop({ triggerImmediately: true });
    }
  });

  sandboxTitleInput?.addEventListener('input', () => {
    sbTitle = sandboxTitleInput.value;
    if (sandboxPreviewCard) {
      const tEl = sandboxPreviewCard.querySelector('.sb-prev-title');
      if (tEl) tEl.textContent = sbTitle || 'VÁŠ NÁPIS NA BUDOVE';
    }
  });
  sandboxSubInput?.addEventListener('input', () => {
    sbSub = sandboxSubInput.value;
    if (sandboxPreviewCard) {
      const sEl = sandboxPreviewCard.querySelector('.sb-prev-sub');
      if (sEl) sEl.textContent = sbSub || 'Rimavská Sobota • 3D náhľad';
    }
  });
  const triggerSandboxApply = () => {
    sound?.playUiTap?.();
    applySandboxTo3D(sbSlotId, sbTitle, sbSub, sbBg, sbFg);
  };
  [sandboxTitleInput, sandboxSubInput].forEach((inp) => {
    inp?.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        triggerSandboxApply();
      }
    });
  });
  document.getElementById('sb-btn-apply')?.addEventListener('click', triggerSandboxApply);
  document.getElementById('sb-btn-open-pro')?.addEventListener('click', () => {
    sound?.playUiTap?.();
    setModalOpen(false);
    onOpenAdStudio?.('pro');
  });

  autoPauseBtn?.addEventListener('click', () => {
    autopilotPaused = !autopilotPaused;
    autoPauseBtn.textContent = autopilotPaused ? '▶ Pokračovať' : '⏸ Pozastaviť';
  });
  document.getElementById('autopilot-take')?.addEventListener('click', () => stopAutopilot(false));

  // =========================================================================
  // 3. PER-FRAME 3D UPDATE (Checkpoints, GPS Arrow, Proximity Trigger & Autopilot)
  // =========================================================================
  function update(dt, elapsed, curPos, heading, { started, inCar }) {
    const showMarkers = !cleanMode && questActive;
    rootGroup.visible = showMarkers;

    if (showMarkers) {
      for (let i = 0; i < stopMarkers.length; i++) {
        const m = stopMarkers[i];
        const isTarget = i === activeIndex;
        const isDone = visitedIds.has(m.st.id);
        const col = isTarget ? 0xfacc15 : isDone ? 0x22c55e : 0x38bdf8;
        m.ringMat.color.setHex(col);
        m.beamMat.color.setHex(col);
        m.gemMat.color.setHex(col);
        m.gemMat.emissive.setHex(col);
        m.ringMat.opacity = isTarget ? 0.90 : isDone ? 0.42 : 0.62;
        m.beamMat.opacity = isTarget ? 0.16 : isDone ? 0.035 : 0.075;
        const pulse = isTarget ? 1.0 + Math.sin(elapsed * 3.4) * 0.08 : 1.0;
        m.ringMesh.scale.set(pulse, 1, pulse);
        m.gemMesh.rotation.y = elapsed * 1.4 + i;
        m.gemMesh.position.y = 5.4 + Math.sin(elapsed * 2.2 + i) * 0.48;
      }
    }

    const activeStop = ITINERARY_STOPS[activeIndex];
    const distActive = curPos ? Math.hypot(activeStop.x - curPos.x, activeStop.z - curPos.z) : 999;

    // Overhead 3D Golden GPS Compass Arrow above player/car
    if (showMarkers && started && !autopilotActive && !modalOpen && distActive > 11.5 && curPos) {
      gpsGroup.visible = true;
      gpsGroup.position.set(
        curPos.x,
        curPos.y + (inCar ? 2.85 : 2.35) + Math.sin(elapsed * 3.2) * 0.08,
        curPos.z
      );
      gpsGroup.rotation.y = Math.atan2(activeStop.x - curPos.x, activeStop.z - curPos.z);
    } else {
      gpsGroup.visible = false;
    }

    if (started && curPos) {
      updateQuestHudUI(curPos, heading);
    }

    // Drive-in checkpoint detection (only while free-driving/walking with quest active)
    if (started && questActive && !autopilotActive && !modalOpen && !cleanMode && curPos) {
      // Clear cooldown once player drives >16m away from last triggered stop
      if (lastTriggerCoolId) {
        const lastSt = ITINERARY_STOPS.find((s) => s.id === lastTriggerCoolId);
        if (lastSt && Math.hypot(lastSt.x - curPos.x, lastSt.z - curPos.z) > 16.0) {
          lastTriggerCoolId = null;
        }
      }
      // Check active target first (<10.5m), then any unvisited stop (<9.0m)
      if (distActive < 10.5 && lastTriggerCoolId !== activeStop.id) {
        triggerStopArrival(activeIndex, { fromAutopilot: false });
      } else {
        for (let i = 0; i < ITINERARY_STOPS.length; i++) {
          const st = ITINERARY_STOPS[i];
          if (visitedIds.has(st.id) || lastTriggerCoolId === st.id) continue;
          if (Math.hypot(st.x - curPos.x, st.z - curPos.z) < 9.0) {
            triggerStopArrival(i, { fromAutopilot: false });
            break;
          }
        }
      }
    }

    // Hands-Free Autopilot Camera Flight
    if (autopilotActive && started) {
      const st = ITINERARY_STOPS[activeIndex];
      if (!autopilotPaused) autopilotTimer += dt;
      if (autopilotPhase === 'fly') {
        const flyDur = 4.0;
        const t = Math.min(1, autopilotTimer / flyDur);
        const smooth = t * t * (3 - 2 * t);
        camera.position.lerpVectors(autopilotFrom, autopilotTo, smooth);
        // Gentle scenic crane arc over rooftops during long hops
        const hopDist = autopilotFrom.distanceTo(autopilotTo);
        camera.position.y += Math.sin(smooth * Math.PI) * Math.min(26.0, hopDist * 0.08);
        tmpCamLook.lerpVectors(autopilotLookFrom, autopilotLookTo, smooth);
        camera.lookAt(tmpCamLook);
        if (autoBarEl) autoBarEl.style.width = `${Math.round(smooth * 100)}%`;

        if (t >= 1) {
          autopilotPhase = 'dwell';
          autopilotTimer = 0;
          if (autoLabelEl) autoLabelEl.textContent = `📍 Zastávka ${st.num}/8: ${st.shortTitle} (prehliadka)`;
          triggerStopArrival(activeIndex, { fromAutopilot: true });
        }
      } else if (autopilotPhase === 'dwell') {
        const dwellDur = 6.5;
        const t = Math.min(1, autopilotTimer / dwellDur);
        // Gentle orbital showcase pan around the building
        const ang = Math.sin(t * Math.PI * 2) * 0.14;
        const baseDx = st.camDx || -14;
        const baseDz = st.camDz || 12;
        const cosA = Math.cos(ang), sinA = Math.sin(ang);
        const cx = st.x + baseDx * cosA - baseDz * sinA;
        const cz = st.z + baseDx * sinA + baseDz * cosA;
        camera.position.set(cx, dem.surfaceAt(cx, cz) + 4.2, cz);
        camera.lookAt(st.lookX, dem.surfaceAt(st.lookX, st.lookZ) + st.lookY, st.lookZ);
        if (autoBarEl) autoBarEl.style.width = `${Math.round((1 - t) * 100)}%`;

        if (t >= 1) {
          beginFlyToStop((activeIndex + 1) % ITINERARY_STOPS.length);
        }
      }
    }
  }

  return {
    stops: ITINERARY_STOPS,
    update,
    setModalOpen,
    isModalOpen: () => modalOpen,
    openModal: (tab = 'route') => setModalOpen(true, tab),
    closeModal: () => setModalOpen(false),
    switchTab,
    goToStop,
    advanceToNextStop,
    triggerStopArrival,
    hideStopPopup,
    startAutopilot,
    stopAutopilot,
    isAutopilotActive: () => autopilotActive,
    setQuestActive: (flag) => {
      questActive = !!flag;
      saveProgress();
      questCardEl?.classList.toggle('hidden', !questActive);
    },
    isQuestActive: () => questActive,
    setCleanMode: (flag) => {
      cleanMode = !!flag;
      rootGroup.visible = !cleanMode && questActive;
      if (cleanMode) gpsGroup.visible = false;
    },
    getState: () => ({
      visitedIds: Array.from(visitedIds),
      visitedCount: visitedIds.size,
      totalStops: ITINERARY_STOPS.length,
      xp: getXp(),
      rank: getRankTitle(),
      activeIndex,
      activeStopId: ITINERARY_STOPS[activeIndex].id,
      autopilotActive,
      autopilotPhase,
      modalOpen,
      activeTab,
      popupVisible: !stopPopupEl?.classList.contains('hidden'),
    }),
  };
}

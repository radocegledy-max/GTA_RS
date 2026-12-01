// ==================== RIMAVSKÁ SOBOTA REAL WGS-84 CITY DATA ====================
// Origin (0, 0) = Hlavné námestie, Rimavská Sobota: 48.3827° N, 20.0222° E (208 m n. m.)
// Coordinate convention (WebGL Y-up right-handed):
//   +X = East (meters), -X = West
//   +Z = South (meters), -Z = North
//   +Y = Elevation above 208 m n. m. (DMR 5.0 terrain model)

const RS_ORIGIN = {
  lat: 48.3827,
  lon: 20.0222,
  baseElev: 208.0,
  metersPerDegLat: 111320.0,
  metersPerDegLon: 111320.0 * Math.cos((48.3827 * Math.PI) / 180),
};

function worldToLatLon(x, z) {
  return {
    lat: RS_ORIGIN.lat - z / RS_ORIGIN.metersPerDegLat,
    lon: RS_ORIGIN.lon + x / RS_ORIGIN.metersPerDegLon,
  };
}

function latLonToWorld(lat, lon) {
  return {
    x: (lon - RS_ORIGIN.lon) * RS_ORIGIN.metersPerDegLon,
    z: -(lat - RS_ORIGIN.lat) * RS_ORIGIN.metersPerDegLat,
  };
}

// DMR 5.0 inspired gentle terrain elevation model for Rimavská kotlina
function getTerrainY(x, z) {
  // Chrenovisko & Pokoradzká rise to the NE (x > 250, z < -350)
  const hillNE =
    Math.max(0, (x - 180) / 850) * Math.max(0, (-z - 250) / 850) * 26.0;
  // Gentle hills west of Sobôtka / Dúžava
  const hillW = Math.max(0, (-x - 950) / 700) * 10.5;
  // Subtle natural valley undulations outside center
  const distFromCenter = Math.hypot(x, z);
  const valleyRoll =
    distFromCenter > 260
      ? (Math.sin(x * 0.0028) * Math.cos(z * 0.0024) + 0.4) *
        Math.min(1, (distFromCenter - 260) / 500) *
        2.2
      : 0;
  // Flat basin around Hlavné námestie & Kurinec water
  const kurinecDist = Math.hypot(x - 100, z - 1220);
  const kurinecFlat = kurinecDist < 340 ? Math.max(0, (340 - kurinecDist) / 340) : 0;
  return (hillNE + hillW + valleyRoll) * (1 - kurinecFlat * 0.92);
}

function getElevationMeters(x, z) {
  return Math.round(RS_ORIGIN.baseElev + getTerrainY(x, z));
}

// ==================== DISTRICTS (MESTSKÉ ČASTI A SÍDLISKÁ) ====================
const RS_DISTRICTS = [
  { id: 'centrum', name: 'Hlavné námestie', sub: 'Historické centrum • Rimavská Sobota', x: 0, z: 0, r: 175 },
  { id: 'daxnera', name: 'Námestie Š. M. Daxnera', sub: 'Gemersko-malohontské múzeum', x: 185, z: 165, r: 145 },
  { id: 'zahrada', name: 'Mestská záhrada', sub: 'Park & Nábrežie Rimavy', x: -315, z: -70, r: 155 },
  { id: 'zapad', name: 'Sídlisko Západ', sub: 'Novomeského • Hostinského • Dobšinského', x: -690, z: 45, r: 320 },
  { id: 'rimava', name: 'Sídlisko Rimava', sub: 'Malohontská • Športová • Zimný štadión', x: -165, z: -470, r: 280 },
  { id: 'stanica', name: 'Železničná & AS Stanica', sub: 'Staničná • Cukrovarská', x: 310, z: -420, r: 210 },
  { id: 'nemocnica', name: 'Nemocnica RS', sub: 'Šrobárova • Zdravotnícka zóna', x: 460, z: -120, r: 180 },
  { id: 'roznavska', name: 'Sídlisko Rožňavská', sub: 'Obchodná zóna • Kruháč Rožňavská', x: 760, z: 40, r: 290 },
  { id: 'chrenovisko', name: 'Chrenovisko & Pokoradzká', sub: 'Hvezdáreň • Slnečná • Vinice', x: 650, z: -760, r: 340 },
  { id: 'sobotka', name: 'Sobôtka — I/16', sub: 'Kruhový objazd • Benzinol & Autoservis', x: -940, z: -560, r: 290 },
  { id: 'tomasova', name: 'Tomašová', sub: 'Tomašovský kaštieľ • Rodinné domy', x: -670, z: 610, r: 300 },
  { id: 'duzava', name: 'Dúžavská cesta', sub: 'Južný obchvat • Smer Dúžava', x: -850, z: 1020, r: 260 },
  { id: 'kurinec', name: 'Kurinec — Zelená voda', sub: 'Vodná nádrž • Termálne bazény • Pláž', x: 100, z: 1220, r: 380 },
];

function getDistrictAt(x, z) {
  let best = RS_DISTRICTS[0];
  let bestScore = Infinity;
  for (const d of RS_DISTRICTS) {
    const dist = Math.hypot(x - d.x, z - d.z);
    const norm = dist / d.r;
    if (norm < bestScore) {
      bestScore = norm;
      best = d;
    }
  }
  return best;
}

// ==================== RIVER RIMAVA & KURINEC LAKE ====================
const RIMAVA_PATH = [
  [-320, -1120],
  [-310, -820],
  [-290, -560],
  [-275, -310],
  [-255, -80],
  [-245, 160],
  [-210, 420],
  [-150, 680],
  [-85, 920],
  [-15, 1180],
  [90, 1480],
];

const KURINEC_LAKE = {
  cx: 135,
  cz: 1265,
  rx: 215,
  rz: 145,
};

// ==================== REAL STREET NETWORK (OSM + ZBGIS) ====================
// Each road: { name, width, pts: [[x,z], ...], type: 'arterial'|'main'|'local'|'highway', lamps?: true }
const RS_ROADS = [
  // Center Ring around Hlavné námestie
  { name: 'Hlavné námestie (sever)', width: 11, type: 'main', lamps: true, pts: [[-100, -105], [100, -105]] },
  { name: 'Hlavné námestie (juh)', width: 11, type: 'main', lamps: true, pts: [[-100, 105], [100, 105]] },
  { name: 'Jánošíkova ulica', width: 12, type: 'main', lamps: true, pts: [[-100, -680], [-100, -105], [-100, 105], [-100, 310]] },
  { name: 'Daxnerova ulica', width: 12, type: 'main', lamps: true, pts: [[100, -520], [100, -105], [100, 105], [100, 310], [220, 440]] },

  // Major East-West Corridors
  { name: 'Hviezdoslavova → Sídlisko Západ', width: 13, type: 'arterial', lamps: true, pts: [[-1020, 0], [-720, 0], [-420, 0], [-255, 0], [-100, 0]] },
  { name: 'Bélu Bartóka → Rožňavská', width: 14, type: 'arterial', lamps: true, pts: [[100, 0], [380, 0], [680, 0], [1080, 0]] },
  { name: 'Šrobárova / Povstania', width: 13, type: 'arterial', lamps: true, pts: [[-980, 260], [-650, 260], [-360, 260], [-100, 260], [100, 260], [380, 260], [680, 260], [980, 260]] },
  { name: 'Cukrovarská / I/16 (Košická cesta)', width: 16, type: 'highway', lamps: true, pts: [[-1280, -560], [-940, -560], [-560, -450], [-290, -340], [-100, -280], [260, -280], [560, -280], [940, -220], [1220, -120]] },
  { name: 'Malohontská ulica', width: 13, type: 'arterial', lamps: true, pts: [[-100, -280], [-100, -620], [-220, -880], [-380, -1080]] },

  // Sídlisko Západ Streets
  { name: 'L. Novomeského', width: 11, type: 'main', lamps: true, pts: [[-720, -260], [-720, 0], [-720, 260], [-720, 560]] },
  { name: 'P. Hostinského', width: 10, type: 'local', lamps: true, pts: [[-540, -240], [-540, 0], [-540, 260], [-540, 520]] },
  { name: 'P. Dobšinského', width: 10, type: 'local', lamps: true, pts: [[-900, -240], [-900, 0], [-900, 260], [-900, 560]] },
  { name: 'Česká / M. R. Štefánika', width: 10, type: 'local', lamps: true, pts: [[-900, -220], [-720, -220], [-540, -220], [-360, -220]] },

  // Sobôtka Connector
  { name: 'Sobôtka → Západ', width: 13, type: 'arterial', lamps: true, pts: [[-940, -560], [-900, -220]] },
  { name: 'I/16 Severozápad (smer Lučenec)', width: 16, type: 'highway', lamps: false, pts: [[-940, -560], [-1150, -960]] },

  // Tomašová & Dúžavská
  { name: 'Tomašovská ulica', width: 12, type: 'main', lamps: true, pts: [[-900, 560], [-720, 560], [-540, 560], [-220, 560], [20, 560]] },
  { name: 'Dúžavská cesta', width: 12, type: 'arterial', lamps: true, pts: [[-720, 560], [-780, 920], [-920, 1220]] },
  { name: 'Ulica k Tomašovskému kaštieľu', width: 10, type: 'local', lamps: true, pts: [[-540, 560], [-540, 820], [-760, 820]] },

  // Kurinec Scenic Road
  { name: 'Kurinecká cesta', width: 12, type: 'arterial', lamps: true, pts: [[20, 260], [20, 560], [-20, 840], [-80, 1080], [-120, 1280], [80, 1460], [340, 1380]] },
  { name: 'Nábrežie Kurinec — Zelená voda', width: 10, type: 'local', lamps: true, pts: [[-80, 1080], [120, 1060], [340, 1140], [380, 1310], [340, 1380]] },

  // Station, Hospital, Rožňavská, Chrenovisko
  { name: 'Staničná ulica', width: 12, type: 'main', lamps: true, pts: [[260, -560], [260, -280], [260, 0], [260, 260]] },
  { name: 'Nemocničná / K. Mikszátha', width: 11, type: 'main', lamps: true, pts: [[480, -280], [480, 0], [480, 260]] },
  { name: 'Košická / Rožňavská okružná', width: 13, type: 'arterial', lamps: true, pts: [[760, -250], [760, 0], [760, 260], [760, 520]] },
  { name: 'Pokoradzká → Chrenovisko', width: 11, type: 'main', lamps: true, pts: [[260, -560], [480, -680], [720, -820], [920, -980]] },
  { name: 'Na Chrenovisku / Slnečná', width: 10, type: 'local', lamps: true, pts: [[480, -280], [560, -540], [760, -640], [920, -540]] },
  { name: 'Športová ulica (Štadióny)', width: 11, type: 'main', lamps: true, pts: [[-100, -500], [-360, -500], [-520, -450]] },
];

// Roundabouts (Kruhové objazdy)
const RS_ROUNDABOUTS = [
  { name: 'Kruhový objazd Sobôtka (I/16)', x: -940, z: -560, outerR: 34, innerR: 15 },
  { name: 'Kruhový objazd Rožňavská (OC)', x: 760, z: 0, outerR: 28, innerR: 12 },
];

// Railway Line (Železnica Rimavská Sobota)
const RS_RAILWAY = [
  [1250, -590],
  [780, -560],
  [360, -545],
  [180, -545],
  [-80, -570],
  [-240, -680],
  [-380, -980],
];

// ==================== PROJEKTOVÉ DOKUMENTÁCIE — NOVÉ CYKLOTRASY (2024–2026) ====================
const RS_CYCLEWAYS = [
  {
    name: 'Cyklotrasa Rimavská Sobota – Poltár (bývalá železnica)',
    width: 4.2,
    pts: [
      [180, -530],
      [-60, -525],
      [-285, -480], // Pororoštový cyklomost cez Rimavu!
      [-520, -410],
      [-760, -340],
      [-1040, -310],
      [-1280, -290],
    ],
  },
  {
    name: 'Cyklotrasa Rimavská Sobota – Kurinec',
    width: 3.8,
    pts: [
      [-295, -140],
      [-278, 120],
      [-238, 410],
      [-175, 680],
      [-115, 930],
      [-70, 1105],
      [60, 1110],
    ],
  },
  {
    name: 'Mestský cyklochodník — Nábrežie Rimavy',
    width: 3.5,
    pts: [
      [-295, -760],
      [-295, -480],
      [-295, -140],
    ],
  },
];

// ==================== 3D BRIDGES OVER RIMAVA ====================
const RS_BRIDGES = [
  { name: 'Cyklomost s pororoštom (RS–Poltár)', x: -285, z: -480, len: 46, wid: 6.5, angle: 0.16, style: 'truss' },
  { name: 'Most Cukrovarská / I/16', x: -280, z: -335, len: 48, wid: 18, angle: 0.25, style: 'road' },
  { name: 'Most pri Mestskej záhrade (Hviezdoslavova)', x: -255, z: 0, len: 44, wid: 15, angle: 0.0, style: 'road' },
  { name: 'Šrobárov most', x: -232, z: 260, len: 46, wid: 15, angle: 0.0, style: 'road' },
  { name: 'Tomašovský most', x: -182, z: 560, len: 46, wid: 14, angle: 0.0, style: 'road' },
];

// ==================== LANDMARKS & TELEPORT POINTS ====================
const RS_TELEPORTS = [
  { name: 'Hlavné námestie', sub: 'Kostol sv. Jána Krstiteľa & Čierny orol', x: -14, z: 52, heading: Math.PI + 0.2 },
  { name: 'Sídlisko Západ', sub: 'L. Novomeského & paneláky', x: -720, z: 18, heading: 0 },
  { name: 'Kruhový objazd Sobôtka', sub: 'I/16 • Benzinol & Autoservis', x: -890, z: -560, heading: -Math.PI * 0.5 },
  { name: 'Kurinec — Zelená voda', sub: 'Pláž, mólo & termálne bazény', x: -75, z: 1085, heading: Math.PI * 0.5 },
  { name: 'Mestská záhrada & Cyklomost', sub: 'Rieka Rimava & RS–Poltár', x: -210, z: 0, heading: -Math.PI * 0.5 },
  { name: 'Sídlisko Rimava & Zimný štadión', sub: 'Malohontská & Športová', x: -100, z: -460, heading: 0 },
  { name: 'Železničná & AS Stanica', sub: 'Staničná & Cukrovarská', x: 260, z: -460, heading: Math.PI },
  { name: 'Nemocnica & Rožňavská OC', sub: 'Šrobárova & Kruháč Rožňavská', x: 560, z: 0, heading: Math.PI * 0.5 },
  { name: 'Chrenovisko & Hvezdáreň', sub: 'Výhľad z kopca (DMR 5.0)', x: 640, z: -760, heading: -Math.PI * 0.7 },
  { name: 'Tomašová — Kaštieľ', sub: 'Tomašovská & Dúžavská', x: -640, z: 560, heading: Math.PI * 0.5 },
];

// ==================== 3D BUILDINGS GENERATOR (ALL BUILDINGS IN 3D) ====================
// Building types:
//   'church'      -> Baroque church with tall stepped clock tower & spire (Kostol sv. Jána Krstiteľa, Reformovaný, Evanjelický)
//   'historic'    -> Pitched terracotta hip roof + pastel historic plaster facade + parapet
//   'panelak'     -> 6-8 story prefab concrete/renovated apartment block + rooftop elevator room + parapet
//   'civic'       -> Modern/neoclassical civic landmark (Dom kultúry, Múzeum, Nemocnica, Radnica)
//   'arena'       -> Arched ice arena roof (Zimný štadión)
//   'retail'      -> Large commercial hall (Kaufland / Tesco / OC)
//   'station'     -> Railway station + platform canopy
//   'house'       -> Family house with pitched gable/hip roof (Tomašová, Chrenovisko, Kurinec)
//   'observatory' -> Domed astronomy observatory (Hvezdáreň RS)
//   'gas_station' -> Benzinol canopy + shop

function buildCityBuildings() {
  const b = [];
  const rand = seededRand(97901); // Postal code of Rimavská Sobota!

  const add = (x, z, w, d, h, type, opts = {}) => {
    b.push({
      x,
      z,
      w,
      d,
      h,
      type,
      rot: opts.rot || 0,
      tile: opts.tile,
      roofTile: opts.roofTile,
      tint: opts.tint || [1, 1, 1],
      label: opts.label || '',
      neon: opts.neon || null,
    });
  };

  // --- 1. ICONIC LANDMARKS OF RIMAVSKÁ SOBOTA ---
  // Kostol sv. Jána Krstiteľa (center-north of Hlavné námestie!)
  add(0, -18, 22, 42, 16, 'church', {
    tile: 4, roofTile: 9, tint: [1.0, 0.97, 0.9], label: 'Kostol sv. Jána Krstiteľa',
  });
  // Hotel Čierny orol (East side of Hlavné námestie)
  add(64, -22, 24, 48, 15, 'historic', {
    tile: 0, roofTile: 8, tint: [1.02, 0.96, 0.85], label: 'Hotel Čierny orol', neon: '#f5b942',
  });
  // Radnica / Mestský úrad (South-East of Hlavné námestie)
  add(64, 48, 26, 36, 14, 'civic', {
    tile: 0, roofTile: 8, tint: [0.98, 0.95, 0.88], label: 'Radnica RS',
  });
  // Reformovaný kostol (West-South of Hlavné námestie)
  add(-64, 42, 18, 30, 14, 'church', {
    tile: 4, roofTile: 9, tint: [0.96, 0.94, 0.92], label: 'Reformovaný kostol',
  });
  // Evanjelický kostol (North-East edge of center)
  add(66, -155, 18, 28, 13, 'church', {
    tile: 4, roofTile: 9, tint: [0.95, 0.92, 0.88], label: 'Evanjelický kostol',
  });

  // Historic Townhouses framing all 4 sides of Hlavné námestie
  const squareHouses = [
    // North edge
    [-68, -76, 26, 20, 11.5, 0], [-36, -76, 24, 20, 10.5, 1], [36, -76, 24, 20, 11.5, 0], [68, -76, 24, 20, 12.0, 1],
    // West edge
    [-68, -38, 20, 34, 11.5, 1], [-68, -2, 20, 30, 10.5, 0],
    // South edge
    [-36, 76, 26, 20, 11.0, 0], [0, 76, 28, 20, 12.5, 1], [34, 76, 24, 20, 11.0, 0],
    // Outer historic ring around Jánošíkova / Daxnerova / Povstania / Hatvaniho
    [-136, -65, 24, 34, 11, 1], [-136, 55, 24, 34, 11.5, 0],
    [-136, 155, 26, 34, 12, 1], [142, -62, 24, 38, 11.5, 0],
    [142, 50, 26, 36, 11.5, 1], [-30, -152, 34, 22, 11, 0],
    [16, -152, 30, 22, 11.5, 1], [-40, 156, 32, 22, 11, 1],
    [22, 156, 34, 22, 12, 0], [-145, -160, 28, 26, 11, 0],
  ];
  for (const [hx, hz, hw, hd, hh, ht] of squareHouses) {
    const tShift = 0.92 + rand() * 0.14;
    add(hx, hz, hw, hd, hh, 'historic', {
      tile: ht, roofTile: 8, tint: [tShift, tShift * 0.98, tShift * 0.95],
    });
  }

  // Gemersko-malohontské múzeum (Námestie Š. M. Daxnera — iconic historic courtyard palace!)
  add(185, 165, 52, 34, 14, 'civic', {
    tile: 0, roofTile: 8, tint: [1.0, 0.95, 0.82], label: 'Gemersko-malohontské múzeum', neon: '#f5b942',
  });
  add(185, 212, 38, 20, 10.5, 'historic', { tile: 1, roofTile: 8 });

  // Dom kultúry & Župný dom (SW of Center)
  add(-165, 198, 48, 34, 14.5, 'civic', {
    tile: 5, roofTile: 10, tint: [0.95, 0.96, 0.98], label: 'Dom kultúry RS', neon: '#2dd4bf',
  });
  add(-175, -185, 38, 28, 13, 'historic', {
    tile: 0, roofTile: 8, tint: [0.98, 0.92, 0.82], label: 'Župný dom',
  });

  // --- 2. ZIMNÝ ŠTADIÓN & ŠPORTOVÝ AREÁL (North-West along Športová / Malohontská) ---
  add(-395, -575, 74, 42, 14, 'arena', {
    tile: 5, roofTile: 9, tint: [0.92, 0.96, 1.0], label: 'Zimný štadión RS', neon: '#38bdf8',
  });
  // Football stadium grandstand
  add(-475, -360, 18, 86, 10, 'civic', {
    tile: 5, roofTile: 10, tint: [0.9, 0.94, 0.98], label: 'Futbalový štadión RS',
  });

  // --- 3. ŽELEZNIČNÁ & AUTOBUSOVÁ STANICA ---
  add(315, -500, 62, 22, 11.5, 'station', {
    tile: 7, roofTile: 8, tint: [0.98, 0.95, 0.88], label: 'Železničná stanica RS', neon: '#f5b942',
  });
  add(345, -365, 48, 20, 9.5, 'civic', {
    tile: 5, roofTile: 10, tint: [0.92, 0.95, 0.98], label: 'Autobusová stanica',
  });

  // --- 4. NEMOCNICA RIMAVSKÁ SOBOTA ---
  add(410, -145, 58, 24, 19, 'civic', {
    tile: 5, roofTile: 10, tint: [0.98, 1.0, 1.0], label: 'Nemocnica Rimavská Sobota', neon: '#ff453a',
  });
  add(410, -90, 26, 46, 15, 'civic', { tile: 5, roofTile: 10, tint: [0.96, 0.99, 1.0] });
  add(548, -145, 42, 22, 14, 'civic', { tile: 5, roofTile: 10, tint: [0.96, 0.98, 1.0] });

  // --- 5. OBCHODNÁ ZÓNA ROŽŇAVSKÁ (Kaufland / Tesco / OC) ---
  add(635, -135, 76, 46, 9.5, 'retail', {
    tile: 7, roofTile: 10, tint: [1.0, 0.96, 0.94], label: 'OC Kaufland / Retail RS', neon: '#ff6b4a',
  });
  add(910, -110, 82, 48, 9.5, 'retail', {
    tile: 7, roofTile: 10, tint: [0.94, 0.97, 1.0], label: 'Hypermarket Tesco / OC', neon: '#38bdf8',
  });
  add(890, 120, 68, 38, 9.0, 'retail', {
    tile: 7, roofTile: 10, tint: [0.98, 0.96, 0.92], label: 'Obchodné centrum Rožňavská',
  });

  // --- 6. SÍDLISKO ZÁPAD (Dense 6-8 story Paneláky along Novomeského, Hostinského, Dobšinského!) ---
  const zapadTints = [
    [1.0, 0.96, 0.86],
    [0.98, 0.88, 0.82],
    [0.9, 0.96, 0.92],
    [0.92, 0.94, 0.98],
    [1.0, 0.93, 0.8],
  ];
  const zapadBlocks = [
    // Between Hostinského (-540) and Novomeského (-720), north & south of Hviezdoslavova (0)
    [-630, -145, 58, 18, 25], [-630, -72, 58, 18, 22],
    [-630, 72, 62, 18, 26], [-630, 148, 56, 18, 23],
    [-630, 345, 58, 18, 24], [-630, 425, 56, 18, 22],
    // Between Novomeského (-720) and Dobšinského (-900)
    [-810, -145, 62, 18, 27], [-810, -72, 58, 18, 23],
    [-810, 72, 62, 18, 26], [-810, 152, 62, 18, 24],
    [-810, 345, 60, 18, 25], [-810, 430, 58, 18, 22],
    // West of Dobšinského (-900)
    [-980, -135, 18, 58, 24], [-980, 95, 18, 62, 26], [-980, 185, 52, 18, 22],
    // East of Hostinského (-540) near park edge (ZÁBOJ)
    [-455, -145, 48, 18, 22], [-455, 78, 18, 54, 24], [-455, 175, 46, 18, 21],
    [-455, 355, 50, 18, 23],
    // North of Česká (-220)
    [-630, -290, 54, 18, 24], [-810, -290, 56, 18, 25],
  ];
  zapadBlocks.forEach(([px, pz, pw, pd, ph], i) => {
    add(px, pz, pw, pd, ph, 'panelak', {
      tile: i % 3 === 0 ? 3 : 2,
      roofTile: 10,
      tint: zapadTints[i % zapadTints.length],
    });
  });

  // --- 7. SÍDLISKO RIMAVA & MALOHONTSKÁ (North of Center!) ---
  const rimavaBlocks = [
    [-195, -395, 54, 18, 25], [-195, -455, 52, 18, 23],
    [-25, -370, 54, 18, 26], [-25, -445, 54, 18, 24],
    [15, -565, 58, 18, 26], [-25, -650, 54, 18, 23],
    [-190, -645, 52, 18, 24], [-190, -735, 54, 18, 25],
    [-40, -750, 58, 18, 26], [175, -395, 48, 18, 23],
    [175, -460, 48, 18, 22],
  ];
  rimavaBlocks.forEach(([px, pz, pw, pd, ph], i) => {
    add(px, pz, pw, pd, ph, 'panelak', {
      tile: i % 2 === 0 ? 3 : 2,
      roofTile: 10,
      tint: zapadTints[(i + 2) % zapadTints.length],
    });
  });

  // --- 8. SÍDLISKO ROŽŇAVSKÁ (East of Center!) ---
  const rozBlocks = [
    [605, 85, 58, 18, 26], [605, 165, 58, 18, 24],
    [605, 345, 56, 18, 25], [605, 425, 56, 18, 22],
    [855, 345, 58, 18, 25], [855, 430, 54, 18, 23],
    [350, 115, 48, 18, 20], [350, 185, 48, 18, 19],
    [350, 355, 52, 18, 21],
  ];
  rozBlocks.forEach(([px, pz, pw, pd, ph], i) => {
    add(px, pz, pw, pd, ph, 'panelak', {
      tile: 3,
      roofTile: 10,
      tint: zapadTints[(i + 1) % zapadTints.length],
    });
  });

  // --- 9. SOBÔTKA (Kruhový objazd I/16 — Benzinol Autoservis & Industrial Park) ---
  add(-855, -620, 28, 18, 7.5, 'gas_station', {
    tile: 7, roofTile: 10, tint: [1.0, 0.96, 0.9], label: 'Benzinol & Autoservis Sobôtka', neon: '#f5b942',
  });
  add(-1045, -645, 56, 32, 10, 'retail', { tile: 7, roofTile: 10, tint: [0.88, 0.9, 0.94] });
  add(-1065, -475, 62, 34, 10.5, 'retail', { tile: 7, roofTile: 10, tint: [0.92, 0.9, 0.86] });
  add(-760, -645, 52, 26, 9.5, 'retail', { tile: 7, roofTile: 10, tint: [0.9, 0.93, 0.96] });

  // --- 10. TOMAŠOVÁ (Kaštieľ + Rodinné domy) ---
  add(-625, 680, 38, 26, 13.5, 'historic', {
    tile: 0, roofTile: 8, tint: [1.0, 0.95, 0.82], label: 'Tomašovský kaštieľ',
  });
  for (let gx = -940; gx <= -360; gx += 54) {
    for (let gz = 625; gz <= 910; gz += 56) {
      // Keep roads clear
      if (Math.abs(gx - -720) < 26 || Math.abs(gx - -540) < 26 || Math.abs(gz - 820) < 24) continue;
      if (Math.hypot(gx - -625, gz - 680) < 52) continue;
      if (rand() < 0.22) continue;
      const w = 13 + rand() * 6;
      const d = 11 + rand() * 5;
      const h = 6.2 + rand() * 2.8;
      add(gx + (rand() - 0.5) * 10, gz + (rand() - 0.5) * 10, w, d, h, 'house', {
        tile: 6,
        roofTile: rand() > 0.25 ? 8 : 9,
        tint: [0.94 + rand() * 0.1, 0.9 + rand() * 0.1, 0.86 + rand() * 0.1],
      });
    }
  }

  // --- 11. CHRENOVISKO & POKORADZKÁ (Hillside Villas + Hvezdáreň RS) ---
  add(765, -885, 22, 22, 10, 'observatory', {
    tile: 5, roofTile: 23, tint: [0.98, 0.99, 1.0], label: 'Hvezdáreň Rimavská Sobota', neon: '#38bdf8',
  });
  for (let gx = 360; gx <= 960; gx += 62) {
    for (let gz = -960; gz <= -460; gz += 62) {
      if (Math.hypot(gx - 765, gz - -885) < 50) continue;
      // Keep Pokoradzká & Slnečná roads clear
      if (Math.abs(gz - (-560 - (gx - 260) * 0.55)) < 38) continue;
      if (Math.abs(gz - -580) < 34 && gx > 480) continue;
      if (rand() < 0.28) continue;
      add(gx + (rand() - 0.5) * 14, gz + (rand() - 0.5) * 14, 14 + rand() * 5, 12 + rand() * 5, 6.5 + rand() * 3.0, 'house', {
        tile: 6,
        roofTile: rand() > 0.3 ? 8 : 9,
        tint: [0.95 + rand() * 0.08, 0.92 + rand() * 0.08, 0.88 + rand() * 0.08],
      });
    }
  }

  // --- 12. KURINEC — ZELENÁ VODA (Chalets, Pool House, Piers) ---
  add(28, 1020, 32, 18, 7.5, 'civic', {
    tile: 5, roofTile: 8, tint: [0.95, 0.99, 1.0], label: 'Kurinec — Termálne bazény', neon: '#2dd4bf',
  });
  const kurinecChalets = [
    [-160, 1140], [-175, 1200], [-170, 1265], [-155, 1330],
    [150, 1015], [210, 1025], [275, 1045], [345, 1085],
    [415, 1170], [425, 1245], [415, 1320],
  ];
  for (const [cx, cz] of kurinecChalets) {
    add(cx, cz, 12 + rand() * 4, 10 + rand() * 4, 5.5 + rand() * 2, 'house', {
      tile: 6, roofTile: 8, tint: [0.98, 0.93, 0.82],
    });
  }

  // --- 13. INFILL HOUSES ALONG KURINECKÁ & SOUTH CENTER ---
  for (let gz = 340; gz <= 860; gz += 58) {
    add(82, gz, 16, 13, 7.5, 'house', { tile: 6, roofTile: 8 });
    add(142, gz + 18, 15, 13, 7.0, 'house', { tile: 6, roofTile: 8 });
  }

  return b;
}

// ==================== 3D TREES & PARKS ====================
function buildCityTrees() {
  const trees = [];
  const rand = seededRand(48382);

  // Mestská záhrada (lush dense park west of Rimava!)
  for (let i = 0; i < 62; i++) {
    const x = -395 + rand() * 115;
    const z = -190 + rand() * 170;
    if (Math.abs(z) < 18) continue;
    trees.push({ x, z, scale: 0.9 + rand() * 0.65, pine: false });
  }
  // Hlavné námestie park trees
  const squareTrees = [
    [-34, -46], [34, -46], [-34, 46], [34, 46], [-36, 8], [36, 8],
    [-22, 34], [22, 34],
  ];
  for (const [tx, tz] of squareTrees) {
    trees.push({ x: tx, z: tz, scale: 0.85, pine: false });
  }
  // Along Rieka Rimava embankments
  for (let i = 0; i < RIMAVA_PATH.length - 1; i++) {
    const [x1, z1] = RIMAVA_PATH[i];
    const [x2, z2] = RIMAVA_PATH[i + 1];
    for (let t = 0.15; t < 1; t += 0.25) {
      const rx = x1 + (x2 - x1) * t;
      const rz = z1 + (z2 - z1) * t;
      if (Math.abs(rz) < 22 || Math.abs(rz - 260) < 22 || Math.abs(rz - 560) < 22 || Math.abs(rz + 335) < 26) continue;
      trees.push({ x: rx - 28 - rand() * 14, z: rz, scale: 0.9 + rand() * 0.5, pine: false });
      trees.push({ x: rx + 28 + rand() * 14, z: rz, scale: 0.9 + rand() * 0.5, pine: false });
    }
  }
  // Kurinec pine forest surrounding the lake
  for (let i = 0; i < 65; i++) {
    const ang = rand() * Math.PI * 2;
    const dist = 245 + rand() * 165;
    const x = KURINEC_LAKE.cx + Math.cos(ang) * dist;
    const z = KURINEC_LAKE.cz + Math.sin(ang) * dist * 0.78;
    if (Math.abs(x - -80) < 35 && z < 1160) continue;
    trees.push({ x, z, scale: 1.0 + rand() * 0.6, pine: true });
  }
  // Courtyard trees on Sídlisko Západ & Rimava & Chrenovisko
  for (let i = 0; i < 48; i++) {
    const x = -880 + rand() * 440;
    const z = -200 + rand() * 420;
    if (Math.abs(z) < 20 || Math.abs(z - 260) < 20) continue;
    if (Math.abs(x + 720) < 22 || Math.abs(x + 540) < 22) continue;
    trees.push({ x, z, scale: 0.78 + rand() * 0.45, pine: false });
  }
  return trees;
}

// ==================== VEHICLE SPECIFICATIONS (4 ICONIC CLASSICS) ====================
const VEHICLE_SPECS = [
  {
    id: 'skoda120',
    name: 'Škoda 120 GLS',
    shortName: 'Škoda 120',
    year: 1980,
    plate: 'RS-120GL',
    engine: '1.2 OHV (motor vzadu)',
    color: [0.85, 0.63, 0.16], // Horčicová / okrová žltá
    swatch: '#d9a129',
    length: 4.2,
    width: 1.68,
    height: 1.4,
    maxSpeed: 36, // m/s (~130 km/h arcade feel)
    accel: 19.5,
    brake: 28,
    turnSpeed: 2.65,
    driftGrip: 0.94,
    mass: 1.0,
    pitchBase: 76,
    pitchRange: 145,
    hornFreq: [420, 525],
  },
  {
    id: 'tatra603',
    name: 'Tatra 603',
    shortName: 'Tatra 603',
    year: 1968,
    plate: 'RS-603V8',
    engine: '2.5 V8 vzduchom chladený',
    color: [0.11, 0.12, 0.16], // Ministerská čierna
    swatch: '#1c202a',
    length: 5.05,
    width: 1.92,
    height: 1.52,
    maxSpeed: 44, // ~160 km/h V8 cruiser
    accel: 22.0,
    brake: 26,
    turnSpeed: 2.25,
    driftGrip: 0.92,
    mass: 1.55,
    pitchBase: 48,
    pitchRange: 95,
    hornFreq: [310, 390],
  },
  {
    id: 'taz1203',
    name: 'Škoda TAZ 1203',
    shortName: 'TAZ 1203',
    year: 1982,
    plate: 'RS-1203A',
    engine: '1.4 Trnava Van',
    color: [0.2, 0.45, 0.68], // Klasická modro-biela dodávka
    swatch: '#3373ad',
    length: 4.55,
    width: 1.84,
    height: 1.95,
    maxSpeed: 31, // ~112 km/h
    accel: 15.0,
    brake: 23,
    turnSpeed: 2.1,
    driftGrip: 0.95,
    mass: 1.75,
    pitchBase: 64,
    pitchRange: 105,
    hornFreq: [350, 440],
  },
  {
    id: 'lada1200',
    name: 'Lada 1200 (VAZ 2101)',
    shortName: 'Lada 1200',
    year: 1976,
    plate: 'RS-2101L',
    engine: '1.2 Žiguli (RWD)',
    color: [0.74, 0.16, 0.19], // Rubínová červená
    swatch: '#bd2930',
    length: 4.12,
    width: 1.66,
    height: 1.44,
    maxSpeed: 38, // ~138 km/h
    accel: 20.5,
    brake: 27,
    turnSpeed: 2.75,
    driftGrip: 0.91,
    mass: 1.08,
    pitchBase: 70,
    pitchRange: 135,
    hornFreq: [460, 560],
  },
];

// Nearest named road lookup for HUD
function getNearestStreetName(x, z) {
  let bestName = 'Rimavská Sobota';
  let bestDist = Infinity;
  for (const r of RS_ROADS) {
    for (let i = 0; i < r.pts.length - 1; i++) {
      const [x1, z1] = r.pts[i];
      const [x2, z2] = r.pts[i + 1];
      const dx = x2 - x1;
      const dz = z2 - z1;
      const lenSq = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / lenSq));
      const px = x1 + t * dx;
      const pz = z1 + t * dz;
      const d = Math.hypot(x - px, z - pz);
      if (d < bestDist) {
        bestDist = d;
        bestName = r.name;
      }
    }
  }
  return bestDist < 110 ? bestName : getDistrictAt(x, z).name;
}

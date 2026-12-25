import {prepareRimavaWorks116} from './rimavaWorks116.js';
import {prepareNarcisovaSolar} from './narcisovaSolar.js';
import {prepareNarcisovaWorks} from './narcisovaWorks.js';
import {prepareNarcisova} from './narcisova.js';
import {openSite102} from './openSites102.js';
import {prepare1949} from './dobsinskeho1949.js';
import roofColors90 from '../data/rs-roof-colors90.json' with { type: 'json' };
import suburbs96 from '../data/rs-suburbs96.json' with { type: 'json' };
// Field-verified and SRF1-measured corrections for misclassified buildings
// across the entire city (Štadión, Mestská záhrada, Športová, Povstania, Mikszátha,
// Na Chrenovisku, Tomašová, Včelinec, Dúžavská, Šibeničný vrch, Rožňavská, Sever).

export function prepareFieldFixes90(models) {
  for (const b of models) {
    const sub = suburbs96[String(b.i)];
    if (sub && b.c === 'house' && !b.zbgis && !b.roof46 && !b.cloudRoof90 && !b.airborneRoof && !b.west) {
      const [eave, ridge, rmat, paint] = sub;
      if (eave != null && ridge != null) {
        b.h = eave;
        b.rf = { m: 'hip', e: b.p };
        if (rmat) b.r = rmat;
        b.surveyRidge = ridge;
        b.rise = +(ridge - eave).toFixed(2);
        b.calibrated = false;
        b.estimate = { source: 'bu', h: eave };
        delete b.orthoRoofRgb;
      }
      if (paint && !b.sectionPaint) {
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, paint]));
      }
    }
    const srfRoofCol = roofColors90[String(b.i)];
    if (srfRoofCol && b.rf && b.rf.m !== 'flat') {
      b.r = srfRoofCol;
      delete b.orthoRoofRgb;
    }
    switch (b.i) {
      case 841:
        // Futbalový štadión MŠK Rimavská Sobota — Main South-West Covered Grandstand
        // Verified 1:1 against wm_Rimavská_Sobota_-_Futbalový_štadión.jpg & orthophoto:
        // open tiered tribune with green seats, mint clubhouse base, white steel trusses & red roof.
        b.civicFix90 = true;
        b.c = 'commercial';
        b.h = 8.15;
        b.rf = { m: 'flat' };
        b.w = 'modernPlaster';
        b.r = 'roofTerra';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 8.15 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.series;
        delete b.orthoRoofRgb;
        break;

      case 846:
        // Futbalový štadión MŠK Rimavská Sobota — Long North-East Covered Grandstand (90 m)
        // Verified 1:1 against wm_Rimavská_Sobota_-_Futbalový_štadión.jpg & orthophoto:
        // open tiered concrete stand with green stadium seats, white steel posts & silver canopy roof.
        b.civicFix90 = true;
        b.c = 'commercial';
        b.h = 6.45;
        b.rf = { m: 'flat' };
        b.w = 'modernPlaster';
        b.r = 'roofFlatWhite';
        b.calibrated = false;
        b.estimate = { source: 'model', h: 6.45 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.series;
        delete b.orthoRoofRgb;
        break;

      case 1213:
        // Športová (súp. č. 2032): previously defaulted to a 13.8 m 4-storey pink cinziak.
        // The 2024 aerial photo shows a row of lorry garages of the municipal
        // depot: gates face the yard on the west, the side towards the flats is
        // plain. No ground photo reaches it; DMP 1.0 puts the roof at 4.4 m.
        b.c = 'garage';
        b.h = 4.4;
        b.rf = { m: 'flat' };
        b.w = 'industrialWall';
        b.r = 'roofBitumen';
        b.garageEntries = [0, 4];
        b.gateCounts = { 0: 6, 4: 5 };
        b.calibrated = false;
        b.estimate = { source: 'model', h: 4.4 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.series;
        delete b.orthoRoofRgb;
        break;

      case 1333:
        // Športová 3070/5: ZBGIS top 9.91 m; flat-roof residential block (not dark-slate hip roof).
        b.c = 'cinziak';
        b.h = 9.83;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'bu', h: 9.83 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 847:
        // Kolkáreň (súp. č. 3003): distinct single-storey bowling hall beside #846 (súp. č. 4590),
        // not an identical clone of #846.
        b.c = 'commercial';
        b.h = 4.4;
        b.rf = { m: 'flat' };
        b.w = 'industrialWall';
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'model', h: 4.4 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 3144:
        // The facade is provisional. The flight resolves the sloping deck
        // and octagonal crown independently of the unobserved street wall.
        b.glassPavilion90 = true;
        b.c = 'commercial';
        if (b.centreRoof49) break;
        b.h = 3.85;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'model', h: 3.85 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 2362:
        if(prepare1949(b))break;
        // P. Dobšinského corner commercial building (súp. č. 1949, 20,875 SRF1 pts):
        // remove fake domed mansard roof (SRF1 p90=6.40 m, p98=8.48 m -> flat roof).
        b.c = 'commercial';
        b.h = 7.45;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 7.45 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      // 2364 already has a measured flat parapet and 49 individual lights
      // in services49. Keep its BU height tied to the lowest ground.
      case 4232:
        // Cukrovarská 6102/3B. Blue cladding in photo 4232_2.
        // SRF1 shows clear space under both end lintels.
        b.c = 'commercial';
        b.h = 4.65;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 4.65 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 4233:
        // Cukrovarská 5402/3A. OSM Bubble bay, three open lanes.
        // The narrow solid interval belongs to the equipment room.
        b.c = 'commercial';
        b.h = 5.13;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 5.13 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 1278:
        // Jánošíkova 1761/3 (Mäsové lahôdky Tauris): 2024 orthophoto proves flat-roof
        // single-storey retail pavilion (h=4.55 m), NOT an 8.66 m pitched hip roof!
        b.c = 'commercial';
        b.h = 4.55;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 4.55 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#e6dfd3']));
        delete b.surveyRidge;
        delete b.rise;
        delete b.orthoRoofRgb;
        break;

      case 3105:
        // P. Dobšinského (súp. č. 5175): previously defaulted to 13.8 m 4-storey cinziak.
        // SRF1 cloud (10,832 pts) has zero points above 7.0 m (p95=6.4 m, p98=6.8 m).
        b.c = 'commercial';
        b.h = 6.4;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 6.4 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.series;
        delete b.orthoRoofRgb;
        break;

      case 2564:
        // B. Bartóka 1047/22: unify side plaster with warm cream-yellow front (2564_9/11).
        b.sectionPaint = { ...(b.sectionPaint || {}), 0: '#e2d6bc', 7: '#e2d6bc', 8: '#e2d6bc' };
        break;

      case 2566:
        // B. Bartóka 1049/26 (Gemerská mliekáreň, photo 2566_8): clean flat parapet
        // cream-white commercial building (13.4 m covers SRF1 p98=13.6 m cleanly).
        b.c = 'commercial';
        b.h = 13.4;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 13.4 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#e6e2d8']));
        delete b.ringHeights;
        delete b.surveyRidge;
        delete b.rise;
        delete b.orthoRoofRgb;
        break;

      case 3112:
        // Measured ridge at 8.55 m. The replacement hip missed nearly
        // half the airborne cells by more than 50 cm. Keep the tile colour.
        // Restore corner street entrance verified on SRF1 e=2 (4,832 pts).
        b.r = 'roofTerra';
        b.houseEntry = 2;
        delete b.orthoRoofRgb;
        break;

      case 2312:
        // Sídlisko Rimava supermarket / commercial pavilion (COOP Jednota / Potraviny):
        // SRF1 (7,352 pts on e=2, 4,276 pts on e=5) proves 1-storey cantilevered blue-grey
        // canopy, full-width glazed shopfronts, crimson-red entrance fascia & level paved apron.
        b.civicFix90 = true;
        b.c = 'commercial';
        b.h = 4.95;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 4.95 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 2008:
        // Nám. Š. M. Daxnera commercial pavilion beside Hotel Zlatý býk (#2119):
        // ZBGIS h=8.0 trade, SRF1 (306 pts) p90=7.37 m, white flat-roof modernist retail pavilion.
        b.civicFix90 = true;
        b.c = 'commercial';
        b.h = 7.85;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'bu', h: 7.85 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 2424:
        // Francisciho 752 — Kino Orbis (ZBGIS h=8.0 publicServices):
        // fluted tan-ochre upper fascia + full-width glazed cinema entrance lobby.
        b.civicFix90 = true;
        b.c = 'commercial';
        b.h = 7.85;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'bu', h: 7.85 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 2423:
        // Francisciho 11 — Všeobecná zdravotná poisťovňa:
        // SRF1 (1,396 pts) proves p50=13.65, p90=14.87, p98=15.12 m -> 4-storey stone-grey office block.
        b.civicFix90 = true;
        b.c = 'commercial';
        b.h = 14.65;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 14.65 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 2425:
        // Francisciho 1912/11. BU 8 m, SRF1 at the exposed end up
        // to 7.95 m. Keep the 7.43 m eave and 42 cm rim of publicRoofs51.
        b.civicFix90 = true;
        b.c = 'commercial';
        b.h = 7.43;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'bu', h: b.h };
        delete b.publicRoof51;
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 2468:
        // Francisciho 628/1 — VÚB Banka: 4-storey bank & office building (13.8 m),
        // previously erroneously modeled as 2 storeys (6.20 m).
        b.civicFix90 = true;
        b.c = 'commercial';
        b.h = 13.8;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'model', h: 13.8 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 2469:
        // Francisciho 628/1 SE wing — VÚB Banka 1-storey flat-roof banking annex:
        // 2024 orthophoto proves continuous flat grey bitumen roof matching #2468 (NOT a pitched cottage!).
        b.civicFix90 = true;
        b.c = 'commercial';
        b.h = 4.45;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'model', h: 4.45 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 2458:
        // Francisciho 629/3 — Slovenská sporiteľňa / RS Clinic / NN Slovensko:
        // Ground photo (slsp_629_zbox.jpg) + 2026 SRF1 LiDAR (p98=9.52 m) prove stepped modern
        // 5.35 m silver-Alucobond & curtain-glass bank hall + 9.45 m white upper clinic block +
        // anthracite/crimson NW corner tower + low concrete NW access ramp & Packeta Z-BOX.
        b.civicFix90 = true;
        b.c = 'commercial';
        b.h = 9.45;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 9.45 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      // 4731 keeps its surveyed Daxnerova entrance, gate, roof breaks and aerial.
      // See scripts/daxnerova86_check.py and scripts/daxnerova81_test.mjs.
      case 4710:
        // Rimavská Sobota súp. č. 2636 behind Nám. M. Tompu (scan photos 4710_0/1):
        // warm sunny-yellow administrative plaster instead of flat grey #d9d9d7.
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#e6d388']));
        break;

      case 5660:
        // Železničiarska 5628/2A (Šibeničný vrch): clean modern 2-storey light-grey/white
        // commercial building with anthracite fascia (replaces blotchy dark-blue gable).
        b.civicFix90 = true;
        b.c = 'commercial';
        b.h = 6.8;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'model', h: 6.8 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 5549:
        // Šibeničný vrch súp. č. 4881: clean modern light-grey steel industrial hall
        // with flat roof instead of generic beige mansard barn.
        b.c = 'industrial';
        b.h = 5.6;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#d6dbe0']));
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 5579:
        // Šibeničný vrch Hotel (scan photo 5579_1): terracotta-orange plaster upper walls.
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#cc7e57']));
        break;

      case 5267:
        prepareNarcisovaSolar(b);
        break;

      case 5260:
        prepareNarcisovaWorks(b);
        break;

      case 5264:
        if(prepareNarcisovaWorks(b))break;
        // Narcisová hillside industrial hall (súp. č. 2679): lift base & height so
        // the roof sits cleanly above the Narcisová hillside grade instead of sinking.
        b.yg = Math.max(b.yg || 19.5, 22.8);
        b.h = 7.6;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'model', h: 7.6 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#dfe3e6']));
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 5265:
        if(prepareNarcisovaWorks(b))break;
        // Narcisová upper hillside hall (súp. č. 2678): lift base & height cleanly
        // above Narcisová street datum so it never submerges into the slope.
        b.yg = Math.max(b.yg || 25.8, 27.6);
        b.h = 7.2;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'model', h: 7.2 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#e4e7ea']));
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 4296:
      case 4334:
        prepareNarcisova(b);
        break;

      case 2847:
      case 3123:
        prepareRimavaWorks116(b);
        break;

      // 2075 uses the measured parking entrance in retail47, side returns
      // in measuredFronts and the rooftop plant in industrial58. A generic
      // long-wall portal would also put entrances on the loading sides.
      case 2073:
        // Dukel. hrdinov 972/30 (scan photo 2073_2): warm salmon-pink plaster, dark roof.
        b.r = 'roofSlate';
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#c89c92']));
        break;

      case 2661:
        // Dukel. hrdinov 953/17 (scan photo 2661_0): sunny yellow plaster, dark slate roof.
        b.r = 'roofSlate';
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#e8c65a']));
        break;

      case 2685:
        // Dukel. hrdinov 952/15 (scan photo 2685_0): pale lemon-yellow plaster, terracotta roof.
        b.r = 'roofTerra';
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#e2d58b']));
        break;

      case 2688:
        // Dukel. hrdinov 954/19 (scan photo 2688_0/1): rose-pink plaster, bright red roof.
        b.r = 'roofTerra';
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#ca8890']));
        break;

      case 2866:
        // Dukel. hrdinov 957/25 (scan photo 2866_0/1): 2-storey blush-white house, red roof.
        b.r = 'roofTerra';
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#d8c2c0']));
        break;

      case 2869:
        // Dukel. hrdinov 975/36 (scan photo 2869_8): crisp white plaster, dark slate roof.
        b.r = 'roofSlate';
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#e6e1d8']));
        break;

      case 2874:
        // 2874_12 shows brown tiles on the intersecting hips. Keep the
        // surveyed plant62b roof finish and use 2874_14 for the plaster.
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#d4c4a8']));
        break;

      case 2876:
        // Dukel. hrdinov 977/40 (scan photo 2876_0): 2-storey modern cool-grey office/house, flat roof.
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#9ba1a8']));
        break;

      case 487:
        // Včelinec utility/substation hut beside the red cycleway:
        // SRF1 (1,928 pts) p50=2.78, p90=3.68, p98=4.13 m, wall=#615743, roof=#9d5659.
        b.civicFix90 = true;
        b.c = 'industrial';
        b.h = 3.15;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofTerra';
        b.surveyRidge = 4.13;
        b.rise = 0.98;
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 3.15 };
        delete b.orthoRoofRgb;
        break;

      case 482:
        // Včelinec 24 agricultural hall (SRF1 7,820 pts: p90=4.83, p98=5.06 m, ZBGIS h=5.0):
        // single-storey flat/low-slope industrial hall, not a tall double-clerestory barn.
        b.c = 'industrial';
        b.h = 4.85;
        b.rf = { m: 'flat' };
        b.w = 'industrialWall';
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 4.85 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 481:
        // Včelinec 25 house (SRF1 2,281 pts: p90=6.08, p98=6.40 m, roof=#8f97b2, ZBGIS h=7.0):
        // neutral stone-grey plaster with grey slate pitched roof instead of maroon tile.
        b.h = 4.35;
        // Keep the fitted v44 end planes. The height change translates
        // their base and ridge while retaining the measured silhouette.
        if(!b.roofMesh44)b.rf = { m: 'hip', e: b.p };
        b.r = 'roofSlate';
        b.surveyRidge = 6.40;
        b.rise = 2.05;
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 4.35 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#bcbec4']));
        delete b.orthoRoofRgb;
        break;

      // 3207 is the five-bay garage in houseFronts60. The upper tail
      // behind its 4.84 m fascia is canopy, not an apartment roof.
      // 3338 is the low wing beside the mono-pitch roof of 3339.
      case 5387:
        if(prepareNarcisovaWorks(b))break;
        // Orthophoto verified narrow 1-storey industrial storage/garage row beside warehouse hall
        // at (367, -936) — previously misclassified as a 13.8 m 4-storey cinziak on hillside.
        b.c = 'industrial';
        b.h = 3.80;
        b.rf = { m: 'flat' };
        b.w = 'industrialWall';
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'model', h: 3.80 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.series;
        delete b.orthoRoofRgb;
        break;

      case 2204:
        // súp. č. 2594 (park pavilion beside Jánošíkova #2203): previously defaulted to 13.8 m
        // 4-storey cinziak; 3,336 non-veg SRF1 pts prove p95=5.30 m, p98=5.51 m flat-roof pavilion.
        b.c = 'commercial';
        b.h = 5.15;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 5.15 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.series;
        delete b.orthoRoofRgb;
        break;

      case 4162:
        // Industrial yard outbuilding (-1795, -544): previously 5.6 m + pitched 8.12 m;
        // 1,066 non-veg SRF1 pts prove p95=3.04 m, p98=3.26 m low flat-roof industrial structure.
        b.c = 'industrial';
        b.h = 3.15;
        b.rf = { m: 'flat' };
        b.w = 'industrialWall';
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 3.15 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 1707:
        // Okružná 1486/114–116D (4-entry residential rowhouse): previously 12.2 m eave / 14.56 m ridge;
        // 7,890 non-veg SRF1 pts prove p95=9.65 m, p98=9.87 m. Use clean flat parapet at 9.15 m
        // (avoids radial hip-roof slits on its 40-vertex indented polygon) while keeping 'cinziak'
        // so all 4 verified cityBlockEntries90 entrances stay intact.
        b.h = 9.15;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 9.15 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 5011:
        // Gorkého 337/46: previously defaulted to 13.8 m flat-roof cinziak;
        // 14,876 non-veg SRF1 pts prove p95=10.03 m, p98=10.51 m 2-storey pitched-roof town block.
        b.c = 'historic';
        b.h = 7.15;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofSlate';
        b.surveyRidge = 10.40;
        b.rise = 3.25;
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 7.15 };
        delete b.series;
        delete b.orthoRoofRgb;
        break;

      case 3263:
        // The curb and lawn in the measured ring have no roof returns.
        // Keep the 796 ground samples and the driveable parking aisle.
        if (openSite102(b)) break;
        // Industrial lot structure (629, 895): 1,485 non-veg SRF1 pts prove p95=1.70 m, p98=1.92 m
        // low flat-roof utility shed (previously 3.9 m eave / 5.53 m pitched house).
        b.c = 'industrial';
        b.h = 2.10;
        b.rf = { m: 'flat' };
        b.w = 'industrialWall';
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 2.10 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 606:
        // Športová 1563/12: twin half of 8-storey residential tower #605 (Športová 1563/10, bu_group 28.07 m).
        // Orthophoto confirms one uniform roof deck & continuous shadow across #605+#606.
        b.c = 'tower';
        b.h = 28.07;
        b.blockHeight = 28.07;
        b.rf = { m: 'flat' };
        b.r = 'roofFlatWhite';
        b.x = '#d8c0bd'; // match twin #605 warm beige-rose panelák tone
        b.calibrated = false;
        b.estimate = { source: 'bu_group', h: 28.07 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 4133:
        // Prefer the two measured roof planes and BU 1749403 office
        // over the fallback for the original unclassified OSM footprint.
        if (b.outerHall) break;
        // súp. č. 1730 inside NW grain mill industrial complex (-1410, -1037):
        // orthophoto verifies industrial factory hall, not a residential cinziak.
        b.c = 'industrial';
        b.h = 9.50;
        b.rf = { m: 'flat' };
        b.w = 'industrialWall';
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'model', h: 9.50 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.series;
        delete b.orthoRoofRgb;
        break;

      case 2194:
      case 2196:
      case 2197:
      case 3057:
      case 2226:
      case 2227:
        // Povstania historic street townhomes: replace stark white flat-roof fallback cubes
        // with warm historic Gemer plaster and classic terracotta pitched roofs.
        b.c = 'historic';
        b.h = 7.45;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofTerra';
        b.surveyRidge = 10.35;
        b.rise = 2.90;
        b.calibrated = false;
        b.sectionPaint = Object.fromEntries(
          b.p.map((_, j) => [j, (b.i % 3 === 0) ? '#e5d8c3' : (b.i % 3 === 1) ? '#dfd0b8' : '#e8dfd0'])
        );
        delete b.orthoRoofRgb;
        break;

      case 3071:
        // Mlynská (súp. č. 5046): open concrete bulk-material storage bunkers (sklad sypkého materiálu),
        // NOT a 2-storey white commercial office block with 12 windows!
        b.civicFix90 = true;
        b.c = 'industrial';
        b.h = 3.20;
        b.rf = { m: 'flat' };
        b.w = 'industrialWall';
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'model', h: 3.20 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.series;
        delete b.orthoRoofRgb;
        break;

      case 3473:
        // Šibeničný vrch neighbor left of 716 (Google Street View 4/2024):
        // 2-storey flat-roof Slovak cube in warm coral-red plaster.
        b.c = 'house';
        b.h = 6.60;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'model', h: 6.60 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#cf6d68']));
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 3477:
        // 716 Šibeničný vrch (Google Street View 4/2024):
        // 2-storey flat-roof Slovak cube in soft mint-sage green plaster.
        b.c = 'house';
        b.h = 6.75;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'model', h: 6.75 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#a9c4b0']));
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      // 2026 SRF1 LiDAR-verified flat-roof buildings previously given fake hip/mansard roofs
      // sticking 1.4-4.8 m above the real flat parapet (visually confirmed on 2D cross-sections).
      case 4805: // historic (-136.5,-237.2) SRF1 p50=5.26 p95=5.47 span=0.30m
      case 5409: // house (-522.9,-729.9) SRF1 p50=4.75 p95=4.91 span=0.48m
      case 4625: // house (-524.6,-494.6) SRF1 p50=3.14 p95=3.46 span=0.48m
      case 4205: // house (-811.0,-666.7) SRF1 p50=3.51 p95=3.83 span=0.48m
      case 1622: // house súp. č. 4036 SRF1 p50=3.68 p95=4.00 span=0.48m
      case 4208: // house (-819.1,-650.5) SRF1 p50=3.74 p95=4.06 span=0.48m
      case 1953: // house súp. č. 5524 SRF1 p50=3.06 p95=3.06 span=0.16m
      case 4262: // house súp. č. 5797 SRF1 p50=3.48 p95=3.70 span=0.22m
      case 4569: // house súp. č. 3030 SRF1 p50=4.02 p95=4.47 span=0.55m
      case 2152: // house (-3.5,537.5) SRF1 p50=5.69 p95=6.01 span=0.32m
      case 1082: // house (-1176.2,329.9) SRF1 p50=3.86 p95=4.10 span=0.56m
      case 5328: // house súp. č. 5294 SRF1 p50=3.28 p95=3.44 span=0.32m
      case 1606: // house súp. č. 4035 SRF1 p50=3.02 p95=3.34 span=0.48m
      case 3006: // house (240.1,253.7) SRF1 p50=3.25 p95=3.41 span=0.16m
      case 3912: // house súp. č. 5618 SRF1 p50=2.73 p95=3.17 span=0.44m
      case 3309: // house súp. č. 3754 SRF1 p50=3.31 p95=3.75 span=0.66m
      case 4024: // house (-1453.9,-231.2) SRF1 p50=3.80 p95=4.24 span=0.66m
      // v42.94 deep pass: 21 more visually-verified 2026 SRF1 flat-roof buildings
      case 2567: // house súp. č. 2589 SRF1 flat 5.75m
      case 845:  // stepped row súp. č. 4591 SRF1 flat 2.45m
      case 4074: // house súp. č. 5309 SRF1 flat 3.20m
      case 1623: // house súp. č. 4031 SRF1 flat 3.10m
      case 851:  // cube house SRF1 flat 3.85m
      case 2089: // house SRF1 flat 3.40m
      case 1413: // house súp. č. 3440 SRF1 flat 3.35m
      case 1968: // house súp. č. 5927 SRF1 flat 3.00m
      case 64:   // house SRF1 flat 3.55m
      case 3946: // house súp. č. 3580 SRF1 flat 5.80m
      case 1958: // house SRF1 flat 3.15m
      case 1679: // house súp. č. 3256 SRF1 flat 3.35m
      case 5424: // house SRF1 flat 4.00m
      case 912:  // low flat structure SRF1 flat 2.60m
      case 579:  // Tomašovská 4784/2A SRF1 flat 4.05m
      case 3141: // súp. č. 5210 SRF1 flat 3.65m
      case 4258: // súp. č. 5859 SRF1 flat 4.75m
      case 4961: // bungalow SRF1 flat 4.10m
      case 5262: // súp. č. 1938 SRF1 flat 4.50m
      case 1864: // súp. č. 3489 SRF1 flat 4.05m
      // v42.95 systemic pass: visually-verified 2026 SRF1 flat-roof & height fixes
      // (strictly guarded against all hand-surveyed & custom roof modules)
      case 4396: // house SRF1 flat 4.55m (was 5.84m hip)
      case 1339: // house SRF1 flat 4.60m (was 3.50m)
      case 2798: // 1-storey house SRF1 flat 3.85m (was 7.59m mansard)
      case 1341: // 3-storey cube SRF1 flat 8.60m (was 3.59m hip)
      case 4890: // Gorkého 1676/10 commercial SRF1 flat 4.75m (was 6.90m)
      case 4932: // Železničná 691/33 SRF1 flat 3.05m (was 4.85m mansard)
      case 5137: // súp. č. 3914 commercial SRF1 flat 2.65m (was 4.39m)
      case 5345: // house SRF1 flat 2.55m (was 5.32m hip)
      case 1713: // house SRF1 flat 3.65m (was 5.25m hip)
      case 913: { // low flat structure SRF1 flat 2.65m
        if (b.sobotkaWork || b.zbgis || b.series || b.square || b.roof46 || b.surveyedComplex ||
            b.centreRoof48 || b.centreRoof49 || b.bartok46 || b.civicRoof50 || b.publicRoof51 ||
            b.publicRoof52 || b.airborneRoof || b.westWorks || b.sectionEave || b.industrial58) break;
        const srfFlatH = {
          4805: 5.45, 5409: 4.90, 4625: 3.45, 4205: 3.85, 1622: 4.00,
          4208: 4.05, 1953: 3.10, 4262: 3.70, 4569: 4.45, 2152: 5.95,
          1082: 4.10, 5328: 3.45, 1606: 3.35, 3006: 3.45, 3912: 3.15,
          3309: 3.75, 4024: 4.20,
          2567: 5.75, 845: 2.45, 4074: 3.20, 1623: 3.10, 851: 3.85,
          2089: 3.40, 1413: 3.35, 1968: 3.00, 64: 3.55, 3946: 5.80,
          1958: 3.15, 1679: 3.35, 5424: 4.00, 912: 2.60, 579: 4.05,
          3141: 3.65, 4258: 4.75, 4961: 4.10, 5262: 4.50, 1864: 4.05,
          913: 2.65,
          4396: 4.55, 1339: 4.60, 2798: 3.85, 1341: 8.60,
          4890: 4.75, 4932: 3.05, 5137: 2.65, 5345: 2.55, 1713: 3.65,
        }[b.i];
        b.h = srfFlatH;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: srfFlatH };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        if (b.i === 4205) { b.c = 'industrial'; b.w = 'industrialWall'; }
        break;
      }

      // v42.95 systemic pass: visually-verified 2026 SRF1 pitched-roof & height fixes
      // (strictly guarded against all hand-surveyed & custom roof modules)
      case 2864: // house: was 5.28m flat -> real 2-storey pitched 7.40/11.60m
      case 2777: // house: was 3.34m flat -> real 2-storey pitched 6.30/8.65m
      case 4922: // commercial: was 6.72/18.30m -> real 9.60/14.20m
      case 4057: // retail hall (795 m²): was 4.83m flat -> real terracotta pitched 6.30/9.30m
      case 4839: // house: was 3.16/4.96m -> real 2-storey pitched 5.40/9.40m
      case 1401: // industrial: was 3.80m flat -> real pitched 5.20/7.90m
      case 2413: // house: was 4.46/6.90m -> real 2-storey hip 7.00/10.65m
      case 4053: // commercial: was 6.71m flat -> real pitched 7.10/10.30m
      case 4313: // industrial hall: was 7.27m flat -> real terracotta pitched 8.30/10.60m
      case 4638: // industrial: was 7.37m flat -> real pitched 7.40/10.75m
      case 5558: // house: was 4.45/6.25m -> real 2-storey pitched 6.50/9.40m
      case 5070: // industrial: was 5.54m flat -> real pitched 6.10/8.40m
      case 1157: // house: was 3.56/5.36m -> real 2-storey pitched 5.75/8.30m
      case 1392: { // house: was 1.44/2.89m dwarf -> real 2-storey pitched 5.20/8.50m
        if (b.sobotkaWork || b.zbgis || b.series || b.square || b.roof46 || b.surveyedComplex ||
            b.centreRoof48 || b.centreRoof49 || b.bartok46 || b.civicRoof50 || b.publicRoof51 ||
            b.publicRoof52 || b.airborneRoof || b.westWorks || b.sectionEave || b.industrial58) break;
        const spec = {
          2864: [7.40, 11.60], 2777: [6.30, 8.65],
          4922: [9.60, 14.20], 4057: [6.30, 9.30, 'roofTerra'],
          4839: [5.40, 9.40], 1401: [5.20, 7.90],
          2413: [7.00, 10.65], 4053: [7.10, 10.30],
          4313: [8.30, 10.60, 'roofTerra'], 4638: [7.40, 10.75],
          5558: [6.50, 9.40], 5070: [6.10, 8.40],
          1157: [5.75, 8.30], 1392: [5.20, 8.50],
        }[b.i];
        const [eave, ridge, forceMat] = spec;
        b.h = eave;
        b.rf = { m: 'hip', e: b.p };
        b.r = forceMat || (b.r === 'roofBitumen' || !b.r ? 'roofSlate' : b.r);
        b.surveyRidge = ridge;
        b.rise = +(ridge - eave).toFixed(2);
        b.calibrated = false;
        b.estimate = { source: 'scan', h: eave };
        delete b.orthoRoofRgb;
        break;
      }

      // v42.96: #4741 Povstania 605/9 — historic Art Nouveau (Secesná) building
      // Verified 1:1 against 2026 SRF1 front elevation: 2-storey (7.35m eave) warm ivory
      // facade, iconic undulating curved left gable (13.25m crest) & steep terracotta roof (12.15m).
      case 4741:
        b.povstania605 = true;
        b.c = 'historic';
        b.h = 7.35;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofTerra';
        b.surveyRidge = 12.15;
        b.rise = 4.80;
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 7.35 };
        delete b.orthoRoofRgb;
        break;

      // v42.96: #4470 + #4573 (K. Mikszátha 253/30 — Reštaurácia Európa)
      // Orthophoto proves continuous pitched reddish-brown tiled roof (NOT flat mustard-yellow box);
      // ZBGIS peaks 8.45m (#4470) / 9.52m (#4573) -> 2-storey pitched historic commercial wings.
      case 4470:
        b.c = 'historic';
        b.h = 5.40;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofBrownTile';
        b.surveyRidge = 8.45;
        b.rise = 3.05;
        b.calibrated = false;
        b.estimate = { source: 'bu', h: 5.40 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#e8e0d2']));
        delete b.orthoRoofRgb;
        break;

      case 4573:
        b.mikszatha4573 = true;
        b.c = 'historic';
        b.h = 6.15;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofBrownTile';
        b.surveyRidge = 9.52;
        b.rise = 3.37;
        b.calibrated = false;
        b.estimate = { source: 'bu', h: 6.15 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#e8e0d2']));
        delete b.orthoRoofRgb;
        break;

      // v42.96: #5271 (Sociálna poisťovňa, K. Mikszátha 297/6 — arch. Jaroslav Janek)
      // Clean light-grey/white contemporary office facade + titanium-zinc sheet roof tone.
      case 5271:
        b.c = 'modern_office';
        b.w = 'modernPlaster';
        b.r = 'roofSlate';
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#e2e5e8']));
        delete b.orthoRoofRgb;
        break;

      // v42.96: confirmed city-wide 2026 SRF1 & orthophoto multi-meter height/roof fixes
      case 4603: // Mikszátha/Sever residence: was 6.5m flat commercial -> red pitched house (buH=7.0)
        b.c = 'house';
        b.h = 3.85;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofTerra';
        b.surveyRidge = 6.95;
        b.rise = 3.10;
        b.calibrated = false;
        b.estimate = { source: 'bu', h: 3.85 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#ece6da']));
        delete b.orthoRoofRgb;
        break;

      case 4575: // K. Mikszátha civic/commercial wing: was 7.14m flat yellow -> pitched brown-tile roof (buH=8.0)
        b.c = 'historic';
        b.h = 5.20;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofBrownTile';
        b.surveyRidge = 8.05;
        b.rise = 2.85;
        b.calibrated = false;
        b.estimate = { source: 'bu', h: 5.20 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#e9e2d5']));
        delete b.orthoRoofRgb;
        break;

      case 1491: // house: was 5.9/8.1m -> SRF1 138pts p95=3.88m low house
      case 3247: // industrial: was 5.6/7.8m -> SRF1 121pts p95=4.01m flat workshop
      case 3671: { // industrial: was 5.6/7.8m mansard -> SRF1 751pts p95=4.85m flat workshop
        if (b.sobotkaWork || b.zbgis || b.series || b.square || b.roof46 || b.surveyedComplex ||
            b.centreRoof48 || b.centreRoof49 || b.bartok46 || b.civicRoof50 || b.publicRoof51 ||
            b.publicRoof52 || b.airborneRoof || b.westWorks || b.sectionEave || b.industrial58) break;
        const h96 = { 1491: 3.65, 3247: 3.90, 3671: 4.55 }[b.i];
        b.h = h96;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: h96 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;
      }

      case 3171: // house: was 8.66/10.86m -> SRF1 482pts 3.45/5.65m
      case 5544: // house: was 5.90/8.10m -> SRF1 383pts 3.15/4.45m (buH=4.0)
      case 2032: // house: was 8.15/10.35m mansard -> SRF1 419pts 4.25/6.75m
      case 1224: // house: was 5.90/8.10m mansard -> SRF1 239pts 3.30/4.85m
      case 4336: // house: was 5.80/8.00m -> SRF1 482pts 3.20/4.85m
      case 4320: // house: was 5.90/8.10m -> SRF1 644pts 3.30/5.05m
      case 868:  // house: was 9.82/14.07m -> SRF1 921pts 6.10/10.20m
      case 2428: { // commercial: was 9.29/14.24m -> SRF1 1047pts 7.20/10.75m (buH=10.0)
        if (b.sobotkaWork || b.zbgis || b.series || b.square || b.roof46 || b.surveyedComplex ||
            b.centreRoof48 || b.centreRoof49 || b.bartok46 || b.civicRoof50 || b.publicRoof51 ||
            b.publicRoof52 || b.airborneRoof || b.westWorks || b.sectionEave || b.industrial58) break;
        const [eave, ridge] = {
          3171: [3.45, 5.65], 5544: [3.15, 4.45], 2032: [4.25, 6.75],
          1224: [3.30, 4.85], 4336: [3.20, 4.85], 4320: [3.30, 5.05],
          868: [6.10, 10.20], 2428: [7.20, 10.75],
        }[b.i];
        b.h = eave;
        b.rf = { m: 'hip', e: b.p };
        b.surveyRidge = ridge;
        b.rise = +(ridge - eave).toFixed(2);
        b.calibrated = false;
        b.estimate = { source: 'scan', h: eave };
        delete b.orthoRoofRgb;
        break;
      }

      // v43.00: 6-agent multi-source audit verified downtown & artery height, roof, category & color fixes
      case 4730: // Jesenského 338/3: SRF1 p95=15.47m + 2024 ortho terracotta pitched + photo 4730_5
        b.c = 'historic';
        b.h = 11.60;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofTerra';
        b.surveyRidge = 15.50;
        b.rise = 3.90;
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 11.60 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#ebe6dc']));
        delete b.orthoRoofRgb;
        break;

      case 2357: // Dobšinského súp.č. 1943: SRF1 2916pts p95=10.40m pitched
      case 2576: // B. Bartóka 1051/30: SRF1 3141pts p98=11.24m (was 16.07m!) + photo 2576_1
      case 4748: // Daxnerova 493/3 Bistro: ZBGIS 14m + SRF1 p98=13.95m (was 6.15m house clamp)
      case 3310: // East industrial hall: SRF1 p95=12.20m + ortho red pitched (was 3.72m flat)
      case 4678: // Svätoplukova 423/32: 2024 ortho terracotta pitched (was flat white)
      case 5046: // Downtown súp.č. 2623: SRF1 p95=11.00m dark slate pitched (was 8.37m flat)
      case 2569: // B. Bartóka 1055/38: SRF1 3122pts p98=9.82m (was 11.84m)
      case 1863: // Kvetná 1090/7: ZBGIS 7m + SRF1 p98=6.80m (was 4.25m)
      case 2934: { // Fučíkova 797/19: SRF1 2167pts p95=8.48m + photo 2934_0 peach-cream
        if (b.sobotkaWork || b.zbgis || b.series || b.square || b.roof46 || b.surveyedComplex ||
            b.centreRoof48 || b.centreRoof49 || b.bartok46 || b.civicRoof50 || b.publicRoof51 ||
            b.publicRoof52 || b.airborneRoof || b.westWorks || b.sectionEave) break;
        const spec43 = {
          2357: [7.40, 10.40, 'roofSlate', null, null],
          2576: [7.00, 11.00, 'roofBrownTile', null, '#d8c5a8'],
          4748: [9.90, 13.70, null, 'commercial', null],
          3310: [9.60, 12.20, 'roofBrownTile', 'industrial', null],
          4678: [6.20, 9.20, 'roofTerra', null, null],
          5046: [8.15, 11.05, 'roofSlate', null, null],
          2569: [6.30, 9.60, 'roofBrownTile', null, null],
          1863: [4.20, 6.80, 'roofSlate', null, null],
          2934: [5.20, 8.50, null, null, '#f0dfd4'],
        }[b.i];
        const [eave, ridge, rMat, newCat, paintHex] = spec43;
        if (newCat) b.c = newCat;
        b.h = eave;
        b.rf = { m: 'hip', e: b.p };
        if (rMat) b.r = rMat;
        b.surveyRidge = ridge;
        b.rise = +(ridge - eave).toFixed(2);
        b.calibrated = false;
        b.estimate = { source: 'scan', h: eave };
        if (paintHex) b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, paintHex]));
        delete b.orthoRoofRgb;
        break;
      }

      // v43.02 P0: #2355 (P. Dobšinského 1092/30) — extracted out of b.series guard so it actually executes!
      case 2355:
        delete b.series;
        b.c = 'house';
        b.h = 7.40;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofSlate';
        b.surveyRidge = 11.80;
        b.rise = 4.40;
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 7.40 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#dfd8be']));
        delete b.orthoRoofRgb;
        break;

      // v43.02 P0: Multi-meter height/roof fixes verified against 2026 SRF1 + 2024 ortho
      case 5269: // súp.č. 1939 NE highway entry: SRF1 p95=14.22m (was 6.46m gable with roofFlatWhite!)
        b.h = 10.20; b.rf = { m: 'hip', e: b.p }; b.r = 'roofSlate';
        b.surveyRidge = 14.20; b.rise = 4.00; b.calibrated = false; b.estimate = { source: 'scan', h: 10.20 };
        delete b.orthoRoofRgb;
        break;
      case 3107: // Dobšinského depot wing: SRF1 p95=11.59m tall flat hall (was 3.73m!)
        b.c = 'industrial'; b.w = 'industrialWall'; b.h = 11.20; b.rf = { m: 'flat' }; b.r = 'roofBitumen';
        b.calibrated = false; b.estimate = { source: 'scan', h: 11.20 };
        delete b.rise; delete b.surveyRidge;
        break;
      case 6346: // Sobôtka súp.č. 34: SRF1 p95=14.09m pitched (was 4.68m flat!)
        b.h = 10.60; b.rf = { m: 'hip', e: b.p }; b.r = 'roofSlate';
        b.surveyRidge = 14.10; b.rise = 3.50; b.calibrated = false; b.estimate = { source: 'scan', h: 10.60 };
        delete b.orthoRoofRgb;
        break;

      // v43.02 P0/P1: Panelák & facade color/category/height fixes
      case 2542: // B. Bartóka 1057/5-9: SRF1 p95=15.00, p98=16.53 (was 18.41/21.41m!)
        b.h = 15.40; b.blockHeight = 15.40; b.calibrated = false; b.estimate = { source: 'scan', h: 15.40 };
        break;
      case 3327: // Rožňavská 853/21-25: SRF1 p95=18.17, p98=19.45 (was 20.57m ridge)
        b.h = 16.20; b.surveyRidge = 18.80; b.rise = 2.60; b.calibrated = false;
        break;
      case 2794: // súp.č. 2171: ZBGIS commerceAndServices + photo 2794_0 ochre-yellow #d8b37a (was pink cinziak)
        b.c = 'commercial';
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#d8b37a']));
        break;
      case 5123: // súp.č. 713 1,371 m² commercial hall: photo 5123_0 + SRF1 off-white #e4e6e8
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#e4e6e8']));
        break;
      case 2527: // Školská 867/7: 2026-05-04 Drive photo lime-green east wing / blush-cream historic
        b.x = '#e5d5cc';
        break;
      case 5266: // súp.č. 1935: ZBGIS office 12m
        b.c = 'commercial';
        break;
      case 5473: // Cintorínska 715/2A: brighten shadow-baked #9d4238 -> #c46c5e
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#c46c5e']));
        break;
      case 2898: // Dukel. hrdinov 1737/42: ZBGIS bu.h=4.0m ancillary + remove blue shadow cast #748ca6
        b.h = 3.20;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofSlate';
        b.surveyRidge = 4.40;
        b.rise = 1.20;
        b.x = '#cfd2d4';
        b.calibrated = false;
        b.estimate = { source: 'bu', h: 3.20 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#cfd2d4']));
        delete b.orthoRoofRgb;
        break;
      case 4926: // Železničná 686/23 Lekáreň Margarétka: 2 upper residential rows above ground pharmacy storefront (sf_4926_1 & sf_4926_3)
        if (b.p.length === 4) {
          b.series = {
            ...b.series,
            floors: 2, pitch: 2.95, sill: 3.95,
            edges: {
              ...b.series?.edges,
              1: { windows: [[5.98, 1.34]], balconies: [], noDoor: true, surveyKey: '4926_1' },
              3: { windows: [[5.78, 1.95]], balconies: [0], noDoor: true, surveyKey: '4926_3' },
            },
          };
          b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#b7d8c2']));
        }
        break;

      // v43.00: Airborne LiDAR courtyard heights (#3214, #4425, #5694) & technical/category fixes
      case 3214:
        b.h = 3.00; b.rf = { m: 'hip', e: b.p }; b.surveyRidge = 3.75; b.rise = 0.75;
        b.calibrated = false; b.estimate = { source: 'scan', h: 3.00 };
        break;
      case 4425:
        b.h = 3.32; b.calibrated = false; b.estimate = { source: 'scan', h: 3.32 };
        break;
      case 5694:
        b.h = 3.05; b.calibrated = false; b.estimate = { source: 'scan', h: 3.05 };
        break;
      case 517:
        b.c = 'industrial'; b.w = 'industrialWall'; b.h = 5.20; b.rf = { m: 'flat' }; b.r = 'roofBitumen';
        delete b.rise; delete b.surveyRidge;
        break;
      case 522:
      case 556:
        b.c = 'industrial'; b.w = 'industrialWall'; b.r = 'roofBitumen';
        break;
      case 4085:
        b.r = 'roofSlate';
        break;
      case 2634:
      case 4657:
      case 3843:
      case 5261:
        b.c = 'commercial';
        break;

      // v43.00: Photo-verified downtown wall color brightening (cures shadow-baked purple & fence-contaminated samples)
      case 2943: case 2442: case 2926: case 4732: case 5362: case 5047:
      case 2080: case 2405: case 4739: case 2557: case 5415: case 4299:
      case 4301: case 5277: case 4188: case 1610: {
        const wallFix = {
          2943: '#f2d67c', 2442: '#eae0d0', 2926: '#dfd8ce', 4732: '#d8ccc4',
          5362: '#cfc8be', 5047: '#dec2aa', 2080: '#ece0e6', 2405: '#d6d3d8',
          4739: '#e2dfe6', 2557: '#d2cfc6', 5415: '#d8d4cc', 4299: '#d4d0c8',
          4301: '#d8d2ca', 5277: '#d4d0d2', 4188: '#d8c5a8', 1610: '#eceae4',
        }[b.i];
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, wallFix]));
        if (b.i === 5362 && b.r === 'roofBitumen') b.r = 'roofSlate';
        break;
      }

      // v42.97: Svätoplukova 430/5 (#2400) & 431/7 (#4515) — 2026 airborne LiDAR flat 3-storey
      // municipal office wings (8.84m / 9.41m) beside Mestský úrad #4516 (was misclassified green historic).
      case 2400:
      case 4515: {
        const oh = b.i === 2400 ? 8.84 : 9.41;
        b.svatoplukovaOffice = true;
        b.c = 'commercial';
        b.h = oh;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: oh };
        delete b.airborneRoof;
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;
      }

      // v42.97: #5272 Hviezdoslavova 5071/1A — Prima banka Slovensko + Inexa / Decodom
      // Matched 1:1 to real photograph (Rimavska-Sobota-540.JPG): crimson-red structural columns,
      // tall SE red tower, wrap-around glass storefront with lime-green Prima banka fascia & dark hip roof.
      case 5272:
        b.hviezdoslavova1A = true;
        b.c = 'commercial';
        b.h = 6.15;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofSlate';
        b.surveyRidge = 8.15;
        b.rise = 2.00;
        b.calibrated = false;
        b.estimate = { source: 'model', h: 6.15 };
        delete b.orthoRoofRgb;
        break;

      // v42.97: Hviezdoslavova right-hand streetfront (#4804 438/4, #4802 439/6, #4806 440/8)
      // Orthophoto + ZBGIS (buH=7m) + Prima banka glass reflection: clean 2-storey commercial/civic
      // pitched-roof townhouses (removes oversized fake mansard roofs & barred cottage shutters).
      case 4804:
        b.c = 'commercial';
        b.h = 4.65;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofTerra';
        b.surveyRidge = 7.20;
        b.rise = 2.55;
        b.calibrated = false;
        b.estimate = { source: 'bu', h: 4.65 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#ebe1cc']));
        delete b.orthoRoofRgb;
        break;

      case 4802:
        b.c = 'commercial';
        b.h = 4.85;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofSlate';
        b.surveyRidge = 7.55;
        b.rise = 2.70;
        b.calibrated = false;
        b.estimate = { source: 'model', h: 4.85 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#eadfc2']));
        delete b.orthoRoofRgb;
        break;

      case 4806:
        b.c = 'commercial';
        b.h = 5.40;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofBrownTile';
        b.surveyRidge = 8.40;
        b.rise = 3.00;
        b.calibrated = false;
        b.estimate = { source: 'model', h: 5.40 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#e6dfd0']));
        delete b.orthoRoofRgb;
        break;

      // v43.03 Round-3 Evidence-Only Audit (Agent 2):
      // Item 2: Kvetná pitched-roof family houses (was flat white commercial + industrialWall garage gate)
      case 611:
      case 612: {
        b.c = 'house';
        b.w = 'svHouse';
        b.h = 3.85;
        b.rf = { m: 'hip', e: b.p };
        b.r = b.i === 611 ? 'roofTerra' : 'roofBrownTile';
        b.surveyRidge = 6.45;
        b.rise = 2.60;
        b.calibrated = false;
        b.estimate = { source: 'model', h: 3.85 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, b.i === 611 ? '#e5d6c2' : '#ddd4c4']));
        delete b.orthoRoofRgb;
        break;
      }
      case 1842:
      case 1843: {
        b.c = 'house';
        b.w = 'svHouse';
        b.h = 3.35;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofTerra';
        b.surveyRidge = 5.20;
        b.rise = 1.85;
        b.calibrated = false;
        b.estimate = { source: 'model', h: 3.35 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#dfd6c8']));
        delete b.orthoRoofRgb;
        break;
      }

      // Item 4: #3140 (súp. č. 2590 beside #2308) — cure purple shadow-baked tint & match twin 5.60 m flat roof
      case 3140:
        b.c = 'commercial';
        b.h = 5.60;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'bu', h: 5.60 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#dcd6c8']));
        delete b.rise;
        delete b.surveyRidge;
        delete b.industrialRoof;
        delete b.orthoRoofRgb;
        break;

      // Item 22 (left): #1971 J. Bodona 5319/7 — 1-storey flat light cool-grey workshop hall (h=4.45 m)
      case 1971:
        b.c = 'industrial';
        b.w = 'plasterClean';
        b.h = 4.45;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.x = '#bcbfc3';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 4.45 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#bcbfc3']));
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      // Item 21: #5313 I. Hatvaniho 602/10 (VELOX, crop_5313_5.jpg) — vivid brick-red + dark slate hip (ZBGIS 10 m)
      case 5313:
        b.c = 'commercial';
        b.w = 'plasterClean';
        b.h = 7.90;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofSlate';
        b.surveyRidge = 10.20;
        b.rise = 2.30;
        b.x = '#b84231';
        b.calibrated = false;
        b.estimate = { source: 'bu', h: 7.90 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#b84231']));
        delete b.orthoRoofRgb;
        break;

      // Item 21: #4505 & #4503 K. Mikszátha school wings — sunny yellow plaster on unmodeled side returns
      case 4505:
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#f2d794']));
        break;
      case 4503:
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#f0d894']));
        break;

      // Item 12: #3837 Školská 885/36 AUTORIS Škoda — silver-grey Alucobond dealership
      case 3837:
        b.c = 'commercial';
        b.w = 'plasterClean';
        b.x = '#c4cbd2';
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#c4cbd2']));
        break;

      // Item 14: #4508 Svätoplukova 5332/4 — replace svHistoric barred windows with clean plaster & low slate hip
      case 4508:
        b.c = 'commercial';
        b.w = 'plasterClean';
        b.h = 3.10;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofSlate';
        b.surveyRidge = 4.35;
        b.rise = 1.25;
        b.calibrated = false;
        b.estimate = { source: 'bu', h: 3.10 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#e5e1d8']));
        delete b.orthoRoofRgb;
        break;

      // Item 15: #609 Športová 2040/14 (ZBGIS h=8.0m publicServices) — warm pastel public pavilion
      case 609:
        b.c = 'commercial';
        b.w = 'plasterClean';
        b.h = 6.90;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'bu', h: 6.90 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#e8dfc9']));
        delete b.orthoRoofRgb;
        break;

      // Item 13: Dukelských hrdinov SW — cure shadow-baked colors & mansard on #2879 (wall-reviews verified)
      case 2890:
        b.x = '#c49b54';
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#c49b54']));
        break;
      case 2884:
        b.h = 3.42;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofSlate';
        b.x = '#b8bec6';
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#b8bec6']));
        delete b.orthoRoofRgb;
        break;
      case 2865:
        b.x = '#c6c0ba';
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#c6c0ba']));
        break;
      case 2879:
        b.h = 3.93;
        b.rf = { m: 'gable', e: b.p };
        b.r = 'roofSlate';
        b.surveyRidge = 7.60;
        b.rise = 3.67;
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 3.93 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#c4bbb0']));
        delete b.orthoRoofRgb;
        break;

      // Item 10: K. Mikszátha pitched town commercial fronts matching 2024 orthophoto
      case 4566:
        b.c = 'historic';
        b.h = 6.10;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofSlate';
        b.surveyRidge = 9.00;
        b.rise = 2.90;
        b.calibrated = false;
        b.estimate = { source: 'bu', h: 6.10 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#e5dfd2']));
        delete b.orthoRoofRgb;
        break;
      case 4564:
        b.c = 'historic';
        b.h = 4.40;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofTerra';
        b.surveyRidge = 7.00;
        b.rise = 2.60;
        b.calibrated = false;
        b.estimate = { source: 'model', h: 4.40 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#e8d8c2']));
        delete b.orthoRoofRgb;
        break;
      case 4335:
      case 4276:
        b.c = 'historic';
        b.h = 4.40;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofBrownTile';
        b.surveyRidge = 6.90;
        b.rise = 2.50;
        b.calibrated = false;
        b.estimate = { source: 'model', h: 4.40 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#e2dacb']));
        delete b.orthoRoofRgb;
        break;

      // v43.04 NW Košická cesta: #4144 Bývalé mlyny warehouse, RISO-R Konzerváreň halls (#4214-#4218), Shell Select (#4129)
      case 4144:
        // 89.3 m industrial warehouse along Košická cesta (north of grain silos)
        b.c = 'industrial';
        b.h = 6.20;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 6.20 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;
      case 4215:
      case 4214:
      case 4216:
      case 4217:
        // RISO-R s.r.o. Konzerváreň (Košická cesta 2074): single-storey industrial production halls
        // (2024 orthophoto shows massive flat halls with rooftop PV solar panels, NOT apartment/office blocks!)
        b.c = 'industrial';
        b.h = 7.40;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 7.40 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;
      case 4218:
        // RISO-R s.r.o. 2-storey east administration & entrance wing
        b.c = 'commercial';
        b.h = 7.50;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 7.50 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;
      case 4129:
        // Shell Select convenience shop (Čerpacia stanica Shell Rimavská Sobota, Košická cesta 2223)
        b.c = 'commercial';
        b.h = 4.55;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 4.55 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      default:
        break;
    }
  }
}

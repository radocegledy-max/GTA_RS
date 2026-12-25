import {prepareRimavaWorks116} from './rimavaWorks116.js';
import {prepareNarcisovaSolar} from './narcisovaSolar.js';
import {prepareNarcisovaWorks} from './narcisovaWorks.js';
import {prepareNarcisova} from './narcisova.js';
import {openSite102} from './openSites102.js';
import {prepare1949} from './dobsinskeho1949.js';
// Field-verified and SRF1-measured corrections for misclassified buildings
// around Štadión, Mestská záhrada, and Športová.

export function prepareFieldFixes90(models) {
  for (const b of models) {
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
        b.r = 'roofTerra';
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

      // Hand-made models added after 42.79 (banks, clinic, Povstania 605, Mikszátha 4573 ...).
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

      // Corrections from the playtest rounds 43.03–43.05.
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

      case 4505:
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#f2d794']));
        break;

      case 4503:
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#f0d894']));
        break;

      case 3837:
        b.c = 'commercial';
        b.w = 'plasterClean';
        b.x = '#c4cbd2';
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#c4cbd2']));
        break;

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

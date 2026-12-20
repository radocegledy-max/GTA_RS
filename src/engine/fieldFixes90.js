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
        // Actually low single-storey workshops (dielne).
        b.c = 'industrial';
        b.h = 4.8;
        b.rf = { m: 'flat' };
        b.w = 'industrialWall';
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'model', h: 4.8 };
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
        // Nám. Š. M. Daxnera (súp. č. 4760): low modern glass pavilion beside Knižnica (#2169),
        // not a stone-plinth historic cottage with hip roof.
        b.glassPavilion90 = true;
        b.c = 'commercial';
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

      case 2364:
        // P. Dobšinského adjacent commercial building (súp. č. 2638, 20,060 SRF1 pts):
        // remove fake mansard roof -> flat roof matching SRF1 p90=8.80 m.
        b.c = 'commercial';
        b.h = 8.65;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 8.65 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 4232:
        // Cukrovarská 6102/3B (9,838 SRF1 pts + scan photo 4232_2):
        // modern steel-blue corrugated commercial hall with red corner trim and flat roof,
        // not a pink hip-roof house.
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
        // Cukrovarská 5402/3A (7,048 SRF1 pts, H p90=4.32 m): clean ash-grey commercial hall.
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
        // Jánošíkova 1761/3 (Mäsové lahôdky Tauris): single-storey retail pavilion
        // with pitched roof covering SRF1 6.4–9.0 m ridge returns, not a 2-storey office block.
        b.c = 'commercial';
        b.h = 4.55;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofSlate';
        b.surveyRidge = 8.66;
        b.rise = 4.11;
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 4.55 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#e6dfd3']));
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

      case 2561:
        // B. Bartóka: replace chimney-spike 15.31 m pyramid roof with low-pitch
        // 13.1 m roof (covers west stair returns up to 14.1 m with <5 highCells)
        // while keeping exact 10.26 m eave for centreFaces58.js gold-framed windows.
        b.c = 'commercial';
        b.h = 10.26;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofSlate';
        b.surveyRidge = 13.1;
        b.rise = 2.84;
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 10.26 };
        delete b.ringHeights;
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
        // B. Bartóka corner building: replace clipped flat-looking airborne roof sliver
        // with clean classic terracotta hip roof matching 8.55 m SRF1 ridge.
        b.h = 5.28;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofTerra';
        b.surveyRidge = 8.55;
        b.rise = 3.27;
        b.calibrated = false;
        b.estimate = { source: 'airborne', h: 5.28 };
        delete b.airborneRoof;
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
        // Francisciho 9 — Daňový úrad: 3-storey warm-stone civic administrative building
        // with regular framed window grid and glazed entrance portal.
        b.civicFix90 = true;
        b.c = 'commercial';
        b.h = 10.6;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'model', h: 10.6 };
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

      case 4731:
        // Daxnerova 470/2 facing Námestie M. Tompu park (scan photos 4731_0, 4731_21):
        // bright cream-white historic townhouse with framed tall windows and terracotta hip roof.
        b.civicFix90 = true;
        b.c = 'historic';
        b.h = 9.6;
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofTerra';
        b.surveyRidge = 14.8;
        b.rise = 5.2;
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 9.6 };
        delete b.orthoRoofRgb;
        break;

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

      case 5264:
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
        // Adjacent Narcisová hillside hall (súp. č. 2676): lift out of hillside slope.
        b.yg = Math.max(b.yg || 20.0, 21.8);
        b.h = 6.2;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'model', h: 6.2 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 2847:
      case 3123:
        // P. Hostinského (súp. č. 2834 & 5100): demolished/non-existent 4-5 storey
        // blocks confirmed absent on site -> render flat ground pad (no building, no collider).
        b.demolishedPad90 = true;
        b.h = 0.08;
        b.rf = { m: 'flat' };
        b.calibrated = false;
        b.estimate = { source: 'model', h: 0.08 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

      case 2075:
        // P. Hostinského 3795/5 — Kaufland Rimavská Sobota (scan photos 2075_3 & 2075_6):
        // modern silver-grey sandwich-panel hypermarket with iconic red parapet fascia
        // and glazed red main entrance portal (h=8.2 m matches SRF1 roof level).
        b.civicFix90 = true;
        b.c = 'commercial';
        b.h = 8.2;
        b.rf = { m: 'flat' };
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 8.2 };
        delete b.rise;
        delete b.surveyRidge;
        delete b.orthoRoofRgb;
        break;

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
        // Dukel. hrdinov 973/32 (scan photo 2874_14): warm beige plaster, brown-red roof.
        b.r = 'roofTerra';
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
        b.rf = { m: 'hip', e: b.p };
        b.r = 'roofSlate';
        b.surveyRidge = 6.40;
        b.rise = 2.05;
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 4.35 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#bcbec4']));
        delete b.orthoRoofRgb;
        break;

      case 3207:
        // súp. č. 6092 (scan photo 3207_0 & 10,144 non-veg SRF1 pts: p90=12.68 m):
        // 3-storey warm sand-apricot residential block with recessed wooden loggias
        // (previously under-tall at 4.84 m).
        b.h = 9.20;
        b.rf = { m: 'hip', e: b.p };
        b.surveyRidge = 12.65;
        b.rise = 3.45;
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 9.20 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#d9b991']));
        break;

      case 3338:
        // súp. č. 2694 at Rožňavská roundabout (scan photo 3338_3 & 1,822 non-veg SRF1 pts: p90=8.69 m):
        // 2-storey warm sand-beige residential house with pitched roof (previously defaulted to 3.80 m).
        b.h = 6.35;
        b.rf = { m: 'hip', e: b.p };
        b.surveyRidge = 8.85;
        b.rise = 2.50;
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 6.35 };
        b.sectionPaint = Object.fromEntries(b.p.map((_, j) => [j, '#b8a586']));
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

      default:
        break;
    }
  }
}

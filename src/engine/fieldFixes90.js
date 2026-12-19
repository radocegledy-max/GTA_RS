// Field-verified and SRF1-measured corrections for misclassified buildings
// around Štadión, Mestská záhrada, and Športová.

export function prepareFieldFixes90(models) {
  for (const b of models) {
    switch (b.i) {
      case 841:
        // Štadion 1083/3: previously defaulted to a 13.8 m 4-storey mansard cinziak.
        // Registered SRF1 cloud (1,292 pts) proves H p90=5.28 m, p98=8.16 m -> flat-roof
        // 2-storey stadium clubhouse/tribune building.
        b.c = 'commercial';
        b.h = 7.4;
        b.rf = { m: 'flat' };
        b.w = 'modernPlaster';
        b.r = 'roofBitumen';
        b.calibrated = false;
        b.estimate = { source: 'scan', h: 7.4 };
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

      default:
        break;
    }
  }
}

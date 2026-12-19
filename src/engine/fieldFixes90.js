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

      default:
        break;
    }
  }
}

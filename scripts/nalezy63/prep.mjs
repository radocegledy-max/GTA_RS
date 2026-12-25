// Models as the game prepares them before drawing (same order as src/main.js). Tool for scripts/nalezy63/.
import {readFileSync} from 'node:fs';
import {DemField} from '../../src/engine/dem.js';
import {useMeasuredHeights} from '../../src/engine/surveyHeights.js';
import {applyHeights} from '../../src/engine/heights.js';
import {addOutbuildings} from '../../src/engine/outbuildings.js';
import {useAerialGround} from '../../src/engine/aerialGround.js';
import {useAerialBuildings} from '../../src/engine/aerialBuildings.js';
import {useRoofFixes53} from '../../src/engine/roofFixes53.js';
import {useRoofFixes54} from '../../src/engine/roofFixes54.js';
import {useHandModels56} from '../../src/engine/handModels56.js';
import {useRoofFixes58} from '../../src/engine/roofFixes58.js';
import {useDepot63} from '../../src/engine/depot63.js';
import {applyFootprintShifts54} from '../../src/engine/footprintShifts54.js';
const read=n=>JSON.parse(readFileSync(new URL(`../../public/data/${n}.json`,import.meta.url)));
export function prepare(){
  const models=read('rs-buildings-3d'),dem=new DemField(read('rimavska-sobota-dem')),osm=read('rimavska-sobota-osm');
  applyFootprintShifts54(models,dem);
  addOutbuildings(models,osm.buildings,dem);
  useMeasuredHeights(models,read('rs-bu'),read('rs-scan-facades').facades,read('rs-height-estimates'));
  applyHeights(models);
  useAerialGround(dem,models);
  useAerialBuildings(models);
  useRoofFixes53(models);
  useRoofFixes54(models);
  useHandModels56(models);
  useRoofFixes58(models);
  useDepot63(models);
  return {models,dem};
}

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildCityRoadGraph, createCityAutoDrive90 } from '../src/engine/cityAutoDrive90.js';

const osm = JSON.parse(fs.readFileSync('public/data/rimavska-sobota-osm.json', 'utf8'));
const westRoads = JSON.parse(fs.readFileSync('src/data/sobotka-roads.json', 'utf8'));
const kurinec = JSON.parse(fs.readFileSync('src/data/kurinec-osm.json', 'utf8'));
const allOsmRoads = [...osm.roads, ...westRoads.roads];

test('city road graph connects Centrum, Západ, Rimava, Sobôtka and Kurinec', () => {
  const graph = buildCityRoadGraph(allOsmRoads, kurinec.roads);
  assert.ok(graph.nodes.length > 250, `expected >250 nodes, got ${graph.nodes.length}`);
  assert.ok(graph.edges.length > 350, `expected >350 edges, got ${graph.edges.length}`);
  assert.ok(graph.totalLengthM > 35000, `expected >35 km total roads, got ${(graph.totalLengthM / 1000).toFixed(1)} km`);

  const districts = new Set(graph.edges.map(e => e.district));
  for (const d of ['Centrum mesta', 'Sídlisko Západ', 'Sídlisko Rimava', 'Sobôtka', 'Kurinec – Zelená voda']) {
    assert.ok(districts.has(d), `expected district ${d} in connected graph, found: ${[...districts].join(', ')}`);
  }
});

test('autonomous car drives smoothly without repeating streets or stalling', () => {
  const driver = createCityAutoDrive90(allOsmRoads, kurinec.roads);
  const car = {
    pos: { x: -348.5, y: 210, z: -83.0 },
    heading: 0.84,
    speed: 0,
    steerAngle: 0,
    spec: { wheelbase: 2.68, topKmh: 220 },
  };
  assert.equal(driver.start(car), true);

  let nonTransitTransitions = 0;
  let totalTransitions = 0;
  let prevEdgeCount = driver.getStats().visitedEdges;
  let prevStreet = driver.getStats().streetName;

  // Simulate 5,000 frames (~166 seconds of driving at 30 Hz)
  for (let i = 0; i < 5000; i++) {
    driver.step(car, 1 / 30, null);
    assert.ok(Number.isFinite(car.pos.x) && Number.isFinite(car.pos.z) && Number.isFinite(car.heading), 'finite pose');
    const st = driver.getStats();
    if (st.visitedEdges > prevEdgeCount) {
      nonTransitTransitions += st.visitedEdges - prevEdgeCount;
      totalTransitions += st.visitedEdges - prevEdgeCount;
      prevEdgeCount = st.visitedEdges;
    } else if (st.streetName !== prevStreet) {
      totalTransitions++;
      prevStreet = st.streetName;
    }
  }

  const finalStats = driver.getStats();
  assert.ok(finalStats.visitedEdges >= 20, `expected >=20 unique edges visited, got ${finalStats.visitedEdges}`);
  assert.ok(finalStats.drivenKm >= 1.5, `expected >=1.5 km driven, got ${finalStats.drivenKm.toFixed(2)} km`);
  assert.ok(finalStats.visitedKm >= finalStats.drivenKm * 0.60,
    `expected non-repeating efficiency >=60%, got visited=${finalStats.visitedKm.toFixed(2)} km / driven=${finalStats.drivenKm.toFixed(2)} km`);

  // Verify jumpToNextDistrict moves to a different district
  const prevDist = finalStats.district;
  assert.equal(driver.jumpToNextDistrict(car), true);
  assert.notEqual(driver.getStats().district, prevDist, 'jumpToNextDistrict should change district');
});

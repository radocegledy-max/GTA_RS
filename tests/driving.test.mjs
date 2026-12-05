import { describe, it, expect, beforeAll } from 'vitest';
import * as THREE from 'three';
import { Dem } from '../src/core/dem.js';
import { createPhysics, STEP } from '../src/physics/physics.js';
import { createVehicle } from '../src/actors/vehicle.js';

const engine = { scene: new THREE.Scene() };

async function flatWorld() {
  const physics = await createPhysics();
  physics.setTerrain(new Dem({ size: 65, span: 2048, heights: new Float32Array(65 * 65) }));
  physics.world.step();
  return physics;
}

function run(physics, car, seconds, throttle, steer, handbrake = false) {
  car.command(throttle, steer, handbrake);
  for (let i = 0; i < seconds / STEP; i++) {
    car.step(STEP);
    physics.world.step();
  }
  car.update(1);
}

describe('vehicle', () => {
  let physics;
  beforeAll(async () => {
    physics = await flatWorld();
  });

  it('settles on its wheels and stays parked', () => {
    const car = createVehicle({ engine, physics, x: 3.3, z: 5.1 });
    run(physics, car, 3, 0, 0);
    const t = car.body.translation();
    expect(t.y).toBeGreaterThan(0.55);
    expect(t.y).toBeLessThan(0.95);
    expect(Math.hypot(t.x - 3.3, t.z - 5.1)).toBeLessThan(0.3);
  });

  it('accelerates forward along +Z, brakes, and reverses', () => {
    const car = createVehicle({ engine, physics, x: 103.3, z: 5.1 });
    car.setDriven(true);
    run(physics, car, 1, 0, 0);
    run(physics, car, 6, 1, 0);
    expect(car.speed).toBeGreaterThan(14);
    expect(car.speed).toBeLessThan(40);
    expect(car.body.translation().z).toBeGreaterThan(40);
    expect(Math.abs(car.body.translation().x - 103.3)).toBeLessThan(2);
    run(physics, car, 5, -1, 0);
    expect(car.speed).toBeLessThan(1);
    run(physics, car, 3, -1, 0);
    expect(car.speed).toBeLessThan(-2);
  });

  it('turns right when steering right', () => {
    const car = createVehicle({ engine, physics, x: 303.3, z: 5.1 });
    car.setDriven(true);
    run(physics, car, 1, 0, 0);
    run(physics, car, 2.5, 0.6, 0);
    const before = car.heading;
    run(physics, car, 1.5, 0.4, 1);
    // Facing +Z (south), the driver's right is -X: heading (atan2(x, z)) must decrease.
    let d = car.heading - before;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    expect(d).toBeLessThan(-0.3);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(car.root.quaternion);
    expect(up.y).toBeGreaterThan(0.9);
  });

  it('reaches a sane top speed', () => {
    const car = createVehicle({ engine, physics, x: -503.3, z: -900.1 });
    car.setDriven(true);
    run(physics, car, 1, 0, 0);
    run(physics, car, 40, 1, 0);
    const kmh = car.speed * 3.6;
    expect(kmh).toBeGreaterThan(120);
    expect(kmh).toBeLessThan(200);
  });
});

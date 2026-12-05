/**
 * Drivable car: a dynamic rigid body on four ray-cast wheels (suspension, engine, brakes, steering).
 * The model is a generic, unbranded hatchback built from primitives; local +Z is forward.
 */
import * as THREE from 'three';

const WHEEL_RADIUS = 0.32;
const HARDPOINT_Y = -0.12;
const REST = 0.3;
const TRACK = 0.78;
const AXLE = 1.3;
const MASS = 1250;
const POWER = 95000; // W
const MAX_DRIVE = 5200; // N
const MAX_STEER = 0.6;

function buildModel(color) {
  const group = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, metalness: 0.25, clearcoat: 0.9, clearcoatRoughness: 0.15 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x10161c, roughness: 0.06, metalness: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x16171a, roughness: 0.8 });
  const rim = new THREE.MeshStandardMaterial({ color: 0xb9bcc2, roughness: 0.35, metalness: 0.8 });

  const extrude = (pts, width, mat) => {
    const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: width - 0.12, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 8 });
    geo.translate(0, 0, -(width - 0.12) / 2);
    geo.rotateY(-Math.PI / 2); // shape x -> +z (forward), extrusion -> x (width)
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    return mesh;
  };

  // Lower body up to the belt line.
  group.add(extrude([[-2.0, -0.46], [-2.06, -0.2], [-2.0, 0.14], [-1.7, 0.2], [1.0, 0.2], [1.95, 0.02], [2.06, -0.2], [2.0, -0.46]], 1.72, paint));
  // Greenhouse (glass), slightly narrower, with a painted roof on top.
  group.add(extrude([[-1.86, 0.18], [-1.3, 0.6], [0.3, 0.6], [0.98, 0.18]], 1.5, glass));
  const roof = extrude([[-1.36, 0.585], [-1.26, 0.66], [0.26, 0.66], [0.38, 0.585]], 1.44, paint);
  group.add(roof);
  for (const z of [-0.45, 0.42]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.53, 0.44, 0.09), paint);
    pillar.position.set(0, 0.39, z);
    group.add(pillar);
  }

  const lamp = (x, z, c, e) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.06), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: e, roughness: 0.3 }));
    m.position.set(x, -0.02, z);
    group.add(m);
    return m;
  };
  const head = [lamp(-0.56, 2.03, 0xfff3d6, 0.4), lamp(0.56, 2.03, 0xfff3d6, 0.4)];
  const tail = [lamp(-0.58, -2.04, 0xff2a1a, 0.5), lamp(0.58, -2.04, 0xff2a1a, 0.5)];
  for (const z of [2.04, -2.05]) {
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.16, 0.1), dark);
    bumper.position.set(0, -0.36, z);
    group.add(bumper);
  }

  const beam = new THREE.SpotLight(0xfff1d0, 0, 70, 0.55, 0.6, 1.4);
  beam.position.set(0, 0.1, 1.9);
  beam.target.position.set(0, -0.6, 14);
  group.add(beam, beam.target);

  const tyreGeo = new THREE.CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, 0.22, 20);
  tyreGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(WHEEL_RADIUS * 0.62, WHEEL_RADIUS * 0.62, 0.23, 12);
  hubGeo.rotateZ(Math.PI / 2);
  const wheels = [];
  for (let i = 0; i < 4; i++) {
    const w = new THREE.Group();
    const spin = new THREE.Group();
    const tyre = new THREE.Mesh(tyreGeo, dark);
    tyre.castShadow = true;
    spin.add(tyre, new THREE.Mesh(hubGeo, rim));
    w.add(spin);
    w.userData.spin = spin;
    group.add(w);
    wheels.push(w);
  }
  return { group, wheels, head, tail, beam };
}

export function createVehicle({ engine, physics, x, z, heading = 0, color = 0x9aa3ad, name = 'Auto' }) {
  const { RAPIER, world } = physics;
  const y = (physics.groundBelow(x, 500, z) ?? 0) + 0.95;
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), heading);

  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y, z)
      .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
      .setAdditionalMassProperties(MASS, { x: 0, y: -0.38, z: 0.05 }, { x: 1750, y: 1900, z: 480 }, { x: 0, y: 0, z: 0, w: 1 })
      .setLinearDamping(0.02)
      .setAngularDamping(0.35)
      .setCanSleep(true)
  );
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.84, 0.36, 2.02).setTranslation(0, 0.02, 0).setDensity(1).setFriction(0.35).setRestitution(0.1), body);
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.72, 0.22, 1.0).setTranslation(0, 0.44, -0.45).setDensity(1).setFriction(0.35), body);

  const vc = world.createVehicleController(body);
  vc.indexUpAxis = 1;
  vc.setIndexForwardAxis = 2;
  const anchors = [[-TRACK, AXLE], [TRACK, AXLE], [-TRACK, -AXLE], [TRACK, -AXLE]];
  anchors.forEach(([ax, az], i) => {
    vc.addWheel({ x: ax, y: HARDPOINT_Y, z: az }, { x: 0, y: -1, z: 0 }, { x: -1, y: 0, z: 0 }, REST, WHEEL_RADIUS);
    vc.setWheelSuspensionStiffness(i, 34);
    vc.setWheelSuspensionCompression(i, 4.2);
    vc.setWheelSuspensionRelaxation(i, 5.4);
    vc.setWheelMaxSuspensionTravel(i, 0.22);
    vc.setWheelMaxSuspensionForce(i, 60000);
    vc.setWheelFrictionSlip(i, i < 2 ? 2.1 : 1.95);
    vc.setWheelSideFrictionStiffness(i, 1.0);
    vc.setWheelBrake(i, 60);
  });

  const model = buildModel(color);
  model.group.name = `vehicle:${name}`;
  engine.scene.add(model.group);

  const pos = new THREE.Vector3(x, y, z);
  const quat = q.clone();
  const tq = new THREE.Quaternion();
  const fwd = new THREE.Vector3();
  let driven = false;
  let throttle = 0, steerIn = 0, handbrake = false;
  let steer = 0;
  let speed = 0;
  let lights = false;

  return {
    name,
    body,
    root: model.group,
    pos,
    get speed() {
      return speed;
    },
    get heading() {
      fwd.set(0, 0, 1).applyQuaternion(quat);
      return Math.atan2(fwd.x, fwd.z);
    },
    get driven() {
      return driven;
    },

    setDriven(on) {
      driven = on;
      throttle = steerIn = 0;
      handbrake = false;
      model.beam.intensity = lights && on ? 220 : 0;
      body.wakeUp();
    },

    /** throttle -1..1 (negative = brake / reverse), steer -1..1 (positive = right). */
    command(t, s, hb) {
      throttle = t;
      steerIn = s;
      handbrake = hb;
    },

    step(dt) {
      speed = vc.currentVehicleSpeed();
      let drive = 0, brake = 0;
      if (!driven) {
        brake = 60;
      } else if (throttle > 0.02) {
        if (speed < -1) brake = 45 * throttle;
        else drive = Math.min(MAX_DRIVE, POWER / Math.max(Math.abs(speed), 4)) * throttle;
      } else if (throttle < -0.02) {
        if (speed > 1.2) brake = 55 * -throttle;
        else if (speed > -9) drive = MAX_DRIVE * 0.55 * throttle;
      } else {
        brake = 1.2; // rolling resistance / engine braking
      }
      // Aerodynamic drag caps the top speed at roughly 170 km/h.
      if (driven && Math.abs(speed) > 1) {
        const v = body.linvel();
        const k = -0.42 * Math.hypot(v.x, v.z) * dt;
        body.applyImpulse({ x: v.x * k, y: 0, z: v.z * k }, true);
      }
      const limit = MAX_STEER / (1 + Math.abs(speed) * 0.085);
      steer += (-steerIn * limit - steer) * (1 - Math.exp(-9 * dt));
      vc.setWheelSteering(0, steer);
      vc.setWheelSteering(1, steer);
      for (let i = 0; i < 4; i++) {
        vc.setWheelEngineForce(i, drive / 4);
        vc.setWheelBrake(i, i >= 2 && handbrake ? 140 : brake * (i < 2 ? 1 : 0.7));
        vc.setWheelFrictionSlip(i, i >= 2 && handbrake ? 0.9 : i < 2 ? 2.1 : 1.95);
      }
      if (driven || !body.isSleeping()) vc.updateVehicle(dt);
    },

    update(dt) {
      const t = body.translation();
      const r = body.rotation();
      const k = 1 - Math.exp(-28 * dt);
      pos.set(pos.x + (t.x - pos.x) * k, pos.y + (t.y - pos.y) * k, pos.z + (t.z - pos.z) * k);
      quat.slerp(tq.set(r.x, r.y, r.z, r.w), k);
      model.group.position.copy(pos);
      model.group.quaternion.copy(quat);
      for (let i = 0; i < 4; i++) {
        const w = model.wheels[i];
        const len = vc.wheelSuspensionLength(i) ?? REST;
        w.position.set(anchors[i][0], HARDPOINT_Y - len, anchors[i][1]);
        w.rotation.y = i < 2 ? vc.wheelSteering(i) || 0 : 0;
        w.userData.spin.rotation.x = vc.wheelRotation(i) || 0;
      }
      const braking = driven && ((throttle < -0.02 && speed > 1) || handbrake);
      for (const l of model.tail) l.material.emissiveIntensity = braking ? 2.6 : 0.5;
    },

    setLights(on) {
      lights = on;
      for (const l of model.head) l.material.emissiveIntensity = on ? 3.5 : 0.4;
      model.beam.intensity = on && driven ? 220 : 0;
    },

    /** Put the car back on its wheels where it is (after a roll-over or getting stuck). */
    recover() {
      const t = body.translation();
      const h = this.heading;
      const ground = physics.groundBelow(t.x, t.y + 3, t.z) ?? t.y;
      const up = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), h);
      body.setTranslation({ x: t.x, y: ground + 1.1, z: t.z }, true);
      body.setRotation({ x: up.x, y: up.y, z: up.z, w: up.w }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    },

    teleport(nx, nz, h = 0) {
      const ground = physics.groundBelow(nx, 500, nz) ?? 0;
      const up = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), h);
      body.setTranslation({ x: nx, y: ground + 1.0, z: nz }, true);
      body.setRotation({ x: up.x, y: up.y, z: up.z, w: up.w }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      pos.set(nx, ground + 1.0, nz);
      quat.copy(up);
    },
  };
}

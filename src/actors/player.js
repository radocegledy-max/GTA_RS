/**
 * The player on foot: a kinematic capsule driven by Rapier's character controller
 * (slides along walls, climbs kerbs and steps, sticks to slopes) plus an animated figure.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const HALF_HEIGHT = 0.55;
const RADIUS = 0.3;
const CENTRE = HALF_HEIGHT + RADIUS;
const WALK = 2.6;
const RUN = 6.8;
const GRAVITY = 22;
const JUMP = 6.2;

export async function createPlayer({ engine, physics, spawn }) {
  const { RAPIER, world } = physics;
  const root = new THREE.Group();
  root.name = 'player';
  engine.scene.add(root);

  const gltf = await new GLTFLoader().loadAsync('/models/mannequin.glb');
  const model = gltf.scene;
  model.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.frustumCulled = false;
      // Neutral figure: the stock mannequin colours read as bare skin under daylight.
      o.material = new THREE.MeshStandardMaterial({ color: /joint/i.test(o.material.name) ? 0x2c3640 : 0xd9dde2, roughness: 0.6 });
    }
  });
  root.add(model);
  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  for (const name of ['idle', 'walk', 'run']) {
    const clip = THREE.AnimationClip.findByName(gltf.animations, name);
    actions[name] = mixer.clipAction(clip);
    actions[name].play();
    actions[name].setEffectiveWeight(name === 'idle' ? 1 : 0);
  }

  const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(spawn.x, spawn.y + CENTRE, spawn.z));
  const collider = world.createCollider(RAPIER.ColliderDesc.capsule(HALF_HEIGHT, RADIUS), body);
  const controller = world.createCharacterController(0.03);
  controller.enableAutostep(0.4, 0.2, true);
  controller.enableSnapToGround(0.35);
  controller.setMaxSlopeClimbAngle(THREE.MathUtils.degToRad(52));
  controller.setMinSlopeSlideAngle(THREE.MathUtils.degToRad(60));
  controller.setApplyImpulsesToDynamicBodies(true);
  controller.setCharacterMass(80);

  const pos = new THREE.Vector3(spawn.x, spawn.y, spawn.z);
  const vel = new THREE.Vector3();
  let vy = 0;
  let grounded = true;
  let heading = spawn.heading || 0;
  let active = true;
  let wish = { x: 0, z: 0, run: false, jump: false };
  const weights = { idle: 1, walk: 0, run: 0 };

  root.position.copy(pos);
  root.rotation.y = heading;

  return {
    root,
    pos,
    get heading() {
      return heading;
    },
    get speed() {
      return Math.hypot(vel.x, vel.z);
    },
    get active() {
      return active;
    },

    /** Set what the player wants to do this frame. (x, z) is a world-space direction, length 0..1. */
    command(x, z, run, jump) {
      wish = { x, z, run, jump };
    },

    /** Fixed-rate physics step. */
    step(dt) {
      if (!active) return;
      const target = wish.run ? RUN : WALK;
      const ax = wish.x * target, az = wish.z * target;
      const k = grounded ? 1 - Math.exp(-12 * dt) : 1 - Math.exp(-2.5 * dt);
      vel.x += (ax - vel.x) * k;
      vel.z += (az - vel.z) * k;
      if (grounded) {
        vy = wish.jump ? JUMP : -2;
      } else {
        vy = Math.max(vy - GRAVITY * dt, -50);
      }
      controller.computeColliderMovement(collider, { x: vel.x * dt, y: vy * dt, z: vel.z * dt });
      const m = controller.computedMovement();
      grounded = controller.computedGrounded();
      const t = body.translation();
      body.setNextKinematicTranslation({ x: t.x + m.x, y: t.y + m.y, z: t.z + m.z });
      // What actually happened (walls shorten the move) drives the animation.
      vel.x = m.x / dt;
      vel.z = m.z / dt;
      pos.set(t.x + m.x, t.y + m.y - CENTRE, t.z + m.z);
    },

    /** Per-frame visuals. */
    update(dt) {
      if (!active) return;
      const speed = Math.hypot(vel.x, vel.z);
      if (speed > 0.3) {
        const want = Math.atan2(vel.x, vel.z);
        let d = want - heading;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        heading += d * (1 - Math.exp(-12 * dt));
      }
      root.position.lerp(pos, 1 - Math.exp(-30 * dt));
      root.rotation.y = heading;
      const want = { idle: speed < 0.3 ? 1 : 0, walk: speed >= 0.3 && speed < 4 ? 1 : 0, run: speed >= 4 ? 1 : 0 };
      for (const name of Object.keys(weights)) {
        weights[name] += (want[name] - weights[name]) * (1 - Math.exp(-9 * dt));
        actions[name].setEffectiveWeight(weights[name]);
      }
      actions.walk.timeScale = THREE.MathUtils.clamp(speed / 1.7, 0.6, 1.8);
      actions.run.timeScale = THREE.MathUtils.clamp(speed / 5.2, 0.8, 1.5);
      mixer.update(dt);
    },

    teleport(x, y, z, newHeading = heading) {
      pos.set(x, y, z);
      vel.set(0, 0, 0);
      vy = 0;
      heading = newHeading;
      body.setTranslation({ x, y: y + CENTRE, z }, true);
      root.position.copy(pos);
      root.rotation.y = heading;
    },

    /** Hide and disable (while driving) or bring back. */
    setActive(on) {
      active = on;
      root.visible = on;
      collider.setEnabled(on);
    },
  };
}

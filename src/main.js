/**
 * Virtuálna Sobota — entry point. Wires the engine, the layered world, the actors, the ad system
 * and the interface together. Game rules live in the modules; this file is only the conductor.
 */
import * as THREE from 'three';
import { createEngine, pickQuality } from './core/engine.js';
import { createInput } from './core/input.js';
import { makeGeo } from './core/geo.js';
import { createSky } from './env/sky.js';
import { createPhysics } from './physics/physics.js';
import { createBaseLayer } from './world/baseLayer.js';
import { loadLayers } from './world/layers.js';
import { createMemorials } from './world/memorials.js';
import { createPlayer } from './actors/player.js';
import { createVehicle } from './actors/vehicle.js';
import { loadAds, createAdSurfaces } from './ads/slots.js';
import { createAdTracker } from './ads/tracker.js';
import { createAdEditor } from './ads/editor.js';
import { loadNav } from './ui/navdata.js';
import { createHud } from './ui/hud.js';
import { createMap } from './ui/map.js';
import './ui/styles.css';

const $ = (id) => document.getElementById(id);
const status = (text) => ($('boot-status').textContent = text);

async function boot() {
  // ?world=<name> loads /world/<name>.json instead of the live manifest (staging a new capture).
  const worldName = new URLSearchParams(location.search).get('world') || '';
  const manifestUrl = /^[a-z0-9_-]{1,40}$/i.test(worldName) ? `/world/${worldName}.json` : '/world/world.json';
  const manifest = await (await fetch(manifestUrl)).json();
  document.title = `${manifest.name} — ${manifest.city}`;
  const geo = makeGeo(manifest.origin);
  const engine = createEngine($('scene'), pickQuality());
  const input = createInput($('scene'));
  document.body.classList.toggle('touch', input.isTouch);

  status('Spúšťam fyziku…');
  const physics = await createPhysics();
  const sky = createSky(engine);

  status('Načítavam mesto…');
  const baseDef = manifest.layers.find((l) => l.type === 'base');
  const base = await createBaseLayer({ url: baseDef.url, engine, physics });
  const nav = await loadNav(baseDef.url.replace('index.json', base.index.nav));

  const ctx = { engine, physics, geo, dem: base.dem, onError: (layer) => hud.toast(`Vrstvu „${layer.id}“ sa nepodarilo načítať`, 6) };
  const hud = createHud(nav);
  const artifacts = manifest.artifacts ? await fetch(manifest.artifacts).then((r) => (r.ok ? r.json() : [])).catch(() => []) : [];
  const layers = await loadLayers([...manifest.layers, ...artifacts.map((a) => ({ type: 'model', ...a }))], ctx);

  // Collision only exists for loaded chunks: wait for the ground under the spawn point.
  const spawn = manifest.spawn;
  for (let i = 0; i < 600; i++) {
    base.update(spawn);
    if (base.readyAt(spawn.x, spawn.z) && base.pending < 6) break;
    await new Promise((r) => setTimeout(r, 50));
  }
  physics.world.step();

  status('Pripravujem postavu a vozidlá…');
  const groundAt = (x, z) => physics.groundBelow(x, 600, z) ?? base.dem.heightAt(x, z);
  const player = await createPlayer({ engine, physics, spawn: { ...spawn, y: groundAt(spawn.x, spawn.z) } });
  const paint = [0xb23a31, 0x2f5d8a, 0xd9d6cf, 0x3d4a3f];
  const vehicles = paint.map((color, i) => {
    const a = spawn.heading + Math.PI / 2;
    return createVehicle({
      engine, physics, color, name: `Auto ${i + 1}`,
      x: spawn.x + Math.sin(a) * (4 + i * 3.2) + Math.sin(spawn.heading) * 7,
      z: spawn.z + Math.cos(a) * (4 + i * 3.2) + Math.cos(spawn.heading) * 7,
      heading: spawn.heading,
    });
  });
  createMemorials({ engine, physics, nav, artifacts });

  const adData = await loadAds(manifest.ads);
  const surfaces = createAdSurfaces({ engine, physics, data: adData });
  const tracker = createAdTracker({ engine, physics, surfaces });

  // ---------------------------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------------------------
  let car = null;
  let camYaw = spawn.heading;
  let camPitch = 0.22;
  let camDist = 5.2;
  let camMode = 0;
  let started = false;
  const focus = new THREE.Vector3();
  const camTarget = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const camDir = new THREE.Vector3();
  const active = () => (car ? car.pos : player.pos);

  function nearestVehicle(max = 4.2) {
    let best = null;
    for (const v of vehicles) {
      const d = v.pos.distanceTo(player.pos);
      if (d < max) {
        max = d;
        best = v;
      }
    }
    return best;
  }

  function enter(v) {
    car = v;
    v.setDriven(true);
    player.setActive(false);
    camYaw = v.heading;
    hud.toast('W/S plyn a brzda · A/D riadenie · medzerník ručná brzda · E vystúpiť · R postaviť na kolesá', 5);
  }

  function exit() {
    const v = car;
    if (Math.abs(v.speed) > 3) return hud.toast('Najprv zastav');
    const h = v.heading;
    const x = v.pos.x + Math.cos(h) * 1.9, z = v.pos.z - Math.sin(h) * 1.9; // driver's side (left)
    v.setDriven(false);
    car = null;
    player.setActive(true);
    player.teleport(x, groundAt(x, z) + 0.05, z, h);
  }

  function travel(x, z, label) {
    const half = base.index.span / 2 - 20;
    x = THREE.MathUtils.clamp(x, -half, half);
    z = THREE.MathUtils.clamp(z, -half, half);
    if (car) car.teleport(x, z, car.heading);
    else player.teleport(x, groundAt(x, z) + 0.3, z);
    map.toggle(false);
    hud.toast(`Presun: ${label}`);
    settle();
  }

  // After a long jump the chunk under the player is not loaded yet: hold physics until it is.
  let frozen = false;
  function settle() {
    frozen = true;
  }

  const map = createMap(nav, {
    span: base.index.span / 2,
    onTravel: travel,
    getPlayer: active,
    getSlots: () => adData.slots,
  });
  const editor = createAdEditor({
    engine, physics, surfaces, tracker, hud,
    getPose: () => ({ pos: active(), yaw: camYaw }),
    raycastRoots: () => [base.root, ...layers.loaded.map((l) => l.object)],
  });

  input.on('interact', () => {
    if (!started) return;
    if (car) return exit();
    const v = nearestVehicle();
    if (v) enter(v);
  });
  input.on('map', () => started && map.toggle());
  input.on('close', () => {
    map.toggle(false);
    editor.toggle(false);
  });
  input.on('camera', () => {
    camMode = (camMode + 1) % 3;
    camDist = [5.2, 9, 2.4][camMode];
  });
  input.on('time', () => {
    sky.setHour({ 14: 17.5, 17.5: 22, 22: 8, 8: 14 }[sky.state.hour] ?? 14);
  });
  input.on('ads', () => started && editor.toggle());
  input.on('reset', () => car && car.recover());

  sky.onChange((s) => {
    base.materials.setNight(s.night);
    surfaces.setNight(s.night);
    for (const v of vehicles) v.setLights(s.night > 0.4);
    hud.setClock(s.hour);
  });

  // Click an ad to open the advertiser's link.
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downAt = null;
  $('scene').addEventListener('pointerdown', (e) => (downAt = [e.clientX, e.clientY]));
  $('scene').addEventListener('pointerup', (e) => {
    if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6 || !started) return;
    pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    raycaster.setFromCamera(pointer, engine.camera);
    if (editor.open && editor.pick(raycaster)) return;
    const hit = raycaster.intersectObjects(surfaces.faces(), false)[0];
    if (!hit || hit.distance > 60) return;
    const entry = surfaces.entries.get(hit.object.userData.slotId);
    tracker.click(entry.slot.id);
    if (entry.campaign?.url) window.open(entry.campaign.url, '_blank', 'noopener');
    else hud.toast('Voľná reklamná plocha — dá sa prenajať');
  });

  // ---------------------------------------------------------------------------------------------
  // Frame
  // ---------------------------------------------------------------------------------------------
  let streamIn = 0;
  engine.onUpdate((dt) => {
    input.poll();
    const look = input.takeLook();
    const s = input.state;
    const blocked = !started || map.open;

    camYaw -= look.dx * 0.0042;
    camPitch = THREE.MathUtils.clamp(camPitch + look.dy * 0.003, -0.25, 1.45);
    camDist = THREE.MathUtils.clamp(camDist + look.zoom * 0.6, 1.6, 400);

    if (car) {
      car.command(blocked ? 0 : s.moveY, blocked ? 0 : s.moveX, !blocked && s.handbrake);
      // Ease the camera back behind the car while driving and not looking around.
      if (Math.abs(car.speed) > 2 && Math.abs(look.dx) < 0.5) {
        let d = car.heading + (car.speed < -1 ? Math.PI : 0) - camYaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        camYaw += d * (1 - Math.exp(-2.2 * dt));
      }
    } else {
      const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
      let mx = fx * s.moveY - fz * s.moveX;
      let mz = fz * s.moveY + fx * s.moveX;
      const len = Math.hypot(mx, mz);
      if (len > 1) {
        mx /= len;
        mz /= len;
      }
      player.command(blocked ? 0 : mx, blocked ? 0 : mz, s.run, !blocked && s.jump);
    }

    const pos = active();
    if ((streamIn -= dt) <= 0) {
      streamIn = 0.2;
      base.update(pos);
      if (frozen && base.readyAt(pos.x, pos.z)) frozen = false;
    }
    if (!frozen) {
      physics.update(dt, (h) => {
        player.step(h);
        for (const v of vehicles) v.step(h);
      });
    }
    player.update(dt);
    for (const v of vehicles) v.update(dt);

    // Fell out of the world (bad capture collision, physics glitch): put the actor back on the ground.
    if (pos.y < base.dem.heightAt(pos.x, pos.z) - 30) {
      if (car) car.recover();
      else player.teleport(pos.x, base.dem.heightAt(pos.x, pos.z) + 1, pos.z);
    }

    // Camera: orbit around the actor, pulled in when something is in the way.
    focus.copy(pos);
    camTarget.set(pos.x, pos.y + (car ? 1.0 : 1.55), pos.z);
    const dist = camMode === 2 && car ? 0.01 : camDist * (car ? 1.35 : 1);
    camDir.set(-Math.sin(camYaw) * Math.cos(camPitch), Math.sin(camPitch), -Math.cos(camYaw) * Math.cos(camPitch));
    const hit = physics.raycast(camTarget, camDir, dist + 0.3, car ? car.body : undefined);
    const safe = hit && !(hit.distance < 0.4 && !car) ? Math.max(0.5, hit.distance - 0.3) : dist;
    camPos.copy(camTarget).addScaledVector(camDir, Math.min(dist, safe));
    engine.camera.position.lerp(camPos, 1 - Math.exp(-18 * dt));
    engine.camera.lookAt(camTarget);

    sky.update(focus);
    layers.update(dt);
    if (started) tracker.update(dt, car ? car.body : undefined);
    editor.update(dt);

    document.body.classList.toggle('driving', !!car);
    const near = !car && started ? nearestVehicle() : null;
    hud.prompt(near ? (input.isTouch ? 'Nastúpiť' : 'E — nastúpiť') : car && Math.abs(car.speed) < 3 && input.isTouch ? 'Vystúpiť' : '');
    hud.update(dt, {
      x: pos.x, z: pos.z, yaw: camYaw, driving: !!car,
      speedKmh: car ? car.speed * 3.6 : 0, fps: engine.stats.fps, slots: adData.slots,
    });
  });

  engine.start();
  window.__sobota = { cam: (yaw, pitch, dist) => { camYaw = yaw; camPitch = pitch; camDist = dist; }, exit, engine, physics, base, player, vehicles, surfaces, tracker, sky, travel, layers, enter, editor, manifest };

  const s = base.index.stats;
  status(`${s.buildings.toLocaleString('sk')} budov · ${s.trees.toLocaleString('sk')} stromov · ${s.roadKm} km ciest`);
  $('boot-start').disabled = false;
  $('boot-start').addEventListener('click', () => {
    started = true;
    document.body.classList.add('playing');
    hud.toast(input.isTouch ? 'Ľavý palec: pohyb · pravý: rozhliadanie' : 'WASD pohyb · Shift beh · myš (ťahaním) rozhliadanie · M mapa · T čas · B reklamné plochy', 7);
  });
  if (new URLSearchParams(location.search).has('autostart')) $('boot-start').click();
}

boot().catch((err) => {
  console.error(err);
  status(`Chyba pri štarte: ${err.message}`);
});

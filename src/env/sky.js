/**
 * Sky, sun, ambient light and fog driven by one number: the hour of day.
 * The physical sky is also baked into the environment map so every material is lit by it.
 */
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

const tmp = new THREE.Vector3();

export function createSky(engine) {
  const { scene, renderer, camera, quality } = engine;

  const sky = new Sky();
  sky.scale.setScalar(20000);
  sky.material.uniforms.turbidity.value = 3.2;
  sky.material.uniforms.rayleigh.value = 1.1;
  sky.material.uniforms.mieCoefficient.value = 0.004;
  sky.material.uniforms.mieDirectionalG.value = 0.82;
  // The analytic sky goes pure black once the sun is down; add a faint night-sky tint on top.
  const nightTint = { value: new THREE.Color(0, 0, 0) };
  sky.material.uniforms.nightTint = nightTint;
  sky.material.fragmentShader = sky.material.fragmentShader
    .replace('void main() {', 'uniform vec3 nightTint;\nvoid main() {')
    .replace('gl_FragColor = vec4( texColor, 1.0 );', 'gl_FragColor = vec4( texColor + nightTint * ( 0.55 + 0.45 * smoothstep( 0.0, 0.5, direction.y ) ), 1.0 );');
  scene.add(sky);

  const sun = new THREE.DirectionalLight(0xffffff, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(quality.shadowMap);
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.06;
  const r = quality.shadowRange;
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 900 });
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sun, sun.target);

  const hemi = new THREE.HemisphereLight(0xcfe2ff, 0x6b6a5c, 0.5);
  scene.add(hemi);

  scene.fog = new THREE.FogExp2(0xbfd3e6, 0.00028);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envSky = new Sky();
  envSky.scale.setScalar(1000);
  envSky.material.uniforms.turbidity.value = sky.material.uniforms.turbidity.value;
  envSky.material.uniforms.rayleigh.value = sky.material.uniforms.rayleigh.value;
  envSky.material.uniforms.mieCoefficient.value = sky.material.uniforms.mieCoefficient.value;
  envSky.material.uniforms.mieDirectionalG.value = sky.material.uniforms.mieDirectionalG.value;
  envScene.add(envSky);
  let envTarget = null;

  const sunDir = new THREE.Vector3();
  const state = { hour: 14, night: 0 };
  const listeners = [];

  function apply() {
    // Sun path for ~48°N around the equinox: up at 6, highest (42°) at 12, down at 18.
    const day = (state.hour - 6) / 12;
    const elevation = Math.sin(day * Math.PI) * 42;
    const azimuth = 90 + day * 180;
    const el = THREE.MathUtils.degToRad(Math.max(elevation, -12));
    const az = THREE.MathUtils.degToRad(azimuth);
    sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize();
    // After dusk the moon stands in for the sun so the scene keeps a soft key light.
    const up = THREE.MathUtils.smoothstep(elevation, -4, 8);
    state.night = 1 - up;
    sky.material.uniforms.sunPosition.value.copy(sunDir);
    envSky.material.uniforms.sunPosition.value.copy(sunDir);

    const warm = THREE.MathUtils.smoothstep(elevation, 0, 25);
    sun.color.setRGB(1, 0.72 + 0.26 * warm, 0.5 + 0.46 * warm);
    sun.intensity = 0.55 + 2.25 * up;
    if (up < 0.05) sun.color.setRGB(0.55, 0.66, 0.95);
    // A low sun barely lights the ground, but the sky is still bright: lift the ambient term then.
    const low = up * (1 - THREE.MathUtils.smoothstep(elevation, 5, 30));
    hemi.intensity = 0.42 - 0.12 * up + 0.6 * low;
    hemi.color.setRGB(0.5 + 0.31 * up, 0.6 + 0.29 * up, 0.9 + 0.1 * up);
    renderer.toneMappingExposure = 0.9;
    nightTint.value.setRGB(0.018, 0.03, 0.07).multiplyScalar(state.night);
    scene.fog.color.setRGB(0.06 + 0.69 * up, 0.08 + 0.75 * up, 0.13 + 0.77 * up);

    if (envTarget) envTarget.dispose();
    envTarget = pmrem.fromScene(envScene, 0, 0.1, 2000);
    scene.environment = envTarget.texture;
    // The analytic sky is far brighter than a photographed one: scale its ambient contribution down.
    scene.environmentIntensity = 0.02 + 0.04 * up;
    for (const fn of listeners) fn(state);
  }

  apply();

  return {
    state,
    sun,
    setHour(h) {
      state.hour = ((h % 24) + 24) % 24;
      apply();
    },
    onChange(fn) {
      listeners.push(fn);
      fn(state);
    },
    /** Keep the sky dome on the camera and the shadow box on the focus point. */
    update(focus) {
      sky.position.copy(camera.position);
      const dir = state.night > 0.95 ? tmp.set(-sunDir.x, Math.max(0.5, -sunDir.y + 0.6), -sunDir.z).normalize() : sunDir;
      // Snap the shadow box to texel-sized steps so shadow edges do not shimmer while moving.
      const texel = (quality.shadowRange * 2) / quality.shadowMap;
      const fx = Math.round(focus.x / texel) * texel;
      const fz = Math.round(focus.z / texel) * texel;
      sun.target.position.set(fx, focus.y, fz);
      sun.position.set(fx + dir.x * 400, focus.y + dir.y * 400, fz + dir.z * 400);
    },
  };
}

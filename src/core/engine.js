/**
 * Renderer, scene, camera and the frame loop. Nothing game-specific lives here.
 */
import * as THREE from 'three';

export const QUALITY = {
  // orthoPx: ground image size per chunk (source is 1280 = 25 cm/px); groundStep: terrain grid (m);
  // treeEvery: draw every n-th tree.
  low: { pixelRatio: 1.25, shadowMap: 1024, shadowRange: 70, nearRadius: 300, far: 2600, orthoPx: 640, groundStep: 8, treeEvery: 2 },
  medium: { pixelRatio: 1.5, shadowMap: 2048, shadowRange: 110, nearRadius: 420, far: 3600, orthoPx: 1024, groundStep: 4, treeEvery: 1 },
  high: { pixelRatio: 2, shadowMap: 4096, shadowRange: 150, nearRadius: 560, far: 5000, orthoPx: 1280, groundStep: 4, treeEvery: 1 },
};

export function pickQuality() {
  const forced = new URLSearchParams(location.search).get('q');
  if (forced && QUALITY[forced]) return forced;
  const coarse = matchMedia('(pointer: coarse)').matches;
  if (coarse) return 'low';
  return (navigator.hardwareConcurrency || 4) >= 8 ? 'high' : 'medium';
}

export function createEngine(canvas, qualityName) {
  const quality = QUALITY[qualityName];
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, quality.pixelRatio));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.3, quality.far);

  addEventListener('resize', () => {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  });

  const updaters = [];
  const timer = new THREE.Timer();
  let running = false;
  const stats = { fps: 0, frames: 0, last: performance.now() };

  function frame() {
    if (!running) return;
    requestAnimationFrame(frame);
    timer.update();
    const dt = Math.min(timer.getDelta(), 0.1);
    for (const fn of updaters) fn(dt);
    renderer.render(scene, camera);
    stats.frames++;
    const now = performance.now();
    if (now - stats.last >= 1000) {
      stats.fps = Math.round((stats.frames * 1000) / (now - stats.last));
      stats.frames = 0;
      stats.last = now;
    }
  }

  return {
    renderer,
    scene,
    camera,
    quality,
    qualityName,
    stats,
    onUpdate(fn) {
      updaters.push(fn);
    },
    start() {
      running = true;
      frame();
    },
  };
}

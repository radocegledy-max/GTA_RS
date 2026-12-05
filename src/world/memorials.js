/**
 * Memorials and statues known from the map data. Until a real 3D scan of each one is added as an
 * artifact, a neutral plinth marks the spot, so the list of "what still has to be captured"
 * is visible in the world itself.
 */
import * as THREE from 'three';

export function createMemorials({ engine, physics, nav, artifacts }) {
  const done = new Set(artifacts.map((a) => a.replaces).filter(Boolean));
  const open = nav.memorials.filter((m) => !done.has(m.name));
  if (!open.length) return { open };
  const plinth = new THREE.BoxGeometry(0.7, 1.5, 0.7);
  plinth.translate(0, 0.75, 0);
  const cap = new THREE.OctahedronGeometry(0.34, 0);
  cap.translate(0, 1.95, 0);
  const stone = new THREE.MeshStandardMaterial({ color: 0xb9b3a6, roughness: 0.8 });
  const bronze = new THREE.MeshStandardMaterial({ color: 0x8a6a3c, roughness: 0.45, metalness: 0.7 });
  const a = new THREE.InstancedMesh(plinth, stone, open.length);
  const b = new THREE.InstancedMesh(cap, bronze, open.length);
  const d = new THREE.Object3D();
  open.forEach((m, i) => {
    d.position.set(m.x, physics.groundBelow(m.x, 600, m.z) ?? 0, m.z);
    d.updateMatrix();
    a.setMatrixAt(i, d.matrix);
    b.setMatrixAt(i, d.matrix);
  });
  a.castShadow = b.castShadow = true;
  a.name = 'memorial-placeholders';
  engine.scene.add(a, b);
  return { open };
}

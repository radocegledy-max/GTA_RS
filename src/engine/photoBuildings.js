import * as THREE from 'three';
import billaFront from '../photos/2795_3.jpg';

import { fitFronts } from './photoGeometry.js';
export function applyPhotoBuildings(buildings, mats, scans) {
  return fitFronts(buildings, scans, key => {
    const map = new THREE.TextureLoader().load(billaFront);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    mats[`scanAtlas_${key}`] = new THREE.MeshStandardMaterial({ map, roughness: 0.88 });

  });
}

// Shared materials and small mesh helpers.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { crop } from './textures.js';
import { COLD, HOT, LOOK } from './config.js';

export const std = o => new THREE.MeshStandardMaterial(o);
export const glow = (c, i) => std({ color: 0x000000, emissive: c, emissiveIntensity: i });

export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const rbox = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, r);

// add(geo, material, x, y, z, parent = root): a shadow-casting/receiving mesh at a position
export const makeAdder = root => (geo, m, x, y, z, parent = root) => {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
};

// call after loadSheets()
export function createMaterials() {
  return {
    body:  new THREE.MeshPhysicalMaterial({ color: 0xeeeeec, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.2,
             bumpMap: crop('white', { srgb: false, repeat: 3 }), bumpScale: 0.2 }),   // subtle: stronger reads as blotches under front light
    frame: std({ color: 0xb0b3b8, roughness: 0.3, metalness: 0.9, map: crop('steel') }),
    rail:  std({ color: 0xcfcfcf, roughness: 0.5 }),
    black: std({ color: 0x0d0d0f, roughness: 0.45 }),
    key:   std({ color: 0x2b2c30, roughness: 0.4 }),
    grey:  std({ color: 0x8b8e92, roughness: 0.35, metalness: 0.6 }),
    steel: std({ color: 0xcfd3d6, roughness: 0.2, metalness: 1, map: crop('steel') }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.03, transparent: true, opacity: 0.06, envMapIntensity: 2 }),
    stripCold: glow(COLD, LOOK.display.stripGlow),
    stripHot:  glow(HOT, LOOK.display.stripGlow),
    ok:       glow(0x3fd45a, 0.7),
    cardLed:  glow(0x3fe06a, 2.5),
  };
}

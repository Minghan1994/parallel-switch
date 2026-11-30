// Stickers on the side panel, glass and lower front, plus the printed vent panels.
import * as THREE from 'three';
import { std } from '../../materials.js';
import { crop } from '../../textures.js';
import { X, Y, FEET, W, ZF, GX, GW, T, glassTop, hotTop, GLASS_Z, colX } from './layout.js';

const SX = W / 2 + 0.001;            // right side panel (the one Parallel shows)
const GZ = GLASS_Z + 0.001;          // outside of the glass pane

export function buildDecals({ add }) {
  // a plane 1 mm off the surface; polygonOffset keeps it from flickering against the panel
  const decal = (name, w, x, y, z, side = 'front', backlit = 0) => {
    const tex = crop(name, { cut: true });
    const m = std({ map: tex, transparent: true, alphaTest: 0.05, roughness: 0.45,
                    emissive: backlit ? 0xffffff : 0x000000, emissiveMap: backlit ? tex : null, emissiveIntensity: backlit,
                    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const mesh = add(new THREE.PlaneGeometry(w, w / tex.userData.aspect), m, x, y, z);
    if (side === 'right') mesh.rotation.y = Math.PI / 2;
    mesh.castShadow = false;
    return mesh;
  };

  decal('logo', 0.52, SX, 1.6, -0.02, 'right');
  decal('posterCold', 0.26, SX, 1.18, 0.13, 'right');
  decal('posterHot', 0.26, SX, 1.18, -0.16, 'right');
  decal('howto', 0.52, SX, 0.72, -0.02, 'right');
  decal('caution', 0.56, SX, 0.5, -0.02, 'right');
  decal('bear', 0.13, SX, 0.3, 0.2, 'right');
  decal('recycle', 0.07, SX, 0.3, -0.06, 'right');
  decal('trash', 0.07, SX, 0.3, -0.15, 'right');
  add(new THREE.PlaneGeometry(0.1, 0.25), std({ map: crop('louver', { repeat: [1, 3] }), roughness: 0.4, metalness: 0.4 }),
      SX, 0.25, -0.27).rotation.y = Math.PI / 2;                                    // side air vent

  // glass: zone tags and a few promo badges, stuck on the outside of the pane
  decal('badgeCold', 0.06, GX - GW / 2 + T + 0.045, glassTop - T - 0.045, GZ, 'front', 0.6);
  decal('badgeHot', 0.06, GX - GW / 2 + T + 0.045, hotTop - 0.045, GZ, 'front', 0.6);
  decal('recommend', 0.05, colX(6) + 0.028, Y(540) + 0.17, GZ, 'front', 0.6);
  decal('newItem', 0.05, colX(7) + 0.028, Y(730) + 0.17, GZ, 'front', 0.6);
  decal('limited', 0.05, colX(4) + 0.028, Y(1100) + 0.14, GZ, 'front', 0.6);

  // lower front: pickup flap label, payment card, and a perforated vent band
  decal('pickup', 0.13, X(451), Y(1262), ZF + 0.0395);
  decal('payment', 0.12, X(786), Y(1260), ZF + 0.001);
  add(new THREE.PlaneGeometry(0.64, 0.06), std({ map: crop('perforated', { repeat: [9.3, 1] }), roughness: 0.4, metalness: 0.5 }),
      X(451), FEET + 0.068, ZF + 0.001);   // relative to the body's bottom, clear of its 35 mm corner radius
}

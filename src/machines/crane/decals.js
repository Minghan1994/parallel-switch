// Neon signs and stickers from textures/crane.webp and crane-stickers.webp.
import * as THREE from 'three';
import { crop } from '../../textures.js';
import { X, Y, W, ZF, P, LOWER_TOP, CAB_TOP, TOP, BAY } from './layout.js';

const offset = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 };

// on a dark panel: added on top, so the black of the sheet vanishes and the glow halo stays
export const neonMat = name => new THREE.MeshBasicMaterial({ map: crop(name), transparent: true, depthWrite: false,
  blending: THREE.AdditiveBlending, ...offset });

// on a light surface or glass: black background cut away, lit from behind a little so the neon still reads
// Y2K holo foil: iridescence shifts the colour with the viewing angle
const stickerMat = (name, glow) => {
  const tex = crop(name, { cut: true });
  return new THREE.MeshPhysicalMaterial({ map: tex, transparent: true, alphaTest: 0.05, roughness: 0.25, metalness: 0.15,
    iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [200, 700], clearcoat: 0.6,
    emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: glow, ...offset });
};

// Holo foil layer for a sticker: a self-lit rainbow on a prism-check pattern, so it shows at night. The hue comes
// from the surface's view-space normal (it shifts as the camera turns between views) plus its position on the
// sticker (diagonal bands, since an orthographic camera sees a flat face at one angle everywhere). Strongest on
// the white parts (the die-cut edge), faint over the artwork.
// GLSL for the foil: sets `facet` (0..1, per prism triangle) and `rainbow` at uv, cells = prism cells across x, y,
// n = the view-space normal (so the hue turns with the camera)
export const holoGlsl = (uv, [cx, cy], n) => `
  vec2 q = ${uv} * vec2(${cx.toFixed(3)}, ${cy.toFixed(3)});
  vec2 f = fract(q) - 0.5, c = floor(q);
  float tri = abs(f.x) > abs(f.y) ? (f.x > 0.0 ? 0.0 : 2.0) : (f.y > 0.0 ? 1.0 : 3.0);   // which facet of the cell
  float facet = fract(sin(dot(c, vec2(12.9898, 78.233)) + tri * 7.13) * 43758.5453);
  float hue = ${uv}.x * 0.9 + ${uv}.y * 0.5 + ${n}.x * 1.6 + ${n}.y * 1.1 + facet * 0.35;
  vec3 rainbow = 0.5 + 0.5 * cos(6.28318 * (hue + vec3(0.0, 0.33, 0.67)));`;

function addHolo(m, aspect) {
  m.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        ${holoGlsl('vMapUv', [aspect * 9, 9], 'normal')}
        vec3 tex = texture2D(map, vMapUv).rgb;
        float white = smoothstep(0.7, 0.92, min(tex.r, min(tex.g, tex.b)));
        totalEmissiveRadiance += rainbow * (0.04 + 0.3 * white) * (0.45 + 0.55 * facet);
      }`);
  };
  m.customProgramCacheKey = () => 'holo-sticker-' + aspect.toFixed(3);   // the cell count is baked in
}

let seed = 11;
const tilt = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.5;   // street style: slapped on, ±0.25 rad

// one sticker, w wide. face: 'front' (+z), 'right' (+x) or 'up' (+y); rot = spin in its own plane (default: random tilt)
// holo: add the rainbow foil layer (see addHolo); on by default for the die-cut stickers, off for the printed cards
export function stick(add, name, w, x, y, z, { face = 'front', glow = 0.04, rot = tilt(), parent, neon = false, holo = !neon && name[0] === 's' } = {}) {
  const tex = crop(name, { cut: !neon }), m = neon ? neonMat(name) : stickerMat(name, glow);
  if (holo) addHolo(m, tex.userData.aspect);
  const mesh = add(new THREE.PlaneGeometry(w, w / tex.userData.aspect), m, x, y, z, parent);
  if (face === 'right') mesh.rotation.set(0, Math.PI / 2, rot);
  else if (face === 'up') mesh.rotation.set(-Math.PI / 2, 0, rot);
  else mesh.rotation.z = rot;
  mesh.castShadow = false;
  return mesh;
}

const SX = W / 2 + 0.001;   // right side (the one Parallel shows)

export function buildCraneDecals({ add }) {
  const s = (name, w, x, y, z, o) => stick(add, name, w, x, y, z, o);
  s('cLogo', 0.66, 0, (Y(77) + Y(158)) / 2, ZF + 0.002, { neon: true, rot: 0 });   // name sign on the marquee
  s('cPrize', 0.15, BAY.cx, BAY.cy + 0.07, ZF + 0.0045, { glow: 0.2, rot: 0 });   // on the clear prize flap

  // lower front: stickers either side of the prize door, overlapping like they were added over the years.
  // Each one sits a hair further out than the one it overlaps, so they don't z-fight.
  const F = ZF + 0.001, F2 = ZF + 0.0016;
  // sizes mixed on purpose: a couple of big ones, the rest small, and tiny fillers.
  // All inside the panel between the prize door frame, the service door seam, the neon channel and the pod
  // (x -0.12..0.236, y 0.115..0.515, allowing for the ±0.25 rad tilt) or inside the service door, so none bridges a parting line
  s('sBear', 0.115, -0.04, 0.39, F);
  s('sBunny', 0.05, -0.085, 0.27, F2);
  s('sStar', 0.035, -0.005, 0.3, F);
  s('sSakura', 0.1, -0.03, 0.19, F2);
  s('sStripes', 0.07, -0.07, 0.14, F);
  s('sChick', 0.15, 0.14, 0.43, F);
  s('sHeart', 0.04, 0.205, 0.31, F2);
  s('sStar', 0.055, 0.085, 0.3, F2);
  s('sGift', 0.08, 0.18, 0.25, F);
  s('sShooting', 0.16, 0.125, 0.185, F2);
  // and a few on the service door itself, below the coin box and clear of its seam
  s('sPixelHeart', 0.035, 0.32, 0.25, F);
  s('sSparkles', 0.045, 0.325, 0.35, F);
  s('sStar', 0.035, 0.285, 0.17, F);

  // right side: name banner on the marquee; how to play and a skyline on the lower body, with a few
  // stickers slapped over their corners
  const R2 = SX + 0.0006;
  s('sBanner', 0.42, SX, (CAB_TOP + TOP) / 2 + 0.01, 0, { face: 'right', rot: -0.04 });
  s('cHowto', 0.46, SX, LOWER_TOP - 0.25, 0, { face: 'right', glow: 0.15, rot: 0.03 });
  s('sCity', 0.34, SX, 0.145, 0, { face: 'right', rot: 0 });
  s('sCat', 0.08, R2, LOWER_TOP - 0.06, -0.22, { face: 'right' });
  s('sPenguin', 0.075, R2, LOWER_TOP - 0.29, 0.22, { face: 'right' });
  s('sCloud', 0.1, R2, 0.2, -0.2, { face: 'right' });
  s('sDots', 0.08, R2, (CAB_TOP + TOP) / 2 - 0.05, 0.24, { face: 'right' });

  // glass, stuck on the outside: front then right side
  const GZ = ZF - 0.011, GX = W / 2 - 0.011;
  s('cPopular', 0.15, W / 2 - P - 0.1, CAB_TOP - 0.12, GZ, { glow: 0.15 });
  s('cCaution', 0.26, W / 2 - P - 0.15, LOWER_TOP + 0.075, GZ, { glow: 0.15, rot: 0 });   // where players look
  s('cSparkle', 0.05, W / 2 - P - 0.03, LOWER_TOP + 0.16, GZ, { glow: 0.15 });
  s('sCat', 0.075, -0.31, CAB_TOP - 0.12, GZ, { glow: 0.12 });
  s('sPenguin', 0.07, -0.23, CAB_TOP - 0.13, GZ, { glow: 0.12 });
  s('sPlanet', 0.1, GX, CAB_TOP - 0.11, -0.16, { face: 'right', glow: 0.12 });
  s('sSparkles', 0.07, GX, CAB_TOP - 0.1, 0.17, { face: 'right', glow: 0.12 });
  s('sFuji', 0.14, GX, LOWER_TOP + 0.07, 0.15, { face: 'right', glow: 0.12 });
}

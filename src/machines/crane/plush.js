// Chibi plush toys built from spheres, the pile they sit in, and their fur.
import * as THREE from 'three';
import { std, box } from '../../materials.js';
import { batchStatic } from '../../batching.js';

// fur colours (each one is a merged mesh with its own shells and fins) and the flat details
const FUR = { white: 0xf8f4ec, cream: 0xf3e4c8, brown: 0xb98a5c, grey: 0x9b9da4, yellow: 0xffe066, orange: 0xf59a2e, blue: 0x5f80b8 };
const PINK = 0xf2a3b0, INK = 0x3b2418;        // blush, inner ears and pads; eyes, noses and mouths

// Shell fur: the fur mesh is drawn SHELLS more times, each pushed out along the normal a little further, and a
// noise pattern cuts away more of each layer until only strand tips remain. That gives the soft, fuzzy
// silhouette a plain surface can't. One instanced draw per colour; strands live in 3D (object-space) cells,
// so there are no UV seams on the spheres.
const SHELLS = 20, FUR_LEN = 0.0055, STRAND = 0.0011;
const SIZE = 0.7;   // the pile's plushies, relative to the ~0.25 m chibi they're modelled at

const mats = {};
const fabricMat = color => mats[color] ??= Object.assign(new THREE.MeshPhysicalMaterial({ color, roughness: 0.95, sheen: 1,
  sheenRoughness: 0.5, sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.4) }), { userData: { fur: color } });
const plainMat = color => mats['p' + color] ??= std({ color, roughness: 0.6 });
const inkMat = () => mats.ink ??= std({ color: INK, roughness: 0.5 });
// glossy safety eyes: dark domes with a clearcoat, and a white catch-light
const eyeMat = () => mats.eye ??= new THREE.MeshPhysicalMaterial({ color: 0x1c120c, roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 });
const glintMat = () => mats.glint ??= std({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.6, roughness: 0.3 });

// What makes it read as fur rather than fuzz (after shells-and-fins fur, e.g. piellardj/fur-threejs, and
// Kajiya-Kay style hair shading): many short, fine strands that taper; strands combed down a little by gravity;
// dark roots (self-shadowing); and a soft bright rim where the strands are seen side-on.
function furShellMat(color, shells = SHELLS) {
  // alpha to coverage (the scene renders with 4x MSAA): each strand's edge is a soft coverage ramp, not a hard
  // cut, so the fur reads as fine hair instead of grainy speckle
  const m = new THREE.MeshStandardMaterial({ color, roughness: 1, alphaToCoverage: true });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vFurP; varying float vFurH;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vFurH = (float(gl_InstanceID) + 1.0) / ${shells.toFixed(1)};
        vFurP = position;
        transformed += normalize(objectNormal) * vFurH * ${FUR_LEN.toFixed(4)};
        transformed.y -= vFurH * vFurH * ${(FUR_LEN * 0.6).toFixed(4)};     // combed down by gravity`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vFurP; varying float vFurH;
        float furHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        vec3 cell = vFurP / ${STRAND.toFixed(4)};
        float r = furHash(floor(cell));
        float d = length(fract(cell) - 0.5);
        if (r < vFurH * 0.9) discard;                                       // fewer strands further out
        float edge = 0.55 * (1.0 - vFurH * vFurH), fw = fwidth(d) * 1.2;   // each tapering to a tip
        float furCov = 1.0 - smoothstep(edge - fw, edge + fw, d);
        if (furCov < 0.02) discard;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.a = furCov;
        diffuseColor.rgb *= mix(0.65, 1.08, vFurH) * mix(0.92, 1.08, r);       // roots in shadow, strand to strand variation`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float side = 1.0 - abs(normalize(vNormal).z);                       // orthographic: the view is +z in view space
        totalEmissiveRadiance += diffuseColor.rgb * pow(side, 2.0) * vFurH * 0.25;   // light caught side-on`);
  };
  m.customProgramCacheKey = () => 'plush-fur-shell-' + shells;
  return m;
}

const ball = new THREE.SphereGeometry(1, 32, 22);   // the big plushies: round enough that the outline doesn't facet
const ballMid = new THREE.SphereGeometry(1, 16, 10);  // the small shelf plushies: a fraction of the pixels, so fewer vertices
const ballLow = new THREE.SphereGeometry(1, 14, 9);   // fins only need the outline, so a coarser mesh will do

// Fins: a strip of strands standing out of every edge of a fur part, shown only where that edge is on the
// silhouette. Shells look like a fuzzy surface face-on but go thin at the outline; the fins give the outline
// its loose hairs. FIN_LEN a bit longer than the shells, combed down the same way.
const FIN_LEN = FUR_LEN * 1.3;
function finGeometry(mesh, toPile, pos, nrm, uv) {
  const src = mesh.geometry === ball || mesh.geometry === ballMid ? ballLow : mesh.geometry;
  const m = new THREE.Matrix4().multiplyMatrices(toPile, mesh.matrixWorld), nm = new THREE.Matrix3().getNormalMatrix(m);
  const P = src.attributes.position, N = src.attributes.normal, idx = src.index;
  const p = i => new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(m);
  const n = i => new THREE.Vector3().fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
  const seen = new Set(), tri = idx ? idx.count : P.count, at = k => (idx ? idx.getX(k) : k);
  for (let t = 0; t < tri; t += 3) for (let e = 0; e < 3; e++) {
    const i = at(t + e), j = at(t + (e + 1) % 3), key = i < j ? i + ',' + j : j + ',' + i;
    if (i === j || seen.has(key)) continue;
    seen.add(key);
    const a = p(i), b = p(j), na = n(i), nb = n(j);
    const len = a.distanceTo(b);
    if (len < 1e-5) continue;                                   // sphere poles collapse to a point
    const tip = (v, nv) => v.clone().addScaledVector(nv, FIN_LEN).add(new THREE.Vector3(0, -FIN_LEN * 0.5, 0));
    const ta = tip(a, na), tb = tip(b, nb), u = len / (STRAND * 0.6), avg = na.clone().add(nb).normalize();
    for (const [v, w, uu, vv] of [[a, avg, 0, 0], [b, avg, u, 0], [tb, avg, u, 1], [a, avg, 0, 0], [tb, avg, u, 1], [ta, avg, 0, 1]]) {
      pos.push(v.x, v.y, v.z); nrm.push(w.x, w.y, w.z); uv.push(uu, vv);
    }
  }
}

function furFinMat(color) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 1, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec2 finUV; varying vec2 vFin;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vFin = finUV;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vFin;
        float finHash(float x) { return fract(sin(x * 91.3458) * 47453.5453); }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float side = 1.0 - abs(normalize(vNormal).z);              // 1 where this edge is on the outline
        float k = floor(vFin.x), r = finHash(k);
        if (r > smoothstep(0.5, 0.9, side) * 0.45) discard;          // only outline edges, and not every strand
        if (abs(fract(vFin.x) - 0.5) > 0.3 * (1.0 - vFin.y)) discard;   // strands taper to a tip
        if (vFin.y > 0.45 + 0.55 * finHash(k + 17.0)) discard;      // and vary in length`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= mix(0.7, 1.1, vFin.y);`)
      // light both sides of a fin as the fur's outward surface (three flips the normal for back faces, which
      // made every strand seen from behind come out dark)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        #ifdef DOUBLE_SIDED
          normal *= faceDirection;
        #endif`);
  };
  m.customProgramCacheKey = () => 'plush-fur-fin';
  return m;
}

// One sitting plush, ~0.25 m tall at scale 1, facing +z: a big round head over a pear body, small arms on the
// belly, feet stuck out in front with pads on their soles. kind: rabbit | bear | cat | chick | penguin.
const z3 = new THREE.Vector3(0, 0, 1);
function plush(kind, add, B = ball) {
  const g = new THREE.Group();
  const ell = (color, r, c) => {                       // a fur (or plain) ellipsoid; returns its shape for onto()
    const mesh = add(B, typeof color === 'number' ? fabricMat(color) : color, ...c, g);
    mesh.scale.set(...r);
    return { r, c };
  };
  // a flat detail lying on ellipsoid e, at (x, y) on its front, turned to its surface and lifted onto the fur
  const onto = (e, m, [sx, sy], x, y, { lift = 0.003, rot = 0, geo = B } = {}) => {
    const [a, b, c] = e.r, dx = x - e.c[0], dy = y - e.c[1];
    const dz = c * Math.sqrt(Math.max(0, 1 - (dx / a) ** 2 - (dy / b) ** 2));
    const n = new THREE.Vector3(dx / a ** 2, dy / b ** 2, dz / c ** 2).normalize();
    const mesh = add(geo, m, x + n.x * lift, y + n.y * lift, e.c[2] + dz + n.z * lift, g);
    mesh.quaternion.setFromUnitVectors(z3, n).multiply(new THREE.Quaternion().setFromAxisAngle(z3, rot));
    if (geo === B) mesh.scale.set(sx, sy, 0.0015);
    return mesh;
  };
  const col = {
    rabbit: { body: FUR.white, belly: null, feet: FUR.white, pad: PINK },
    bear: { body: FUR.brown, belly: FUR.cream, feet: FUR.brown, pad: FUR.cream },
    cat: { body: FUR.cream, belly: null, feet: FUR.cream, pad: PINK },
    chick: { body: FUR.yellow, belly: null, feet: FUR.orange, pad: null },
    penguin: { body: FUR.blue, belly: FUR.white, feet: FUR.yellow, pad: null },
  }[kind];
  const HY = 0.165;
  const head = ell(col.body, [0.086, 0.074, 0.072], [0, HY, 0]);
  const body = ell(col.body, [0.074, 0.07, 0.064], [0, 0.068, 0]);
  if (col.belly) ell(col.belly, [0.05, 0.05, 0.03], [0, 0.064, 0.04]);
  // the penguin's heart-shaped white face sits proud of its head, so its eyes go on that instead
  const face = kind === 'penguin' ? [-1, 1].map(s => ell(FUR.white, [0.045, 0.05, 0.044], [s * 0.022, HY - 0.006, 0.03])) : null;
  for (const s of [-1, 1]) {
    // arms on the belly (flippers on the penguin)
    if (kind === 'penguin') add(B, fabricMat(FUR.blue), s * 0.07, 0.085, 0.005, g).scale.set(0.018, 0.042, 0.03);
    else ell(col.body, [0.024, 0.027, 0.022], [s * 0.056, 0.086, 0.042]);
    const foot = ell(col.feet, [0.03, 0.024, 0.034], [s * 0.042, 0.022, 0.05]);
    if (col.pad) {
      const padMat = col.pad === PINK ? plainMat(PINK) : plainMat(FUR.cream);
      onto(foot, padMat, [0.017, 0.016], s * 0.042, 0.022);
      if (kind === 'cat') for (const [tx, ty] of [[-0.011, 0.014], [0, 0.017], [0.011, 0.014]])   // toe beans
        onto(foot, padMat, [0.0045, 0.0045], s * 0.042 + tx, 0.022 + ty * 0.8);
    }
    // face: eyes wide apart, blush under them
    const eyeOn = face ? face[(s + 1) / 2] : head, ex = s * 0.036, ey = HY - 0.006;
    onto(eyeOn, eyeMat(), [0.0075, 0.0095], ex, ey).scale.z = 0.004;                 // a domed bead, not a flat disc
    onto(eyeOn, glintMat(), [0.0024, 0.0024], ex - 0.0025, ey + 0.003, { lift: 0.0072 });   // catch-light, upper left
    if (kind !== 'penguin') onto(head, plainMat(PINK), [0.012, 0.0075], s * 0.055, HY - 0.024, { lift: 0.0015 });
  }
  // ":3" mouth: two little U arcs side by side under the nose
  const arc = new THREE.TorusGeometry(0.0055, 0.0011, 6, 14, Math.PI);
  const mouth = (e, y) => { for (const s of [-1, 1]) onto(e, inkMat(), [0, 0], s * 0.0055, y, { geo: arc, rot: Math.PI, lift: 0.0035 }); };

  if (kind === 'rabbit') {
    for (const s of [-1, 1]) {
      const ear = ell(FUR.white, [0.022, 0.06, 0.015], [s * 0.032, HY + 0.1, -0.008]);
      onto(ear, plainMat(PINK), [0.011, 0.042], s * 0.032, HY + 0.1, { lift: 0.002 });
    }
    onto(head, plainMat(PINK), [0.006, 0.0042], 0, HY - 0.012, { lift: 0.0035 });   // nose
    mouth(head, HY - 0.02);
  } else if (kind === 'bear') {
    for (const s of [-1, 1]) {
      const ear = ell(FUR.brown, [0.027, 0.027, 0.016], [s * 0.062, HY + 0.056, -0.005]);
      onto(ear, plainMat(FUR.cream), [0.014, 0.014], s * 0.062, HY + 0.056, { lift: 0.002 });
    }
    const muzzle = ell(FUR.cream, [0.032, 0.023, 0.02], [0, HY - 0.02, 0.058]);
    onto(muzzle, inkMat(), [0.008, 0.0055], 0, HY - 0.012);
    mouth(muzzle, HY - 0.024);
  } else if (kind === 'cat') {
    // grey patches over the top of the head, leaving a cream blaze down the middle
    for (const s of [-1, 1]) ell(FUR.grey, [0.07, 0.062, 0.066], [s * 0.022, HY + 0.014, -0.006]);
    for (const s of [-1, 1]) {
      const ear = add(new THREE.ConeGeometry(0.03, 0.05, 16), fabricMat(FUR.grey), s * 0.05, HY + 0.068, -0.004, g);
      ear.rotation.z = -s * 0.32; ear.scale.z = 0.55;
      for (let k = -1; k <= 1; k++)                                         // whiskers
        onto(head, inkMat(), [0.014, 0.0011], s * 0.07, HY - 0.016 + k * 0.007, { rot: s * k * 0.15, lift: 0.004 });
    }
    ell(FUR.grey, [0.018, 0.016, 0.04], [0.065, 0.03, -0.05]);              // tail
    onto(head, plainMat(PINK), [0.006, 0.0042], 0, HY - 0.01, { lift: 0.0035 });   // nose
    mouth(head, HY - 0.018);
  } else if (kind === 'chick') {
    for (const [x, rz] of [[-0.011, 0.5], [0, 0], [0.011, -0.5]])           // tuft
      add(B, fabricMat(FUR.yellow), x, HY + 0.078, 0, g).scale.set(0.008, 0.014, 0.008);
    onto(head, plainMat(FUR.orange), [0.024, 0.013], 0, HY - 0.02, { lift: 0.008 }).scale.z = 0.01;   // beak
  } else if (kind === 'penguin') {
    onto(face[1], plainMat(0xffc93c), [0.014, 0.009], 0, HY - 0.022, { lift: 0.008 }).scale.z = 0.008;   // beak
  }
  return g;
}

// Back wall: clear acrylic shelves from just above the floor to the lightbox, one row of small plushies each
const SHELF = { w: 0.76, d: 0.06, z: -0.255, y0: 0.07, pitch: 0.082, rows: 8, perRow: 12, scale: 0.29, shells: 6 };

// The big plushies, [kind, x, z, scale, yaw]: a floor layer in three rows, then a second layer dropped on top.
// No heights here: each one is settled onto the floor or the ones under it (see settle), so nothing floats.
const PILE = [   // the front-left corner is the prize hole (layout.js HOLE): keep it clear
  ['bear', -0.32, -0.1, 1.0, 0.3], ['chick', -0.17, -0.11, 0.95, 0.1], ['rabbit', -0.02, -0.1, 1.0, -0.2],
  ['penguin', 0.13, -0.11, 0.95, -0.3], ['cat', 0.29, -0.1, 1.0, -0.5],
  ['cat', -0.3, 0.03, 0.95, 0.4], ['bear', -0.1, 0.03, 1.05, -0.1], ['chick', 0.06, 0.04, 1.0, 0.15], ['rabbit', 0.24, 0.03, 1.0, -0.35],
  ['penguin', -0.04, 0.17, 1.0, 0.05], ['bear', 0.12, 0.17, 1.1, -0.15], ['chick', 0.3, 0.16, 0.95, -0.4],
  ['rabbit', -0.24, -0.04, 0.95, 0.25], ['cat', -0.03, -0.04, 1.0, -0.1], ['bear', 0.2, -0.04, 1.0, -0.3],
  ['chick', 0.03, 0.1, 0.9, 0.2],
];

// Collision spheres of a plush at scale 1, [x, y, z, r]: body, head and the two feet.
const BLOBS = [[0, 0.068, 0, 0.07], [0, 0.165, 0, 0.078], [-0.042, 0.022, 0.05, 0.027], [0.042, 0.022, 0.05, 0.027]];
// Drop a plush straight down at (x, z) until a blob rests on the floor or on a blob already placed: the lowest
// height at which none overlaps. Adds its blobs to `placed`; returns its y and, if it landed on another plush,
// where (x, z) the one holding it up is.
function settle(placed, x, z, s, yaw, floorY) {
  const c = Math.cos(yaw), sn = Math.sin(yaw);
  const blobs = BLOBS.map(([bx, by, bz, r]) => [x + (bx * c + bz * sn) * s, by * s, z + (-bx * sn + bz * c) * s, r * s]);
  let y = floorY, support = null;
  for (const [bx, by, bz, r] of blobs) {
    y = Math.max(y, floorY + r - by);                                      // the floor
    for (const [px, py, pz, pr] of placed) {
      const d2 = (bx - px) ** 2 + (bz - pz) ** 2, reach = (r + pr) * 0.92;  // a little squash: they're soft
      if (d2 >= reach * reach) continue;
      const h = py + Math.sqrt(reach * reach - d2) - by;
      if (h > y) { y = h; support = [px, pz]; }
    }
  }
  for (const [bx, by, bz, r] of blobs) placed.push([bx, y + by, bz, r]);
  return { y, support };
}

export function buildPile({ add, root }, floorY) {
  const pile = new THREE.Group();
  root.add(pile);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;   // deterministic jitter
  const placed = [];
  for (const [kind, x, z, sc, yaw] of PILE) {
    const s = sc * SIZE, p = plush(kind, add), { y, support } = settle(placed, x, z, s, yaw, floorY);
    p.position.set(x, y, z);
    p.scale.setScalar(s);
    p.rotation.set(rnd() * 0.16, yaw, rnd() * 0.16);
    if (support) {
      // stacked on another plush: tipped over, away from the one holding it up, as if it slid off a little.
      // Sunk a bit too, since tipping lifts the side it leans away from.
      const away = new THREE.Vector3(x - support[0], 0, z - support[1]);
      if (away.lengthSq() < 1e-6) away.set(rnd(), 0, rnd());
      away.normalize();
      const tip = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(away.z, 0, -away.x), 0.45 + rnd() * 0.3);
      p.quaternion.premultiply(tip);
      p.position.y -= 0.02 * s;
    }
    pile.add(p);
  }
  // Small plushies get their own group so they can have fewer shells and no fins: at this size neither shows,
  // and there are nearly a hundred of them.
  const shelfGroup = new THREE.Group();
  root.add(shelfGroup);
  const acrylic = new THREE.MeshPhysicalMaterial({ color: 0xf4f8ff, roughness: 0.05, transparent: true, opacity: 0.3, envMapIntensity: 2 });
  const kinds = ['rabbit', 'bear', 'cat', 'chick', 'penguin'], step = SHELF.w / SHELF.perRow;
  let k = 0;
  for (let row = 0; row < SHELF.rows; row++) {
    const y = floorY + SHELF.y0 + row * SHELF.pitch;
    add(box(SHELF.w, 0.005, SHELF.d), acrylic, 0, y - 0.0025, SHELF.z).castShadow = false;
    for (let i = 0; i < SHELF.perRow; i++) {
      const p = plush(kinds[(k++ * 3 + row) % kinds.length], add, ballLow);
      p.position.set(-SHELF.w / 2 + step * (i + 0.5), y, SHELF.z - 0.005);
      p.scale.setScalar(SHELF.scale * (1 + rnd() * 0.1));
      p.rotation.set(0, rnd() * 0.5, rnd() * 0.1);
      shelfGroup.add(p);
    }
  }
  batchStatic(shelfGroup);
  growShells(shelfGroup, SHELF.shells);
  // fins from every fur part, per colour, before the parts are merged
  pile.updateMatrixWorld(true);
  const toPile = pile.matrixWorld.clone().invert(), fins = new Map();
  pile.traverse(o => {
    const color = o.isMesh && o.material.userData.fur;
    if (color === undefined) return;
    if (!fins.has(color)) fins.set(color, [[], [], []]);
    finGeometry(o, toPile, ...fins.get(color));
  });
  // merge each colour into one mesh now, then grow fur shells over it
  batchStatic(pile);
  for (const [color, [pos, nrm, uv]] of fins) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    geo.setAttribute('finUV', new THREE.Float32BufferAttribute(uv, 2));
    const fin = new THREE.Mesh(geo, furFinMat(color));
    fin.receiveShadow = true;
    fin.userData.noBatch = true;
    pile.add(fin);
  }
  growShells(pile, SHELLS);
}

// over each merged fur mesh in group, the instanced fur shells
function growShells(group, n) {
  for (const mesh of [...group.children]) {
    const color = mesh.isMesh && mesh.material.userData.fur;
    if (color === undefined) continue;
    mesh.userData.noBatch = true;   // the shells share this geometry: keep the machine-wide batch from re-merging it
    const shells = new THREE.InstancedMesh(mesh.geometry, furShellMat(color, n), n);   // instance matrices default to identity
    shells.position.copy(mesh.position); shells.quaternion.copy(mesh.quaternion); shells.scale.copy(mesh.scale);
    shells.receiveShadow = true;
    shells.userData.noBatch = true;
    shells.frustumCulled = false;   // the instanced bounds aren't computed; the pile is always on screen anyway
    group.add(shells);
  }
}

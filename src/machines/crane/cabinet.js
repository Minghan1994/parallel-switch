// Inside the glass: walls, light, gantry and claw, plush pile; and the lights the cabinet throws.
import * as THREE from 'three';
import { std, box, rbox } from '../../materials.js';
import { X, Y, W, ZF, D, LOWER_TOP, CAB_TOP, CAB_H, P, IN_W, IN_D } from './layout.js';
import { buildPile } from './plush.js';
import { printed } from '../../textures.js';
import { holoGlsl } from './decals.js';
import { HOLE } from './layout.js';

// bright pink-white cabinet light, a hot pink light bar
const LIGHT = 0xffd6ec;
const BAR = 0xff5fc4;
const LEDGE_CLEAR = 0.15;   // gap between the pit floor and the bottom of the glass lights

// Lightbox art, drawn here rather than generated: holographic pink prism checks behind bubbly white type
// with a deep pink drop, white sparkles, and a white die-cut style border. 0.78 x 0.08 m.
function headerArt() {
  return printed(2048, 210, (c, w, h) => {
    let seed = 3;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const holo = ['#ff2e93', '#ff5fb4', '#e01f7f', '#ff8ccc', '#c8126a', '#ff47a8', '#9fe8ff', '#ffe98a'];
    const cell = 52;
    for (let y = 0; y < h; y += cell) for (let x = 0; x < w; x += cell) {
      const cx = x + cell / 2, cy = y + cell / 2;   // each cell: four triangles meeting in the middle, like prism foil
      for (const [ax, ay, bx, by] of [[x, y, x + cell, y], [x + cell, y, x + cell, y + cell], [x + cell, y + cell, x, y + cell], [x, y + cell, x, y]]) {
        c.fillStyle = holo[rnd() < 0.85 ? Math.floor(rnd() * 6) : 6 + Math.floor(rnd() * 2)];   // mostly pinks, a few rainbow glints
        c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.lineTo(cx, cy); c.fill();
      }
    }
    c.fillStyle = 'rgba(255, 120, 190, 0.12)'; c.fillRect(0, 0, w, h);   // soften the foil so the type reads
    c.lineWidth = 14; c.strokeStyle = '#ffffff'; c.strokeRect(7, 7, w - 14, h - 14);
    const text = 'Catch a cutie!', font = 'italic 900 128px "Arial Rounded MT Bold", "Helvetica Neue", Arial, sans-serif';
    c.font = font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const tx = w / 2, ty = h / 2 + 4;
    c.lineWidth = 34; c.strokeStyle = '#ffd1ea'; c.strokeText(text, tx + 6, ty + 6);       // soft pink halo
    c.fillStyle = '#9e0f55';
    for (let i = 12; i > 0; i--) c.fillText(text, tx + i, ty + i);                         // extruded drop
    c.fillStyle = '#ffffff'; c.fillText(text, tx, ty);
    const sparkle = (x, y, r) => {
      c.fillStyle = '#ffffff'; c.beginPath();
      c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r * 0.7, y); c.quadraticCurveTo(x, y, x, y + r);
      c.quadraticCurveTo(x, y, x - r * 0.7, y); c.quadraticCurveTo(x, y, x, y - r); c.fill();
    };
    for (const [x, y, r] of [[230, 70, 46], [300, 140, 26], [180, 150, 18], [1820, 80, 44], [1750, 150, 24], [1890, 150, 16]]) sparkle(x, y, r);
  });
}

// The lightbox as laser foil: the drawn prism checks catch a rainbow that turns with the view, strongest on a
// few facets so it sparkles; the white type and border stay white. Unlit, like the art it starts from.
function laserFoil(art) {
  const m = new THREE.MeshBasicMaterial({ map: art });
  const cells = [2048 / 52, 210 / 52];                  // the canvas's prism cells (headerArt), so foil and art line up
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFoilN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFoilN = normalize(normalMatrix * normal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFoilN;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          vec2 uvc = vec2(vMapUv.x, 1.0 - vMapUv.y);    // canvas rows run top-down
          ${holoGlsl('uvc', cells, 'vFoilN')}
          float white = smoothstep(0.75, 0.9, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)));
          float glint = 0.35 + 0.9 * pow(facet, 3.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.4 + rainbow * glint, 0.85 * (1.0 - white));
        }`);
  };
  m.customProgramCacheKey = () => 'laser-foil';
  return m;
}

function walls({ add, mat }) {
  const back = add(new THREE.PlaneGeometry(IN_W, CAB_H), mat.interior, 0, LOWER_TOP + CAB_H / 2, -D / 2 + 0.021);
  back.castShadow = false;
  // pit floor, in two pieces round the prize hole in the front-left corner
  const hx = HOLE.x + HOLE.size / 2, hz = HOLE.z - HOLE.size / 2, fd = IN_D + 0.02;
  add(box(IN_W / 2 - hx, 0.006, fd), mat.interior, (hx + IN_W / 2) / 2, LOWER_TOP + 0.003, 0);
  add(box(hx + IN_W / 2, 0.006, hz + fd / 2), mat.interior, (hx - IN_W / 2) / 2, LOWER_TOP + 0.003, (hz - fd / 2) / 2);
  add(box(IN_W, 0.006, IN_D + 0.02), mat.interior, 0, CAB_TOP - 0.003, 0);     // ceiling
  // white frame in the back corners
  for (const sx of [-1, 1]) add(box(0.02, CAB_H, 0.02), mat.trim, sx * (IN_W / 2 - 0.01), LOWER_TOP + CAB_H / 2, -D / 2 + 0.03);
  // Y2K lightbox across the top, just behind the glass. Unlit: it glows by itself, and the glass light sits right
  // on its plane, which washed a lit material out
  const art = headerArt();
  add(new THREE.PlaneGeometry(IN_W, 0.08), laserFoil(art),
      0, CAB_TOP - 0.05, ZF - 0.02).castShadow = false;
  // light bar along the top front
  add(box(IN_W - 0.02, 0.012, 0.03), std({ color: 0x000000, emissive: BAR, emissiveIntensity: 2.4 }), 0, CAB_TOP - 0.012, ZF - 0.05).castShadow = false;
}

// gantry: side rails front-to-back, a bridge across, the carriage, and the claw on its cable
function gantry({ add, mat, root }) {
  const y = CAB_TOP - 0.035, cx = X(215), cz = 0.02;
  for (const sx of [-1, 1]) add(box(0.018, 0.018, IN_D), mat.trim, sx * (IN_W / 2 - 0.012), y, 0);
  add(box(IN_W - 0.02, 0.016, 0.03), mat.trim, 0, y - 0.012, cz);
  for (const px of [150, 432]) add(box(0.03, 0.06, 0.02), mat.black, X(px), Y(225), ZF - 0.05);   // brackets
  add(rbox(0.165, 0.11, 0.12, 0.01), mat.carriage, cx, Y(222), cz);                               // carriage
  add(new THREE.CylinderGeometry(0.005, 0.005, Y(250) - Y(262), 8), mat.black, cx, (Y(250) + Y(262)) / 2, cz);
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.045, 20), mat.chrome, cx, Y(272), cz);           // motor
  add(new THREE.CylinderGeometry(0.028, 0.022, 0.025, 24), mat.chrome, cx, Y(292), cz);         // hub

  const claw = new THREE.Group();
  claw.position.set(cx, Y(292) - 0.01, cz);
  // one prong in the x-y plane, then copied round the hub
  const curve = new THREE.CatmullRomCurve3([[0.022, 0], [0.065, -0.03], [0.088, -0.09], [0.074, -0.15], [0.044, -0.178]]
    .map(([r, y]) => new THREE.Vector3(r, y, 0)));
  const prong = new THREE.TubeGeometry(curve, 24, 0.0055, 8);
  for (let k = 0; k < 3; k++) {
    const arm = add(prong, mat.chrome, 0, 0, 0, claw);
    arm.rotation.y = k * Math.PI * 2 / 3 + Math.PI / 2;
    const tip = curve.getPoint(1).applyAxisAngle(new THREE.Vector3(0, 1, 0), arm.rotation.y);
    add(new THREE.SphereGeometry(0.008, 12, 8), mat.black, tip.x, tip.y, tip.z, claw);
  }
  root.add(claw);
}

// warm panel over the pit; a weak fill from the glass so faces aren't dark; and the light the glass throws on the floor
function lights({ light }) {
  // a faint cool key from front-left, as if from the arcade next door. Kept low: the white body needs little,
  // and at 0.35 it lit the whole front evenly, flatter and brighter than the vending machine.
  // Directional, so no pool or hotspot (see faceFill in lighting.js)
  const key = new THREE.DirectionalLight(0xe6f6ff, 0.08);
  key.position.set(-2, 2.5, 4);
  light(key);
  const top = new THREE.RectAreaLight(LIGHT, 2, IN_W, IN_D);   // 3 blew out the white back shelves
  top.position.set(0, CAB_TOP - 0.02, 0);
  top.lookAt(0, LOWER_TOP, 0);
  light(top);
  // the glass lights start above the pit floor: three's area lights are two-sided, and with their bottom edge
  // ~2 cm over the control ledge they flooded it white at close range
  const y0 = LOWER_TOP + LEDGE_CLEAR, h = CAB_TOP - y0, yc = y0 + h / 2;
  const fill = new THREE.RectAreaLight(LIGHT, 0.45, IN_W, h);
  fill.position.set(0, yc, ZF - 0.02);
  fill.lookAt(0, yc, -5);
  light(fill);
  const out = new THREE.RectAreaLight(LIGHT, 0, IN_W, h);
  out.position.set(0, yc, ZF + 0.002);
  out.lookAt(0, yc, 5);
  light(out, { out: true, spillScale: 2 });
  // a pool on the floor grounds the machine, like the vending one
}

// prize drop: an opening (down the shaft to the prize door, see body.js chute) in the front-left of the pit, fenced by an acrylic guard on its two inner sides
// (the glass front and left side close the other two). Prizes dropped here come out of the PRIZE OUT flap.
function prizeHole({ add, mat }) {
  const { x, z, size, guardH } = HOLE, y = LOWER_TOP + 0.0065;
  const acrylic = new THREE.MeshPhysicalMaterial({ color: 0xeaf4ff, roughness: 0.05, transparent: true, opacity: 0.28, envMapIntensity: 3, side: THREE.DoubleSide });
  const back = add(new THREE.PlaneGeometry(size, guardH), acrylic, x, y + guardH / 2, z - size / 2);
  const side = add(new THREE.PlaneGeometry(size, guardH), acrylic, x + size / 2, y + guardH / 2, z);
  side.rotation.y = Math.PI / 2;
  back.castShadow = side.castShadow = false;
  // white lip round the opening, like the trim on the guard (a neon lip here read as a stray light)
  const lip = 0.01;
  for (const [w, d, dx, dz] of [[size, lip, 0, -size / 2 + lip / 2], [size, lip, 0, size / 2 - lip / 2],
                                [lip, size, -size / 2 + lip / 2, 0], [lip, size, size / 2 - lip / 2, 0]])
    add(box(w, 0.006, d), mat.trim, x + dx, y + 0.003, z + dz);
  // white edge trim along the top of the guard
  add(box(size, 0.006, 0.006), mat.trim, x, y + guardH, z - size / 2);
  add(box(0.006, 0.006, size), mat.trim, x + size / 2, y + guardH, z);
  add(box(0.006, guardH, 0.006), mat.trim, x + size / 2, y + guardH / 2, z - size / 2);
}

export function buildCraneCabinet(ctx) {
  walls(ctx);
  prizeHole(ctx);
  gantry(ctx);
  buildPile(ctx, LOWER_TOP + 0.006);
  lights(ctx);
}

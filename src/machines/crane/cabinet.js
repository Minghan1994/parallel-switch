// Inside the glass: walls, light, gantry and claw, plush pile; and the lights the cabinet throws.
import * as THREE from 'three';
import { std, box, rbox } from '../../materials.js';
import { X, Y, W, ZF, D, LOWER_TOP, CAB_TOP, CAB_H, P, IN_W, IN_D } from './layout.js';
import { buildPile } from './plush.js';
import { printed, crop } from '../../textures.js';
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
  // back wall: a black panel with a backlit poster, full height and centred (the posters are black-ground,
  // so the panel carries on from their edges). ?bg=line picks the line-art one; the neon one by default.
  const back = add(new THREE.PlaneGeometry(IN_W, CAB_H), std({ color: 0x08080a, roughness: 0.7 }), 0, LOWER_TOP + CAB_H / 2, -D / 2 + 0.021);
  back.castShadow = false;
  const posterArt = crop(new URLSearchParams(location.search).get('bg') === 'line' ? 'cPosterLine' : 'cPosterNeon');
  const ph = Math.min(CAB_H, IN_W / posterArt.userData.aspect), pw = ph * posterArt.userData.aspect;   // fit inside the panel
  const poster = add(new THREE.PlaneGeometry(pw, ph), std({ color: 0xffffff, map: posterArt, roughness: 0.6,
    emissive: 0xffffff, emissiveMap: posterArt, emissiveIntensity: 0.7 }), 0, LOWER_TOP + CAB_H / 2, -D / 2 + 0.022);
  poster.castShadow = false;
  // pit floor, in two pieces round the prize hole in the front-left corner. Floor and ceiling run out to the
  // side and front glass and back to the back panel (stopping at the cabinet's inner line left a gap at the glass)
  const gx = W / 2 - 0.012, z0 = -D / 2 + 0.02, z1 = ZF - 0.012;
  const hx = HOLE.x + HOLE.size / 2, hz = HOLE.z - HOLE.size / 2;
  // right of the hole: to the front glass between the front posts, to the side glass behind them (the front
  // post fills the corner, with its LED strip on the inner face: running the floor into it ate into the strip)
  const fx = IN_W / 2, pz = ZF - P;
  add(box(fx - hx, 0.006, z1 - z0), mat.interior, (hx + fx) / 2, LOWER_TOP + 0.003, (z0 + z1) / 2);
  add(box(gx - fx, 0.006, pz - z0), mat.interior, (fx + gx) / 2, LOWER_TOP + 0.003, (z0 + pz) / 2);
  add(box(hx + gx, 0.006, hz - z0), mat.interior, (hx - gx) / 2, LOWER_TOP + 0.003, (z0 + hz) / 2);
  add(box(2 * gx, 0.006, z1 - z0), mat.interior, 0, CAB_TOP - 0.003, (z0 + z1) / 2);     // ceiling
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

// gantry: side rails front-to-back, a bridge across, the carriage, and the claw on its cable.
// The bridge slides along the rails (z), the trolley along the bridge (x), and the head (motor, hub, claw) drops
// on its cable; those parts stay out of the static batch so play.js can move them. Returns the handles.
function gantry({ add, mat, root }) {
  const y = CAB_TOP - 0.035, cx = X(215), cz = 0.02;
  for (const sx of [-1, 1]) add(box(0.018, 0.018, IN_D), mat.trim, sx * (IN_W / 2 - 0.012), y, 0);
  for (const px of [150, 432]) add(box(0.03, 0.06, 0.02), mat.black, X(px), Y(225), ZF - 0.05);   // brackets
  const bridge = new THREE.Group(), trolley = new THREE.Group(), head = new THREE.Group(), claw = new THREE.Group();
  bridge.position.z = cz;
  trolley.position.x = cx;
  root.add(bridge); bridge.add(trolley); trolley.add(head);
  add(box(IN_W - 0.02, 0.016, 0.03), mat.trim, 0, y - 0.012, 0, bridge);
  add(rbox(0.165, 0.11, 0.12, 0.01), mat.carriage, 0, Y(222), 0, trolley);                       // carriage
  const cable = add(new THREE.CylinderGeometry(0.005, 0.005, 1, 8), mat.black, 0, 0, 0, trolley);   // unit length, see setDrop
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.045, 20), mat.chrome, 0, Y(272), 0, head);         // motor
  add(new THREE.CylinderGeometry(0.028, 0.022, 0.025, 24), mat.chrome, 0, Y(292), 0, head);       // hub

  const clawY = Y(292) - 0.01;
  claw.position.y = clawY;
  head.add(claw);
  // one prong in the x-y plane, then copied round the hub; each on a hinge at the hub that swings it out or in
  const curve = new THREE.CatmullRomCurve3([[0.022, 0], [0.065, -0.03], [0.088, -0.09], [0.074, -0.15], [0.044, -0.178]]
    .map(([r, y]) => new THREE.Vector3(r, y, 0)));
  const prong = new THREE.TubeGeometry(curve, 24, 0.0055, 8), tip = curve.getPoint(1), hinges = [];
  for (let k = 0; k < 3; k++) {
    const turn = new THREE.Group(), hinge = new THREE.Group();
    turn.rotation.y = k * Math.PI * 2 / 3 + Math.PI / 2;
    claw.add(turn); turn.add(hinge); hinges.push(hinge);
    add(prong, mat.chrome, 0, 0, 0, hinge);
    add(new THREE.SphereGeometry(0.008, 12, 8), mat.black, tip.x, tip.y, tip.z, hinge);
  }
  bridge.traverse(o => { o.userData.noBatch = true; o.castShadow = false; });   // moves; shadows are drawn once (main.js)
  // dy: how far the head hangs below its rest height (<= 0); the cable runs from the carriage down to the motor
  const setDrop = dy => {
    head.position.y = dy;
    const top = Y(250), bottom = Y(262) + dy;
    cable.scale.y = top - bottom;
    cable.position.y = (top + bottom) / 2;
  };
  // a: how far each prong swings out from rest, in radians (negative closes it)
  const setOpen = a => { for (const h of hinges) h.rotation.z = a; };
  setDrop(0);
  // the prong's centre line and the turns round the hub, so play.js can fit the grip to the bear
  const prongs = { points: curve.getPoints(24), turns: [0, 1, 2].map(k => k * Math.PI * 2 / 3 + Math.PI / 2), radius: 0.0055 };
  return { bridge, trolley, head, home: [cx, cz], clawY, setDrop, setOpen, prongs };
}

// warm panel over the pit; a weak fill from the glass so faces aren't dark; and the light the glass throws on the floor
function lights({ light }) {
  // a faint cool key from front-left, as if from the arcade next door. Kept low: the white body needs little,
  // and at 0.35 it lit the whole front evenly, flatter and brighter than the vending machine.
  // Directional, so no pool or hotspot (see faceFill in lighting.js)
  const key = new THREE.DirectionalLight(0xe6f6ff, 0.08);
  key.position.set(-2, 2.5, 4);
  light(key);
  const top = new THREE.RectAreaLight(LIGHT, 2, IN_W, IN_D);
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
  const { x, z, size, guardH } = HOLE, y = LOWER_TOP + 0.006;   // the floor's top
  // the frame runs right out to the glass: the hole stops at the cabinet's inner line, 1.6 cm short of the
  // front glass and 2.8 cm short of the side glass, and stopping there left visible gaps
  const gx = -(W / 2 - 0.012), gz = ZF - 0.012;                 // left and front glass
  const x0 = x - size / 2, x1 = x + size / 2, z0 = z - size / 2, z1 = z + size / 2;
  const acrylic = new THREE.MeshPhysicalMaterial({ color: 0xeaf4ff, roughness: 0.05, transparent: true, opacity: 0.28, envMapIntensity: 3, side: THREE.DoubleSide });
  const back = add(new THREE.PlaneGeometry(x1 - gx, guardH), acrylic, (gx + x1) / 2, y + guardH / 2, z0);
  const side = add(new THREE.PlaneGeometry(gz - z0, guardH), acrylic, x1, y + guardH / 2, (z0 + gz) / 2);
  side.rotation.y = Math.PI / 2;
  back.castShadow = side.castShadow = false;
  // white lip round the opening, like the trim on the guard (a neon lip here read as a stray light);
  // the front and left ones widen to meet the glass
  const lip = 0.01, T = 0.006;
  // flush with the floor (same 6 mm slab, same top), so its front edge runs on from the floor's along the glass
  const slab = (ax, bx, az, bz) => add(box(bx - ax, T, bz - az), mat.trim, (ax + bx) / 2, y - T / 2 + 0.0005, (az + bz) / 2);
  slab(gx, x1, z0, z0 + lip);                // back
  // front and left stop at the front-left post's inner faces, clear of its LED strip
  slab(x0, x1, z1 - lip, gz);                // front, out to the glass
  slab(gx, x0 + lip, z0 + lip, ZF - P);      // left, out to the glass
  slab(x1 - lip, x1, z0 + lip, z1 - lip);    // right
  // white edge trim along the top of the guard, and down its corner
  add(box(x1 - gx + T / 2, T, T), mat.trim, (gx + x1 + T / 2) / 2, y + guardH, z0);
  add(box(T, T, gz - z0 + T / 2), mat.trim, x1, y + guardH, (z0 - T / 2 + gz) / 2);
  add(box(T, guardH, T), mat.trim, x1, y + guardH / 2, z0);
}

// returns the parts play.js moves: the claw's gantry and the pile's loose bear
export function buildCraneCabinet(ctx) {
  walls(ctx);
  prizeHole(ctx);
  const claw = gantry(ctx);
  const prize = buildPile(ctx, LOWER_TOP + 0.006);
  lights(ctx);
  return { claw, prize };
}

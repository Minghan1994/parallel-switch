// Crane exterior: lower body, marquee, corner posts, control ledge, prize chute, coin box, casters, decals.
import * as THREE from 'three';
import { Brush, Evaluator, SUBTRACTION } from 'three-bvh-csg';
import { std, box, rbox } from '../../materials.js';
import { neonMat, stick, buildCraneDecals } from './decals.js';
import { seamProfile, sweep } from '../../seams.js';
import {
  BAY, X, Y, W, D, ZF, CASTER_H, BASE_H, LOWER_TOP, CAB_TOP, TOP, CAB_H, LOWER_H, MARQUEE_H, P, BODY, CYAN, PINK, POD, CREAM,
} from './layout.js';

export function createCraneMaterials() {
  return {
    // pearl white: a thin iridescent film for the Y2K sheen
    // pearl white with a faint film (stronger, it went muddy under the warm street lamp and flattened the shading)
    body:   new THREE.MeshPhysicalMaterial({ color: BODY, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.2,
      iridescence: 0.12, iridescenceIOR: 1.5, iridescenceThicknessRange: [250, 600] }),
    base:   std({ color: BODY, roughness: 0.45 }),
    seam:   std({ color: 0x6c6f73, roughness: 0.6 }),   // groove walls: the light can't get into a 3 mm slot
    pod:    new THREE.MeshPhysicalMaterial({ color: POD, roughness: 0.35, clearcoat: 0.6 }),
    cream:  std({ color: CREAM, roughness: 0.4 }),
    black:  std({ color: 0x111113, roughness: 0.4 }),
    chrome: std({ color: 0xe2e5e8, roughness: 0.12, metalness: 1 }),
    alu:    std({ color: 0xa9adb2, roughness: 0.35, metalness: 0.8 }),
    trim:   std({ color: 0xf2f3f5, roughness: 0.35 }),   // white powder-coat: hole lip, guard edges, rails and columns inside
    rubber: std({ color: 0x2a2a2c, roughness: 0.8 }),
    tube:   std({ color: 0x000000, emissive: PINK, emissiveIntensity: 1.2 }),   // LED strips inside the front posts
    neonCyan: std({ color: 0x000000, emissive: CYAN, emissiveIntensity: 1.4 }),   // under ~1.3 the bloom halo drops out and it reads as a plastic tube
    glass:  new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.03, transparent: true, opacity: 0.07, envMapIntensity: 2 }),
    interior: std({ color: 0xd8d2da, roughness: 0.7 }),   // off-white inside: pure white blew out behind the plushies
    carriage: std({ color: 0xe9e9ec, roughness: 0.45 }),
    ball:   new THREE.MeshPhysicalMaterial({ color: PINK, roughness: 0.2, clearcoat: 1, emissive: PINK, emissiveIntensity: 0.35 }),
    button: new THREE.MeshPhysicalMaterial({ color: 0xf4f7f8, roughness: 0.25, clearcoat: 1, emissive: CYAN, emissiveIntensity: 0.25 }),
  };
}



// A box whose four vertical edges are rounded with radius r and whose horizontal edges get a round of
// radius b (3 mm by default: where two parts meet, the two rounds make the parting line). Plan = rounded rectangle, extruded upwards; centred on the origin.
function slab(w, d, h, r, b = 0.003) {
  const x = w / 2 - b, z = d / 2 - b, rr = r - b, s = new THREE.Shape();
  s.moveTo(-x + rr, -z);
  s.lineTo(x - rr, -z); s.absarc(x - rr, -z + rr, rr, -Math.PI / 2, 0);
  s.lineTo(x, z - rr);  s.absarc(x - rr, z - rr, rr, 0, Math.PI / 2);
  s.lineTo(-x + rr, z); s.absarc(-x + rr, z - rr, rr, Math.PI / 2, Math.PI);
  s.lineTo(-x, -z + rr); s.absarc(-x + rr, -z + rr, rr, Math.PI, 1.5 * Math.PI);
  const geo = new THREE.ExtrudeGeometry(s, { depth: h - 2 * b, curveSegments: 16,
    bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 4 });
  return geo.rotateX(-Math.PI / 2).translate(0, -(h - 2 * b) / 2, 0);
}

// corner post: a quarter-round column whose outer face continues the body's rounded corner (radius P),
// sx / sz = which corner. Origin at the post's inner corner.
function post(sx, sz) {
  const pts = [new THREE.Vector2(0, 0)];
  for (let i = 0; i <= 12; i++) { const t = i / 12 * Math.PI / 2; pts.push(new THREE.Vector2(sx * P * Math.cos(t), -sz * P * Math.sin(t))); }
  return new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: CAB_H, bevelEnabled: false, curveSegments: 12 }).rotateX(-Math.PI / 2);
}

// neon tube following a rounded rectangle in the x-y plane, centred on the origin
function roundRect(w, h, r) {
  const s = new THREE.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0);
  s.lineTo(x, y - r);   s.absarc(x - r, y - r, r, 0, Math.PI / 2);
  s.lineTo(-x + r, y);  s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, 1.5 * Math.PI);
  return s;
}
function neonLoop(w, h, r, tube = 0.004) {
  const s = roundRect(w, h, r);
  const pts = s.getSpacedPoints(160).map(p => new THREE.Vector3(p.x, p.y, 0));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 320, tube, 8, true);
}
const noShadow = mesh => { mesh.castShadow = false; return mesh; };

// a box spanning [x0, x1, y0, y1, z0, z1]: as a CSG cutter, or (inset 1 mm) as geometry
const span = ([x0, x1, y0, y1, z0, z1], inset = 0) => ({
  geo: box(x1 - x0 - 2 * inset, y1 - y0 - 2 * inset, z1 - z0 - 2 * inset), at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2] });
function boxBrush(b, m) {
  const { geo, at } = span(b), brush = new Brush(geo, m);
  brush.position.set(...at);
  brush.updateMatrixWorld();
  return brush;
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// lower body's front panel meets the side panels where the corner round ends (z = ZF - P), on both sides,
// running out through the top and bottom edges
function sideSeamFrames(sx, y0, y1) {
  return [y0 - 0.01, y1 + 0.01].map(y => ({ o: V(sx * W / 2, y, ZF - P), n: V(sx, 0, 0) }));
}
// a rounded rectangle on the front face, for a seam or a neon channel. The seam turns, so each frame carries
// its own across-seam axis (the outline's outward normal in the face).
// service door round the coin box
const SERVICE = { x0: X(410), x1: W / 2 - P - 0.024, y0: CASTER_H + BASE_H + 0.035, y1: Y(625), r: 0.012 };
// the lower neon loop (lowerNeon) and the channel it sits in
const NEON = { x0: -(W / 2 - P - 0.01), x1: W / 2 - P - 0.01, y0: CASTER_H + BASE_H + 0.02, y1: LOWER_TOP - 0.02, r: 0.03 };
const CHANNEL = { width: 0.014, depth: 0.006 };   // a black slot the neon tubes sit in, R2 lips like the seams
function ringFrames({ x0, x1, y0, y1, r }, steps = 6) {
  const ring = [], n = V(0, 0, 1);
  for (const [cx, cy, a0] of [[x1 - r, y1 - r, 0], [x0 + r, y1 - r, Math.PI / 2], [x0 + r, y0 + r, Math.PI], [x1 - r, y0 + r, 1.5 * Math.PI]])
    for (let i = 0; i <= steps; i++) {
      const a = a0 + Math.PI / 2 * i / steps, w = V(Math.cos(a), Math.sin(a), 0);
      ring.push({ o: V(cx + r * w.x, cy + r * w.y, ZF), n, w });
    }
  return ring;
}

function shell({ add, mat, root }) {
  add(slab(W - 0.01, D - 0.01, BASE_H, P - 0.005), mat.base, 0, CASTER_H + BASE_H / 2, 0);
  // lower body, with the prize bay cut out behind the door (see chute)
  // and the panel seams: 3 mm grooves whose lips are R2 rounds (seams.js); groove walls darker, like the vending body
  const ev = new Evaluator();
  ev.useGroups = true;
  const lowerGeo = slab(W, D, LOWER_H - BASE_H, P);
  lowerGeo.clearGroups();
  const lower = new Brush(lowerGeo, mat.body);
  lower.position.y = CASTER_H + BASE_H + (LOWER_H - BASE_H) / 2;
  lower.updateMatrixWorld();
  let body = lower;
  for (const b of [BAY.door, BAY.cavity, BAY.shaft]) body = ev.evaluate(body, boxBrush(b, mat.body), SUBTRACTION);
  const groove = [mat.body, mat.seam], prof = seamProfile();
  const cut = (geo, g = groove) => { body = ev.evaluate(body, new Brush(geo, g), SUBTRACTION); };
  for (const sx of [-1, 1]) cut(sweep(prof, sideSeamFrames(sx, CASTER_H + BASE_H, LOWER_TOP), V(0, 0, 1), false));
  cut(sweep(prof, ringFrames(SERVICE), V(1, 0, 0), true));
  const channel = seamProfile(CHANNEL), black = [mat.body, mat.black];
  cut(sweep(channel, ringFrames(NEON, 10), V(1, 0, 0), true), black);
  body.castShadow = body.receiveShadow = true;
  root.add(body);
  add(slab(W, D, MARQUEE_H, P), mat.body, 0, CAB_TOP + MARQUEE_H / 2, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    if (sz < 0) { add(post(sx, sz), mat.body, sx * (W / 2 - P), LOWER_TOP, sz * (D / 2 - P)); continue; }
    // front posts: LED strip on the inner face, behind the front glass (hidden from the front, it lights the
    // cabinet), sunk in a black slot cut into the post like the neon on the lower body
    const geo = post(sx, sz);
    geo.clearGroups();
    const pb = new Brush(geo, mat.body);
    pb.position.set(sx * (W / 2 - P), LOWER_TOP, sz * (D / 2 - P));
    pb.updateMatrixWorld();
    const xi = sx * (W / 2 - P), zc = ZF - P / 2 - 0.004, SLOT = 0.005;
    const slot = [Math.min(xi, xi + sx * SLOT), Math.max(xi, xi + sx * SLOT) + (sx < 0 ? 0.001 : 0), LOWER_TOP + 0.006, CAB_TOP - 0.006, zc - 0.012, zc + 0.017];   // wider towards the glass: seen from the front its wall hides the near edge
    if (sx > 0) slot[0] -= 0.001;   // start just proud of the face, so the cut is clean
    const cutPost = ev.evaluate(pb, boxBrush(slot, mat.black), SUBTRACTION);
    cutPost.castShadow = cutPost.receiveShadow = true;
    root.add(cutPost);
    add(box(0.004, CAB_H - 0.02, 0.01), mat.tube, xi + sx * 0.0025, LOWER_TOP + CAB_H / 2, zc).castShadow = false;   // 0.5 mm below the face
  }
  add(box(W - 2 * P, CAB_H, 0.02), mat.body, 0, LOWER_TOP + CAB_H / 2, -D / 2 + 0.01);   // back panel
  // glass: front and both sides
  const front = add(new THREE.PlaneGeometry(W - 2 * P, CAB_H), mat.glass, 0, LOWER_TOP + CAB_H / 2, ZF - 0.012);
  front.castShadow = false;
  for (const sx of [-1, 1]) {
    const side = add(new THREE.PlaneGeometry(D - 2 * P, CAB_H), mat.glass, sx * (W / 2 - 0.012), LOWER_TOP + CAB_H / 2, 0);
    side.rotation.y = sx * Math.PI / 2;
    side.castShadow = false;
  }
}

function marquee({ add, mat }) {
  const w = X(478) - X(105), h = Y(77) - Y(158), y = (Y(77) + Y(158)) / 2;
  // dark sign panel framed in cyan neon; the name sign goes on it (decals.js)
  // corners rounded to match the neon (radius 0.03 + its 0.01 inset), or the square panel showed dark corners outside it
  add(new THREE.ShapeGeometry(roundRect(w, h, 0.04), 12), std({ color: 0x10141b, roughness: 0.4 }), 0, y, ZF + 0.0008);
  noShadow(add(neonLoop(w - 0.02, h - 0.02, 0.03), mat.neonCyan, 0, y, ZF + 0.006));
}

function screws({ add, mat }) {
  const geo = new THREE.CylinderGeometry(0.006, 0.006, 0.003, 12);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    add(geo, mat.alu, sx * (W / 2 - 0.035), TOP + 0.0015, sz * (D / 2 - 0.035));
  // side panel screws
  for (const [y, z] of [[CAB_TOP + 0.05, ZF - 0.08], [CASTER_H + 0.08, ZF - 0.06], [LOWER_TOP - 0.05, -ZF + 0.08], [CASTER_H + 0.08, -ZF + 0.06]])
    add(geo, mat.alu, W / 2 + 0.0015, y, z).rotation.z = Math.PI / 2;
}

// control pod under the glass: dark, rimmed in cyan neon; chrome joystick, LCD, white start button
// The pod is one solid: its front outline (a rounded rectangle, R = PODS.R at all four corners) extruded back to
// the body with a ~1 mm natural round on the front and back edges, then sheared so the top slopes down towards
// the player. One piece, so the slanted deck and the body can't part at a seam. It sits below the lower neon
// loop's top run, which stays in view between the pod and the glass.
const PODS = { w: X(400) - X(155), d: 0.1, hf: 0.12, rise: 0.02, top: LOWER_TOP - 0.05, R: 0.035, b: 0.002 };
function podGeometry() {
  const { w, d, hf, rise, R, b } = PODS;
  const geo = new THREE.ExtrudeGeometry(roundRect(w - 2 * b, hf - 2 * b, R - b),   // inset: the bevel adds b back
    { depth: d - 2 * b, curveSegments: 12, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2 });
  geo.translate(0, 0, b);                                // z from 0 (against the body) to d (the front)
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {                  // shear: the top half rises towards the back
    const y = pos.getY(i);
    if (y > 0) pos.setY(i, y + rise * (1 - pos.getZ(i) / d) * (y / (hf / 2)));
  }
  geo.computeVertexNormals();
  return geo.translate(0, hf / 2, 0);                    // origin at the bottom
}
function ledge({ add, mat, root }) {
  const { w, d, hf, rise } = PODS, y0 = PODS.top - hf - rise, z0 = ZF - 0.006, cx = X(277);
  add(podGeometry(), mat.pod, cx, y0, z0);
  const zf = z0 + d, y = y0 + hf / 2;                    // the front face, and its middle
  noShadow(add(neonLoop(w - 0.03, hf - 0.03, 0.02), mat.neonCyan, cx, y, zf + 0.003));
  const top = new THREE.Group();                         // the deck: the sloping top, tilted towards the player
  top.position.set(cx, y0 + hf + rise / 2 - 0.006, z0 + d / 2);
  top.rotation.x = Math.atan2(rise, d);
  root.add(top);
  // joystick: a glossy pink ball top on a light shaft, with a cyan ring round the base, so it reads against the
  // dark pod (chrome only mirrored the night and came out black)
  // joystick, LCD and start button share the deck evenly: centres at -w/3, 0, +w/3
  const jx = -w / 3, lx = 0, bx = w / 3;
  add(new THREE.CylinderGeometry(0.022, 0.026, 0.01, 24), mat.black, jx, 0.01, 0, top);
  const jring = add(new THREE.TorusGeometry(0.024, 0.0025, 8, 32), mat.neonCyan, jx, 0.012, 0, top);
  jring.rotation.x = Math.PI / 2; jring.castShadow = false;
  add(new THREE.CylinderGeometry(0.005, 0.005, 0.06, 12), mat.alu, jx, 0.04, 0, top);
  add(new THREE.SphereGeometry(0.022, 24, 16), mat.ball, jx, 0.075, 0, top);
  // LCD
  add(box(0.085, 0.01, 0.04), mat.black, lx, 0.009, 0, top);
  add(new THREE.PlaneGeometry(0.072, 0.027), std({ color: 0x05070c, roughness: 0.2 }), lx, 0.0145, 0, top).rotation.x = -Math.PI / 2;
  const price = add(new THREE.PlaneGeometry(0.054, 0.027), neonMat('cPlay'), lx, 0.0150, 0, top);
  price.rotation.x = -Math.PI / 2; price.castShadow = false;
  // start button with a glowing ring
  add(new THREE.CylinderGeometry(0.026, 0.028, 0.014, 32), mat.button, bx, 0.012, 0, top);
  const ring = add(new THREE.TorusGeometry(0.028, 0.004, 8, 32), mat.neonCyan,
      bx, 0.017, 0, top);
  ring.rotation.x = Math.PI / 2; ring.castShadow = false;
  // stickers on the pod: a few small ones on the deck round the controls, the name across its front
  const up = { face: 'up', parent: top, glow: 0.1 }, ty = 0.0065;
  // in the gaps between the controls
  stick(add, 'sStar', 0.035, -w / 6, ty, 0.024, up);
  stick(add, 'sChevron', 0.035, -w / 6, ty, -0.026, { ...up, rot: -Math.PI / 2 });
  stick(add, 'sHeart', 0.035, w / 6, ty, 0, up);
  stick(add, 'sLogo', 0.26, cx, y, zf + 0.001, { glow: 0.1, rot: 0 });   // one big name sticker inside the neon rim
}
// prize door frame and clear flap; behind it the white bay and the shaft down from the prize hole (layout.js BAY)
function chute({ add, mat }) {
  const { cx, cy, w, h, b, iw, ih } = BAY;
  add(rbox(w, b, 0.024, 0.008), mat.body, cx, cy + h / 2 - b / 2, ZF + 0.008);
  add(rbox(w, b, 0.024, 0.008), mat.body, cx, cy - h / 2 + b / 2, ZF + 0.008);
  add(rbox(b, h, 0.024, 0.008), mat.body, cx - w / 2 + b / 2, cy, ZF + 0.008);
  add(rbox(b, h, 0.024, 0.008), mat.body, cx + w / 2 - b / 2, cy, ZF + 0.008);
  // white lining; emissive stands in for its light (a real one would change the light count, see machine.js).
  // Back faces only, so from outside you look through the near walls into the box.
  const white = std({ color: 0xffffff, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.35, side: THREE.BackSide });
  const { geo, at } = span(BAY.cavity, 0.001);
  add(geo, white, ...at).castShadow = false;
  // shaft: walls only, open at both ends
  const [x0, x1, y0, y1, z0, z1] = BAY.shaft, sh = y1 - y0 - 0.012, sy = (y0 + y1) / 2 - 0.006;
  const wall = std({ color: 0xffffff, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.3, side: THREE.DoubleSide });
  for (const z of [z0 + 0.001, z1 - 0.001]) add(new THREE.PlaneGeometry(x1 - x0, sh), wall, (x0 + x1) / 2, sy, z).castShadow = false;
  for (const x of [x0 + 0.001, x1 - 0.001]) {
    const m = add(new THREE.PlaneGeometry(z1 - z0, sh), wall, x, sy, (z0 + z1) / 2);
    m.rotation.y = Math.PI / 2; m.castShadow = false;
  }
  add(box(iw - 0.01, 0.006, 0.01), std({ color: 0x000000, emissive: 0xffffff, emissiveIntensity: 2 }), cx, cy + ih / 2 - 0.006, ZF - 0.025).castShadow = false;   // LED bar
  const flap = add(new THREE.PlaneGeometry(iw, ih), new THREE.MeshPhysicalMaterial({ color: 0xeaf4ff, roughness: 0.05,
    transparent: true, opacity: 0.2, envMapIntensity: 3 }), cx, cy, ZF + 0.004);
  flap.castShadow = false;
}

function coinParts({ add, mat }) {
  add(rbox(0.085, 0.028, 0.012, 0.004), mat.black, (SERVICE.x0 + SERVICE.x1) / 2, Y(588), ZF + 0.004);          // credit display
  add(new THREE.PlaneGeometry(0.06, 0.012), std({ color: 0x000000, emissive: 0xff9a2a, emissiveIntensity: 1.4 }), (SERVICE.x0 + SERVICE.x1) / 2, Y(588), ZF + 0.0105);
  // coin box: high on the service door, on its centre line
  const cx = (SERVICE.x0 + SERVICE.x1) / 2, cy = Y(675);
  add(rbox(0.075, 0.14, 0.02, 0.006), mat.black, cx, cy, ZF + 0.008);
  add(box(0.012, 0.045, 0.004), mat.chrome, cx, cy + 0.031, ZF + 0.019);                 // coin slot
  add(box(0.05, 0.02, 0.004), std({ color: 0xc8361e, roughness: 0.4 }), cx, cy - 0.0515, ZF + 0.019);
}

function lowerNeon({ add, mat }) {
  const { x0, x1, y0, y1, r } = NEON;   // sunk into its channel: the tube's front stands 3 mm proud
  noShadow(add(neonLoop(x1 - x0, y1 - y0, r), mat.neonCyan, (x0 + x1) / 2, (y0 + y1) / 2, ZF - 0.001));
}

// swivel casters, all grey-white: off-white wheels with grey hubs in a light grey fork, set near the corners and swung at an angle,
// so they read against the dark floor in both views (dark rubber wheels tucked underneath vanished)
function casters({ add, mat, root }) {
  // a touch of self-light: under the body they sit in shadow
  const R = 0.022, WW = 0.022, wheel = std({ color: 0xe2e3e4, roughness: 0.45, emissive: 0xffffff, emissiveIntensity: 0.05 });
  const hub = std({ color: 0xc9ccd0, roughness: 0.4 });   // grey hub on the off-white wheel
  const fork = std({ color: 0xd3d5d8, roughness: 0.4 });
  const across = g => g.rotateZ(Math.PI / 2);   // cylinder axis along x: the wheel rolls along z
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const c = new THREE.Group();
    c.position.set(sx * (W / 2 - 0.034), 0, sz * (D / 2 - 0.034));   // out at the corners, flush with the body edge
    c.rotation.y = sx * sz * 0.5;
    root.add(c);
    add(box(0.05, 0.005, 0.05), fork, 0, CASTER_H - 0.0025, 0, c);                          // mounting plate
    add(new THREE.CylinderGeometry(0.013, 0.015, 0.008, 20), fork, 0, CASTER_H - 0.009, 0, c); // swivel race
    const zc = -0.008, yc = R + 0.001;                                                             // axle trails the swivel
    for (const s of [-1, 1]) add(box(0.003, CASTER_H - 0.013 - yc + 0.006, 0.03), fork,
      s * (WW / 2 + 0.003), (CASTER_H - 0.013 + yc - 0.006) / 2, zc, c);                           // fork legs
    add(across(new THREE.CylinderGeometry(R, R, WW, 28)), wheel, 0, yc, zc, c);
    add(across(new THREE.CylinderGeometry(0.011, 0.011, WW + 0.002, 20)), hub, 0, yc, zc, c);
    add(across(new THREE.CylinderGeometry(0.003, 0.003, WW + 0.012, 8)), fork, 0, yc, zc, c);   // axle bolt
  }
}

export function buildCraneBody(ctx) {
  shell(ctx);
  marquee(ctx);
  screws(ctx);
  ledge(ctx);
  chute(ctx);
  coinParts(ctx);
  lowerNeon(ctx);
  casters(ctx);
  buildCraneDecals(ctx);
}

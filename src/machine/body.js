// The white body: one solid with the cabinet pocket and the panel seams cut out of it (CSG), plus the levelling feet.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Brush, Evaluator, SUBTRACTION } from 'three-bvh-csg';
import { std, box } from '../materials.js';
import { X, FEET, W, H, D, ZF, BCY, R, GX, GY, GW, GH, GD } from '../layout.js';

const DOOR = 0.04;                   // front door thickness: where the door/cabinet seam sits
const SEAM_W = 0.003, SEAM_D = 0.003, SEAM_X = X(845);
const FIL = 0.002;                   // radius of the rounded lips either side of a seam
const STEPS = 12;                    // segments per quarter-round when sweeping a seam round a body corner

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Seam cutter cross-section. CSG can't fillet, so the R2 lips are built into the cutter:
// a slot SEAM_W wide / SEAM_D deep whose mouth flares with a concave R = FIL arc each side.
// Profile coords: u = out of the surface, w = across the seam. CCW; each edge tagged with the
// material its cut face takes: 0 = body (the rounded lip), 1 = groove.
function seamProfile() {
  const A = SEAM_W / 2, BIG = 0.01, ARC = 6, prof = [];
  const edge = (p, q, m) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [(q[1] - p[1]) / l, -(q[0] - p[0]) / l];
    prof.push({ pts: [p, q], nrm: [n, n], m });
  };
  const arc = (c, t0, t1) => {
    const pts = [], nrm = [];
    for (let i = 0; i <= ARC; i++) {
      const t = t0 + (t1 - t0) * i / ARC;
      pts.push([c[0] + FIL * Math.cos(t), c[1] + FIL * Math.sin(t)]);
      nrm.push([-Math.cos(t), -Math.sin(t)]);          // out of the cutter = towards the arc centre
    }
    prof.push({ pts, nrm, m: 0 });
  };
  edge([-SEAM_D, -A], [-FIL, -A], 1);
  arc([-FIL, -A - FIL], Math.PI / 2, 0);
  edge([0, -A - FIL], [BIG, -A - FIL], 1);
  edge([BIG, -A - FIL], [BIG, A + FIL], 1);
  edge([BIG, A + FIL], [0, A + FIL], 1);
  arc([-FIL, A + FIL], 0, -Math.PI / 2);
  edge([-FIL, A], [-SEAM_D, A], 1);
  edge([-SEAM_D, A], [-SEAM_D, -A], 1);
  return prof;
}

// sweep the profile along frames {o: point on the body surface, n: surface normal}; w = across-seam axis.
// Returns a geometry with two groups (0 = lip, 1 = groove).
function sweep(prof, frames, w, closed) {
  const tris = [[], []];
  const P = (f, [u, ww]) => f.o.clone().addScaledVector(f.n, u).addScaledVector(w, ww);
  const N = (f, [nu, nw]) => f.n.clone().multiplyScalar(nu).addScaledVector(w, nw).normalize();
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const tri = (m, a, b, c) => {     // wind each triangle to agree with its intended normal
    e1.subVectors(b[0], a[0]); e2.subVectors(c[0], a[0]);
    const flip = e1.cross(e2).dot(a[1].clone().add(b[1]).add(c[1])) < 0;
    tris[m].push(...(flip ? [a, c, b] : [a, b, c]));
  };
  const segs = closed ? frames.length : frames.length - 1;
  for (let i = 0; i < segs; i++) {
    const f0 = frames[i], f1 = frames[(i + 1) % frames.length];
    for (const e of prof) for (let k = 0; k < e.pts.length - 1; k++) {
      const v = (f, j) => [P(f, e.pts[j]), N(f, e.nrm[j])];
      const a = v(f0, k), b = v(f0, k + 1), c = v(f1, k + 1), d = v(f1, k);
      tri(e.m, a, b, c); tri(e.m, a, c, d);
    }
  }
  if (!closed) {                    // end caps
    const contour = [];
    for (const e of prof) for (let k = 0; k < e.pts.length - 1; k++) contour.push(new THREE.Vector2(...e.pts[k]));
    const faces = THREE.ShapeUtils.triangulateShape(contour, []);
    for (const [f, g] of [[frames[0], frames[1]], [frames.at(-1), frames.at(-2)]]) {
      const out = f.o.clone().sub(g.o).normalize();
      for (const ids of faces) tri(1, ...ids.map(i => [P(f, [contour[i].x, contour[i].y]), out]));
    }
  }
  const geo = new THREE.BufferGeometry(), pos = [], nor = [];
  tris.forEach((list, m) => {
    geo.addGroup(pos.length / 3, list.length, m);
    for (const [p, n] of list) { pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); }
  });
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  return geo;
}

// door seam: closed loop round the top, sides and bottom, DOOR back from the front
function doorSeamFrames() {
  const ring = [], cx = W / 2 - R, cy = H / 2 - R;
  for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, Math.PI / 2], [-1, -1, Math.PI], [1, -1, 1.5 * Math.PI]])
    for (let i = 0; i <= STEPS; i++) {
      const a = a0 + Math.PI / 2 * i / STEPS, n = V(Math.cos(a), Math.sin(a), 0);
      ring.push({ o: V(sx * cx + R * n.x, BCY + sy * cy + R * n.y, ZF - DOOR), n });
    }
  return ring;
}

// split between glass door and control column: from the door seam along the bottom, round the edge,
// up the front, round the top edge and back along the top to the door seam
function splitSeamFrames() {
  const yb = BCY - H / 2, yt = BCY + H / 2, split = [{ o: V(SEAM_X, yb, ZF - DOOR), n: V(0, -1, 0) }];
  for (let i = 0; i <= STEPS; i++) {
    const a = Math.PI / 2 * i / STEPS, n = V(0, -Math.cos(a), Math.sin(a));
    split.push({ o: V(SEAM_X, yb + R, ZF - R).addScaledVector(n, R), n });
  }
  for (let i = 0; i <= STEPS; i++) {
    const a = Math.PI / 2 * i / STEPS, n = V(0, Math.sin(a), Math.cos(a));
    split.push({ o: V(SEAM_X, yt - R, ZF - R).addScaledVector(n, R), n });
  }
  split.push({ o: V(SEAM_X, yt, ZF - DOOR), n: V(0, 1, 0) });
  return split;
}

export function buildBody({ root, mat }) {
  // groove walls get a darker material: stands in for the light that can't get into a 3 mm slot
  const grooveMat = std({ color: 0x55575a, roughness: 0.6 });
  const brush = (geo, m, x = 0, y = 0, z = 0) => { const b = new Brush(geo, m); b.position.set(x, y, z); b.updateMatrixWorld(); return b; };
  const ev = new Evaluator();
  ev.useGroups = true;
  const prof = seamProfile();

  let body = brush(new RoundedBoxGeometry(W, H, D, 8, R), mat.body, 0, BCY, 0);   // 8 segments so the corners are true enough for a 3 mm groove
  body = ev.evaluate(body, brush(box(GW, GH, GD + 0.1), mat.body, GX, GY, ZF - GD + (GD + 0.1) / 2), SUBTRACTION);   // cabinet pocket
  body = ev.evaluate(body, brush(sweep(prof, doorSeamFrames(), V(0, 0, 1), true), [mat.body, grooveMat]), SUBTRACTION);
  body = ev.evaluate(body, brush(sweep(prof, splitSeamFrames(), V(1, 0, 0), false), [mat.body, grooveMat]), SUBTRACTION);
  body.castShadow = body.receiveShadow = true;
  root.add(body);
}

// levelling feet: rubber pad + hex nut + threaded stem. Light, low-metalness grey: with almost no env map
// a fully metallic foot renders black and vanishes into the dark gap under the cabinet
export function buildFeet({ add }) {
  const bolt = std({ color: 0xc4c7cb, roughness: 0.35, metalness: 0.2 });
  const pad = std({ color: 0x2c2c2e, roughness: 0.8 });
  for (const fx of [X(60), X(970)]) for (const fz of [-0.31, 0.32]) {
    add(new THREE.CylinderGeometry(0.05, 0.055, 0.014, 24), pad, fx, 0.006, fz);
    add(new THREE.CylinderGeometry(0.036, 0.036, 0.014, 6), bolt, fx, 0.021, fz);
    add(new THREE.CylinderGeometry(0.018, 0.018, FEET - 0.028, 12), bolt, fx, 0.028 + (FEET - 0.028) / 2, fz);
  }
}

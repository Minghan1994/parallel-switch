// The white body: one solid with the cabinet pocket and the panel seams cut out of it (CSG), plus the levelling feet.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Brush, Evaluator, SUBTRACTION } from 'three-bvh-csg';
import { std, box } from '../../materials.js';
import { seamProfile, sweep } from '../../seams.js';
import { X, FEET, W, H, D, ZF, BCY, R, GX, GY, GW, GH, GD } from './layout.js';

const DOOR = 0.04;                   // front door thickness: where the door/cabinet seam sits
const SEAM_X = X(845);
const STEPS = 12;                    // segments per quarter-round when sweeping a seam round a body corner

const V = (x, y, z) => new THREE.Vector3(x, y, z);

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

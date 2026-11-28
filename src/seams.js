// Panel seams with rounded lips, cut into a body with CSG (shared by the vending and crane bodies).
import * as THREE from 'three';

const SEAM_W = 0.003, SEAM_D = 0.003;
const FIL = 0.002;                   // radius of the rounded lips either side of a seam

// Seam cutter cross-section. CSG can't fillet, so the R2 lips are built into the cutter:
// a slot `width` wide / `depth` deep (default SEAM_W / SEAM_D) whose mouth flares with a concave R = FIL arc each side.
// Profile coords: u = out of the surface, w = across the seam. CCW; each edge tagged with the
// material its cut face takes: 0 = body (the rounded lip), 1 = groove.
export function seamProfile({ width = SEAM_W, depth = SEAM_D } = {}) {
  const A = width / 2, BIG = 0.01, ARC = 6, prof = [];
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
  edge([-depth, -A], [-FIL, -A], 1);
  arc([-FIL, -A - FIL], Math.PI / 2, 0);
  edge([0, -A - FIL], [BIG, -A - FIL], 1);
  edge([BIG, -A - FIL], [BIG, A + FIL], 1);
  edge([BIG, A + FIL], [0, A + FIL], 1);
  arc([-FIL, A + FIL], 0, -Math.PI / 2);
  edge([-FIL, A], [-depth, A], 1);
  edge([-depth, A], [-depth, -A], 1);
  return prof;
}

// sweep the profile along frames {o: point on the body surface, n: surface normal, w?: across-seam axis};
// w = the across-seam axis for frames that don't carry their own (a seam drawn on a flat face turns, so it needs one per frame).
// Returns a geometry with two groups (0 = lip, 1 = groove).
export function sweep(prof, frames, w, closed) {
  const tris = [[], []];
  const P = (f, [u, ww]) => f.o.clone().addScaledVector(f.n, u).addScaledVector(f.w ?? w, ww);
  const N = (f, [nu, nw]) => f.n.clone().multiplyScalar(nu).addScaledVector(f.w ?? w, nw).normalize();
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

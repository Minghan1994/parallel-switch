// One play of the crane, as a fixed timeline: the claw goes over to the prize bear, grabs it, carries it to the
// prize hole and lets go; the bear drops down the shaft into the PRIZE OUT bay, sits there a moment and is gone,
// and a new bear pops onto the pile.
// Everything is a function of the time since start(), so a frame can land anywhere on it.
import * as THREE from 'three';
import { HOLE, BAY } from './layout.js';
import { SIZE } from './plush.js';

const ease = k => k * k * (3 - 2 * k);
const clamp01 = k => Math.min(1, Math.max(0, k));
// keys [[t, v], ...]: held before the first and after the last, eased between
function track(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i], [t0, v0] = keys[i - 1];
    if (t < t1) return v0 + (v1 - v0) * ease((t - t0) / (t1 - t0));
  }
  return keys[keys.length - 1][1];
}
// pops past full size and settles back
const popIn = k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;

const G = 9.8;
const HANG = 0.256;          // claw origin above the bear's base when gripped: the prong tips at its neck
const OPEN = 0.35;           // prongs swung out (rad)
// the bear's head, body and arms at scale 1, as ellipsoids [cx, cy, cz, rx, ry, rz] (see plush.js); PAD adds its
// fur, the prong's thickness and a little air
const BEAR = [[0, 0.165, 0, 0.086, 0.074, 0.072], [0, 0.068, 0, 0.074, 0.07, 0.064],
  [-0.056, 0.086, 0.042, 0.024, 0.027, 0.022], [0.056, 0.086, 0.042, 0.024, 0.027, 0.022]];
const PAD = 0.0045 + 0.0055 + 0.002;

// how far the prongs close round the bear: the tightest swing at which no point of any prong is inside it
function gripAngle({ points, turns }, yaw) {
  const inside = (x, y, z) => BEAR.some(([cx, cy, cz, rx, ry, rz]) =>
    ((x - cx * SIZE) / (rx * SIZE + PAD)) ** 2 + ((y - cy * SIZE) / (ry * SIZE + PAD)) ** 2 + ((z - cz * SIZE) / (rz * SIZE + PAD)) ** 2 < 1);
  for (let a = -0.15; a < OPEN; a += 0.005) {
    const c = Math.cos(a), s = Math.sin(a);
    const clear = turns.every(turn => points.every(q => {
      const r = q.x * c - q.y * s, y = q.x * s + q.y * c, t = turn - yaw;   // hinge, then turn round the hub, in the bear's frame
      return !inside(r * Math.cos(t), y + HANG, -r * Math.sin(t));
    }));
    if (clear) return a;
  }
  return OPEN;
}
console.assert(gripAngle({ points: [new THREE.Vector3(0.001, -HANG + 0.165 * SIZE, 0)], turns: [0] }, 0) === OPEN, 'a prong point inside the head never clears');
// the timeline, in seconds
const T = { grab: 3.2, release: 6.5, gone: 9.6, back: 10.1, end: 10.5 };

// parts: { claw, prize } from buildCraneCabinet
export function createCranePlay({ claw, prize }) {
  const [hx, hz] = claw.home, bx = prize.position.x, bz = prize.position.z;
  const rest = { pos: prize.position.clone(), quat: prize.quaternion.clone() };
  const drop = Math.min(0, rest.pos.y + HANG - claw.clawY);   // how far the head drops to reach the bear
  const X = [[0, hx], [1.6, bx], [4.7, bx], [6.3, HOLE.x], [7.3, HOLE.x], [8.9, hx]];
  const Z = [[0, hz], [1.6, bz], [4.7, bz], [6.3, HOLE.z], [7.3, HOLE.z], [8.9, hz]];
  const DY = [[1.6, 0], [2.8, drop], [3.4, drop], [4.6, 0]];
  const yaw = new THREE.Euler().setFromQuaternion(rest.quat, 'YXZ').y, grip = gripAngle(claw.prongs, yaw);
  const SWING = [[1.0, 0], [1.4, OPEN], [2.8, OPEN], [3.3, grip], [6.4, grip], [6.7, OPEN], [7.0, OPEN], [7.4, 0]];
  // where it lets go, and where it lands: on the floor of the bay, behind the flap
  const fall = new THREE.Vector3(HOLE.x, claw.clawY - HANG, HOLE.z);
  const bay = new THREE.Vector3(BAY.cx, BAY.cavity[2], (BAY.cavity[4] + BAY.cavity[5]) / 2);
  const tLand = Math.sqrt(2 * (fall.y - bay.y) / G);
  const upright = new THREE.Quaternion();
  let t0 = 0, hold = null;

  function bear(t) {
    prize.visible = true;
    prize.scale.setScalar(1);
    if (t < T.grab || t >= T.back) {
      prize.position.copy(rest.pos);
      prize.quaternion.copy(rest.quat);
      if (t >= T.back) prize.scale.setScalar(Math.max(0.001, popIn(clamp01((t - T.back) / (T.end - T.back)))));
    } else if (t < T.release) {   // in the claw, held as it sat (turning it would swing its arms into the prongs)
      prize.position.set(claw.trolley.position.x, claw.clawY + claw.head.position.y - HANG, claw.bridge.position.z);
      prize.quaternion.copy(rest.quat);
    } else {
      const f = t - T.release;
      prize.quaternion.slerpQuaternions(rest.quat, upright, clamp01(f / tLand));   // turns to face front as it falls
      if (f < tLand) {            // falls straight down the shaft, drifting over to the middle of the bay
        prize.position.lerpVectors(fall, bay, f / tLand);
        prize.position.y = fall.y - 0.5 * G * f * f;
      } else {                    // a couple of little bounces
        const u = f - tLand;
        prize.position.copy(bay);
        prize.position.y += 0.03 * Math.abs(Math.sin(u * 12)) * Math.exp(-u * 6);
      }
      if (t >= T.gone) {          // collected: shrinks away
        const s = 1 - ease(clamp01((t - T.gone) / 0.3));
        prize.visible = s > 0.001;
        prize.scale.setScalar(Math.max(0.001, s));
      }
    }
  }

  const play = {
    active: false,
    movers: [claw.bridge, prize],   // everything update() moves (main.js puts them on their own layer)
    // holdAt (seconds): stay frozen at that moment of the timeline (?playAt=, for checking a pose)
    start(now, holdAt = null) {
      if (play.active) return;
      play.active = true;
      t0 = now;
      hold = holdAt;
    },
    // jump to the end: everything back at rest, active goes false
    stop() {
      if (!play.active) return;
      hold = T.end;
      play.update(0);
    },
    // pose everything for time now; after the end, the rest pose once more and active goes false
    update(now) {
      if (!play.active) return;
      const t = hold ?? Math.min((now - t0) / 1000, T.end);
      claw.trolley.position.x = track(X, t);
      claw.bridge.position.z = track(Z, t);
      claw.setDrop(track(DY, t));
      claw.setOpen(track(SWING, t));
      bear(t);
      if (t >= T.end) {
        prize.scale.setScalar(1);
        play.active = false;
      }
    },
  };
  return play;
}

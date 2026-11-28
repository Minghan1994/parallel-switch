// The recessed glass cabinet: light-box back wall, frame, glass, shelves with price rails, products, and the
// per-shelf LED strips.
import * as THREE from 'three';
import { std, box, rbox } from '../../materials.js';
import { crop, printed } from '../../textures.js';
import { COLD, HOT, LOOK } from '../../config.js';
import { ROWS } from './catalog.js';
import {
  Y, ZF, GX, GY, GW, GH, T, backZ, glassTop, glassBottom, GLASS_Z, GLASS_TOP_PX, GLASS_BOTTOM_PX, HOT_SPLIT_PX,
  colX, railH, railZ, railD,
} from './layout.js';

const FZ = ZF - 0.006;               // frame lining the opening, flush with the front
const shelfD = railZ - railD / 2 - backZ - 0.002;

// light box: each shelf is lit by the strip hidden above it, so the back wall is brightest just under each
// strip and falls off towards the next shelf down (one canvas row per reference px, top of the opening = row 0)
function backWall({ add }) {
  const cuts = [GLASS_TOP_PX, ...ROWS.map(r => r.rail), GLASS_BOTTOM_PX], floorK = LOOK.display.wallFloor;
  const cold = new THREE.Color(0xd4f3ff), hot = new THREE.Color(0xffd2a0), c = new THREE.Color();
  const tex = printed(4, GLASS_BOTTOM_PX - GLASS_TOP_PX, (g, w) => {
    for (let k = 0; k + 1 < cuts.length; k++) {
      const a = cuts[k] - GLASS_TOP_PX, b = cuts[k + 1] - GLASS_TOP_PX;
      for (let y = Math.floor(a); y < b; y++) {
        const f = Math.pow(1 - (y - a) / (b - a), 1.6) * (1 - floorK) + floorK;   // 1 under the strip -> floorK at the shelf below
        c.copy(y + GLASS_TOP_PX < HOT_SPLIT_PX ? cold : hot).multiplyScalar(f);
        g.fillStyle = '#' + c.getHexString(); g.fillRect(0, y, w, 1);
      }
    }
  });
  add(new THREE.PlaneGeometry(GW, GH), std({ color: 0x000000, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: LOOK.display.wall }),
      GX, GY, backZ + 0.002);
}

function frameAndGlass({ add, mat }) {
  add(box(GW, T, 0.012), mat.frame, GX, glassTop - T / 2, FZ);
  add(box(GW, T, 0.012), mat.frame, GX, glassBottom + T / 2, FZ);
  add(box(T, GH, 0.012), mat.frame, GX - (GW - T) / 2, GY, FZ);
  add(box(T, GH, 0.012), mat.frame, GX + (GW - T) / 2, GY, FZ);
  add(new THREE.PlaneGeometry(GW - 2 * T, GH - 2 * T), mat.glass, GX, GY, GLASS_Z).castShadow = false;
}

// Product builders. One material per label art / liquid tint / cap colour, so batching can merge them.
function productKit({ add, mat }) {
  const labelMats = {}, liquidMats = {}, capMats = {};

  // label wrapped round a cylinder, centred on the front. If the art is too wide for one wrap at the
  // height available, it's printed twice (two half-wraps) so it isn't squashed.
  function label(group, name, r, cy, maxH) {
    const tex = crop(name), a = tex.userData.aspect;
    let n = 1, h = (2 * Math.PI * r) / a;
    if (h > maxH * 1.3) { n = 2; h = Math.min(maxH, (Math.PI * r) / a); }
    else h = Math.min(h, maxH);        // up to 30% vertical squash reads fine and keeps one full-height wrap
    // printed plastic lit from the light box behind, so it glows a little; mostly lit by the shelf strips
    const m = labelMats[name] ??= std({ map: tex, roughness: 0.35, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: LOOK.display.label });
    for (let k = 0; k < n; k++)
      add(new THREE.CylinderGeometry(r, r, h, 48, 1, true, -Math.PI / n + k * 2 * Math.PI / n, 2 * Math.PI / n), m, 0, cy, 0, group);
  }
  // PET bottle: lathe profile + label + cap
  function bottle(h, r, [name, tint, cap]) {
    const g = new THREE.Group();
    const p = [[0, 0], [r * 0.85, 0], [r, h * 0.04], [r, h * 0.6], [r * 0.96, h * 0.68],
               [r * 0.5, h * 0.84], [r * 0.36, h * 0.88], [r * 0.36, h * 0.92]]
              .map(([x, y]) => new THREE.Vector2(x, y));
    // fully transmissive: the bright back wall shines through, tinted by the 'liquid' (attenuation)
    add(new THREE.LatheGeometry(p, 32), liquidMats[tint] ??= new THREE.MeshPhysicalMaterial({
      color: 0xffffff, roughness: 0.08, transmission: 1, thickness: 0.05, ior: 1.4,
      attenuationColor: tint, attenuationDistance: 0.06 }), 0, 0, 0, g);
    label(g, name, r * 1.01, h * 0.33, h * 0.5);
    add(new THREE.CylinderGeometry(r * 0.4, r * 0.4, h * 0.08, 24), capMats[cap] ??= std({ color: cap, roughness: 0.5 }), 0, h * 0.96, 0, g);
    return g;
  }
  // can: steel body + printed label + steel top/bottom
  function can(h, r, name) {
    const g = new THREE.Group();
    add(new THREE.CylinderGeometry(r * 0.995, r * 0.995, h * 0.9, 32), mat.steel, 0, h / 2, 0, g);
    label(g, name, r, h / 2, h * 0.86);
    add(new THREE.CylinderGeometry(r * 0.86, r, h * 0.06, 32), mat.steel, 0, h * 0.97, 0, g);
    add(new THREE.CylinderGeometry(r, r * 0.86, h * 0.05, 32), mat.steel, 0, h * 0.025, 0, g);
    return g;
  }
  return { bottle, can };
}

// backlit price strip: price on top, cold/hot colour tab underneath carrying the keypad number
function priceStripTexture(row, ri) {
  const RW = GW - 2 * T, x0 = GX - RW / 2;
  return printed(4096, Math.round(4096 * railH / RW), (g, w, h) => {
    g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, w, h);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const tabW = w * 0.075, tabH = h * 0.4;
    row.prices.forEach((pr, i) => {
      const cx = (colX(i) - x0) / RW * w;
      g.fillStyle = '#111'; g.font = `800 ${Math.round(h * 0.42)}px system-ui, sans-serif`;
      g.fillText('¥' + pr, cx, h * 0.27);
      g.fillStyle = row.hot ? '#ff5a1a' : '#1f6fff';
      g.beginPath(); g.roundRect(cx - tabW / 2, h * 0.54, tabW, tabH, tabH / 2); g.fill();
      g.fillStyle = '#fff'; g.font = `700 ${Math.round(h * 0.3)}px system-ui, sans-serif`;
      g.fillText(String((ri + 1) * 10 + i + 1), cx, h * 0.54 + tabH / 2 + 1);
    });
  });
}

function shelves(ctx) {
  const { add, mat, root } = ctx, kit = productKit(ctx), RW = GW - 2 * T;
  ROWS.forEach((row, ri) => {
    const ry = Y(row.rail);
    add(box(GW, 0.006, shelfD), mat.frame, GX, ry + railH / 2 - 0.007, backZ + shelfD / 2);   // shelf, top 4 mm below rail top
    add(rbox(RW, railH, railD, 0.005), mat.rail, GX, ry, railZ);                              // price rail
    const strip = priceStripTexture(row, ri);
    // emissive so it reads white from any angle (in front view nothing lights the rail face directly)
    add(new THREE.PlaneGeometry(RW - 0.01, railH - 0.004),
        std({ map: strip, emissive: 0xffffff, emissiveMap: strip, emissiveIntensity: LOOK.display.priceStrip, roughness: 0.5 }),
        GX, ry, railZ + railD / 2 + 0.0004);
    row.items.forEach((c, i) => {
      const item = kit[row.kind](row.h, row.r, c);
      item.position.set(colX(i), ry + railH / 2 - 0.004, ZF - 0.03 - row.r);   // pressed up behind the glass, like display samples
      root.add(item);
    });
  });
}

// per-shelf LED strips, top-down: each sits tucked behind the price rail of the shelf above (the top row's
// behind the glass frame), so it's hidden from the front and washes down over that row's samples
function shelfLights({ add, mat, light: addLight }) {
  ROWS.forEach((row, ri) => {
    const y = ri === 0 ? glassTop - T / 2 : Y(ROWS[ri - 1].rail);
    const z = ri === 0 ? ZF - 0.02 : railZ - railD / 2 - 0.005;
    add(box(GW - 2 * T - 0.02, 0.006, 0.008), row.hot ? mat.stripHot : mat.stripCold, GX, y, z);
    const light = new THREE.RectAreaLight(row.hot ? HOT : COLD, LOOK.display.shelfStrip, GW - 2 * T, 0.03);
    light.position.set(GX, y - 0.004, z);
    light.lookAt(GX, Y(row.rail), backZ + 0.02);       // down and slightly back onto the row
    addLight(light);
  });
}

export function buildCabinet(ctx) {
  backWall(ctx);
  frameAndGlass(ctx);
  shelves(ctx);
  shelfLights(ctx);
}

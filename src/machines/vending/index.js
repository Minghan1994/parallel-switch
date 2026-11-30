// The Japanese drinks vending machine.
import * as THREE from 'three';
import { COLD, HOT, LOOK } from '../../config.js';
import { createMaterials } from '../../materials.js';
import { buildBody, buildFeet } from './body.js';
import { buildCabinet } from './cabinet.js';
import { buildControls } from './controls.js';
import { buildDecals } from './decals.js';
import { ZF, GX, GW, T, glassTop, glassBottom, hotTop } from './layout.js';

// light the glass throws: weak inward fill so labels facing the glass aren't in shadow, and an outward light
// onto the floor. The outward one is always on: three's area lights are two-sided, so switching it also re-lit
// the cabinet interior and made the view change look like a brightness step
function glassLights(ctx) {
  const coldH = glassTop - hotTop, hotH = hotTop - glassBottom;
  for (const [y, h, color] of [[hotTop + coldH / 2, coldH, COLD], [hotTop - hotH / 2, hotH, HOT]]) {
    const inL = new THREE.RectAreaLight(color, LOOK.display.innerFill, GW - 2 * T, h);
    inL.position.set(GX, y, ZF - 0.02);
    inL.lookAt(GX, y, -5);
    ctx.light(inL);
    const outL = new THREE.RectAreaLight(color, 0, GW - 2 * T, h);
    outL.position.set(GX, y, ZF + 0.002);
    outL.lookAt(GX, y, 5);
    ctx.light(outL, { out: true });
  }
}

export function buildVending(ctx) {
  ctx.mat = createMaterials();
  buildBody(ctx);
  buildFeet(ctx);
  buildCabinet(ctx);
  buildControls(ctx);
  buildDecals(ctx);
  glassLights(ctx);
}

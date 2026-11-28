// The claw crane game ("Hoshizora Crane").
import { createCraneMaterials, buildCraneBody } from './body.js';
import { buildCraneCabinet } from './cabinet.js';

export function buildCrane(ctx) {
  ctx.mat = createCraneMaterials();
  buildCraneBody(ctx);
  buildCraneCabinet(ctx);
}

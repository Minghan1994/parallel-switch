// The claw crane game ("Hoshizora Crane").
import { createCraneMaterials, buildCraneBody } from './body.js';
import { buildCraneCabinet } from './cabinet.js';
import { createCranePlay } from './play.js';

// returns the play controller (see play.js)
export function buildCrane(ctx) {
  ctx.mat = createCraneMaterials();
  buildCraneBody(ctx);
  const parts = buildCraneCabinet(ctx);
  return createCranePlay(parts);
}
